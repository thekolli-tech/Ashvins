package com.genemax.ghealth.updater

import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class ApkUpdaterModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  private val executor = Executors.newSingleThreadExecutor()
  private val isDownloading = AtomicBoolean(false)

  override fun getName(): String = "JiyaApkUpdater"

  private fun getUpdateDir(): File {
    val dir = File(reactContext.cacheDir, "updates")
    if (!dir.exists()) {
      dir.mkdirs()
    }
    return dir
  }

  private fun getVerifiedApkFile(): File = File(getUpdateDir(), "jiya-one-update.apk")

  private fun emitProgress(downloadedBytes: Long, totalBytes: Long, percent: Int) {
    val params = Arguments.createMap().apply {
      putDouble("downloadedBytes", downloadedBytes.toDouble())
      putDouble("totalBytes", totalBytes.toDouble())
      putInt("percent", percent)
    }
    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("JiyaApkUpdateProgress", params)
  }

  private fun openHttpsConnection(startUrl: String): HttpURLConnection {
    var currentUrl = startUrl
    var redirects = 0
    while (redirects <= 5) {
      val parsed = URL(currentUrl)
      if (!parsed.protocol.equals("https", ignoreCase = true)) {
        throw SecurityException("Only HTTPS update downloads are allowed.")
      }
      val conn = (parsed.openConnection() as HttpURLConnection).apply {
        instanceFollowRedirects = false
        connectTimeout = 20000
        readTimeout = 30000
        requestMethod = "GET"
        setRequestProperty("Accept", "application/vnd.android.package-archive,*/*")
      }
      val code = conn.responseCode
      if (code in 300..399) {
        val location = conn.getHeaderField("Location")
        conn.disconnect()
        if (location.isNullOrBlank()) {
          throw IllegalStateException("Redirect missing Location header.")
        }
        val nextUrl = URL(parsed, location).toString()
        if (!nextUrl.startsWith("https://", ignoreCase = true)) {
          throw SecurityException("Update redirect attempted non-HTTPS downgrade.")
        }
        currentUrl = nextUrl
        redirects += 1
        continue
      }
      return conn
    }
    throw IllegalStateException("Too many redirects while downloading update.")
  }

  @Suppress("DEPRECATION")
  private fun validateDownloadedArchive(
    apkFile: File,
    expectedPackageId: String,
    expectedVersionCode: Int
  ) {
    val pm = reactContext.packageManager
    val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      PackageManager.GET_SIGNING_CERTIFICATES
    } else {
      PackageManager.GET_SIGNATURES
    }
    val archiveInfo = pm.getPackageArchiveInfo(apkFile.absolutePath, flags)
      ?: throw SecurityException("Downloaded APK is corrupted or unreadable.")

    if (archiveInfo.packageName != expectedPackageId) {
      throw SecurityException("Downloaded APK package ID does not match expected app identity.")
    }
    val archiveVersionCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      archiveInfo.longVersionCode
    } else {
      archiveInfo.versionCode.toLong()
    }
    if (archiveVersionCode < expectedVersionCode.toLong()) {
      throw SecurityException("Downloaded APK versionCode is older than expected.")
    }
    val hasSignature = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      val info = archiveInfo.signingInfo
      info != null && (!info.apkContentsSigners.isNullOrEmpty() || !info.signingCertificateHistory.isNullOrEmpty())
    } else {
      !archiveInfo.signatures.isNullOrEmpty()
    }
    if (!hasSignature) {
      throw SecurityException("Downloaded APK is unsigned and was rejected.")
    }
  }

  @ReactMethod
  fun getInstalledAppVersion(promise: Promise) {
    try {
      val pm = reactContext.packageManager
      val info = pm.getPackageInfo(reactContext.packageName, 0)
      val versionCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        info.longVersionCode.toDouble()
      } else {
        @Suppress("DEPRECATION")
        info.versionCode.toDouble()
      }
      val map = Arguments.createMap().apply {
        putString("packageName", info.packageName)
        putDouble("versionCode", versionCode)
        putString("versionName", info.versionName ?: "")
      }
      promise.resolve(map)
    } catch (e: Exception) {
      promise.reject("VERSION_ERROR", e.message ?: "Unable to read installed app version.", e)
    }
  }

  @ReactMethod
  fun downloadAndVerifyApk(
    apkUrl: String,
    expectedSha256: String,
    expectedPackageId: String,
    expectedVersionCode: Int,
    promise: Promise
  ) {
    val cleanUrl = apkUrl.trim()
    val cleanSha = expectedSha256.trim().lowercase()
    if (!cleanUrl.startsWith("https://", ignoreCase = true) ||
      cleanUrl.contains("/actions/runs/") ||
      !URL(cleanUrl).path.lowercase().endsWith(".apk")
    ) {
      promise.reject("INVALID_URL", "Update download URL must be a direct HTTPS .apk link.")
      return
    }
    if (!Regex("^[a-f0-9]{64}$").matches(cleanSha)) {
      promise.reject("INVALID_CHECKSUM", "Expected SHA-256 checksum is invalid.")
      return
    }
    if (!isDownloading.compareAndSet(false, true)) {
      promise.reject("ALREADY_DOWNLOADING", "An update download is already in progress.")
      return
    }

    executor.execute {
      val partFile = File(getUpdateDir(), "jiya-one-update.apk.part")
      val finalFile = getVerifiedApkFile()
      var conn: HttpURLConnection? = null
      try {
        if (partFile.exists()) partFile.delete()
        if (finalFile.exists()) finalFile.delete()

        conn = openHttpsConnection(cleanUrl)
        val statusCode = conn.responseCode
        if (statusCode !in 200..299) {
          throw IllegalStateException("Update server returned HTTP $statusCode.")
        }

        val totalBytes = conn.contentLengthLong
        val digest = MessageDigest.getInstance("SHA-256")
        var downloadedBytes = 0L
        var lastPercent = -1

        conn.inputStream.use { input ->
          FileOutputStream(partFile).use { output ->
            val buffer = ByteArray(16 * 1024)
            while (true) {
              val read = input.read(buffer)
              if (read == -1) break
              output.write(buffer, 0, read)
              digest.update(buffer, 0, read)
              downloadedBytes += read
              if (totalBytes > 0) {
                val pct = ((downloadedBytes * 100L) / totalBytes).toInt().coerceIn(0, 100)
                if (pct != lastPercent && (pct - lastPercent >= 2 || pct == 100)) {
                  lastPercent = pct
                  emitProgress(downloadedBytes, totalBytes, pct)
                }
              }
            }
            output.flush()
          }
        }

        val computedSha = digest.digest().joinToString("") { "%02x".format(it) }
        if (computedSha != cleanSha) {
          partFile.delete()
          throw SecurityException("SHA-256 integrity check failed for downloaded APK.")
        }

        validateDownloadedArchive(partFile, expectedPackageId, expectedVersionCode)

        if (!partFile.renameTo(finalFile)) {
          partFile.copyTo(finalFile, overwrite = true)
          partFile.delete()
        }

        val result = Arguments.createMap().apply {
          putString("status", "ready")
          putString("path", finalFile.absolutePath)
          putString("sha256", computedSha)
        }
        promise.resolve(result)
      } catch (e: Exception) {
        if (partFile.exists()) partFile.delete()
        if (finalFile.exists()) finalFile.delete()
        promise.reject("DOWNLOAD_FAILED", e.message ?: "Failed to download and verify update.", e)
      } finally {
        conn?.disconnect()
        isDownloading.set(false)
      }
    }
  }

  @ReactMethod
  fun installVerifiedApk(promise: Promise) {
    try {
      val apkFile = getVerifiedApkFile()
      if (!apkFile.exists() || apkFile.length() == 0L) {
        promise.reject("NO_APK", "No verified update APK is ready to install.")
        return
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
        !reactContext.packageManager.canRequestPackageInstalls()
      ) {
        val settingsIntent = Intent(
          Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
          Uri.parse("package:${reactContext.packageName}")
        ).apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(settingsIntent)
        val result = Arguments.createMap().apply {
          putString("status", "permission_required")
        }
        promise.resolve(result)
        return
      }

      val authority = "${reactContext.packageName}.updateprovider"
      val contentUri = FileProvider.getUriForFile(reactContext, authority, apkFile)
      val installIntent = Intent(Intent.ACTION_VIEW).apply {
        setDataAndType(contentUri, "application/vnd.android.package-archive")
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      reactContext.startActivity(installIntent)
      val result = Arguments.createMap().apply {
        putString("status", "installer_opened")
      }
      promise.resolve(result)
    } catch (e: Exception) {
      promise.reject("INSTALL_FAILED", e.message ?: "Unable to launch Android installer.", e)
    }
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Required for NativeEventEmitter compatibility.
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Required for NativeEventEmitter compatibility.
  }
}
