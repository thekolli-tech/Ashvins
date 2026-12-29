import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import admin from 'firebase-admin';
import type { FirebaseVerifiedIdentity } from './auth.types';

@Injectable()
export class FirebaseAdminService {
  private readonly logger = new Logger(FirebaseAdminService.name);
  private app: admin.app.App | null = null;

  private usesApplicationDefault(): boolean {
    return Boolean(
      process.env.FIREBASE_PROJECT_ID && process.env.GOOGLE_APPLICATION_CREDENTIALS,
    );
  }

  private usesServiceAccountCert(): boolean {
    return Boolean(
      process.env.FIREBASE_PROJECT_ID &&
        process.env.FIREBASE_CLIENT_EMAIL &&
        process.env.FIREBASE_PRIVATE_KEY,
    );
  }

  isConfigured(): boolean {
    return this.usesServiceAccountCert() || this.usesApplicationDefault();
  }

  private getApp(): admin.app.App {
    if (this.app) return this.app;

    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Firebase Admin SDK is not configured. Configure Render OIDC / Workload Identity (FIREBASE_PROJECT_ID + GOOGLE_APPLICATION_CREDENTIALS) or service-account credentials.',
      );
    }

    const existing = admin.apps.find((a) => a?.name === 'g-health');
    if (existing) {
      this.app = existing;
      return existing;
    }

    if (this.usesServiceAccountCert()) {
      const privateKey = process.env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, '\n');
      this.app = admin.initializeApp(
        {
          credential: admin.credential.cert({
            projectId: process.env.FIREBASE_PROJECT_ID!,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL!,
            privateKey,
          }),
        },
        'g-health',
      );
      return this.app;
    }

    // Keyless Workload Identity Federation (e.g. Render Managed OIDC → GCP STS)
    this.app = admin.initializeApp(
      {
        projectId: process.env.FIREBASE_PROJECT_ID!,
        credential: admin.credential.applicationDefault(),
      },
      'g-health',
    );
    return this.app;
  }

  /**
   * Verifies a Firebase ID token including signature, expiration, revocation,
   * issuer, audience, subject, and verified phone_number claim.
   * Never logs the raw token or OTP.
   */
  async verifyIdToken(idToken: string): Promise<FirebaseVerifiedIdentity> {
    if (!idToken || idToken.trim().length < 20) {
      throw new UnauthorizedException('Invalid authentication token.');
    }

    const app = this.getApp();
    let decoded: admin.auth.DecodedIdToken;
    try {
      decoded = await app.auth().verifyIdToken(idToken, true);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : 'auth/invalid-token';
      this.logger.warn(`Firebase token verification rejected (code=${code})`);

      if (code === 'auth/id-token-expired') {
        throw new UnauthorizedException('Authentication token has expired.');
      }
      if (code === 'auth/id-token-revoked') {
        throw new UnauthorizedException('Authentication session has been revoked.');
      }
      throw new UnauthorizedException('Invalid authentication token.');
    }

    const expectedProjectId = process.env.FIREBASE_PROJECT_ID!;
    const expectedIssuer = `https://securetoken.google.com/${expectedProjectId}`;
    if (decoded.iss !== expectedIssuer || decoded.aud !== expectedProjectId || !decoded.sub) {
      throw new UnauthorizedException('Authentication token claims are invalid.');
    }

    if (!decoded.phone_number) {
      throw new UnauthorizedException('Verified phone number claim is required.');
    }

    return {
      uid: decoded.uid,
      phoneNumber: decoded.phone_number,
      email: decoded.email ?? null,
      authTime: decoded.auth_time,
      issuer: decoded.iss,
      audience: decoded.aud,
    };
  }
}
