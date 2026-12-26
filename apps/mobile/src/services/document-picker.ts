import * as DocumentPicker from 'expo-document-picker';

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export interface PickedDocument {
  name: string;
  size: number;
  mimeType: string;
  uri: string;
}

export type PickDocumentResult =
  | { status: 'selected'; file: PickedDocument }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function inferMimeType(name: string, provided?: string | null): string {
  if (provided && provided.trim()) return provided.toLowerCase();
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'application/octet-stream';
}

export async function pickAllowedDocument(): Promise<PickDocumentResult> {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: [...ALLOWED_DOCUMENT_MIME_TYPES],
      copyToCacheDirectory: true,
      multiple: false,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return { status: 'cancelled' };
    }

    const asset = result.assets[0]!;
    const mimeType = inferMimeType(asset.name, asset.mimeType);
    const size = asset.size ?? 0;

    if (
      !ALLOWED_DOCUMENT_MIME_TYPES.includes(
        mimeType as (typeof ALLOWED_DOCUMENT_MIME_TYPES)[number],
      )
    ) {
      return {
        status: 'error',
        message: 'Unsupported file type. Please choose a PDF, PNG, JPEG, or WebP file.',
      };
    }

    if (size > MAX_DOCUMENT_SIZE_BYTES) {
      return {
        status: 'error',
        message: 'File exceeds the 10 MB limit. Please select a smaller document.',
      };
    }

    return {
      status: 'selected',
      file: {
        name: asset.name,
        size,
        mimeType,
        uri: asset.uri,
      },
    };
  } catch (err: unknown) {
    return {
      status: 'error',
      message:
        err instanceof Error
          ? `Unable to open document picker: ${err.message}`
          : 'Unable to open document picker on this device.',
    };
  }
}
