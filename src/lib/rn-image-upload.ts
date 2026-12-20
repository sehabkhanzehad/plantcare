import { Platform } from 'react-native';

function fileNameFromUri(uri: string, fallback = 'upload.jpg'): string {
  const segment = uri.split('/').pop()?.split('?')[0];
  if (segment && segment.includes('.')) {
    return segment;
  }

  return fallback;
}

function mimeTypeFromName(fileName: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.png')) {
    return 'image/png';
  }
  if (lower.endsWith('.webp')) {
    return 'image/webp';
  }
  if (lower.endsWith('.heic') || lower.endsWith('.heif')) {
    return 'image/heic';
  }

  return 'image/jpeg';
}

/** Build a React Native FormData file part for multipart image upload. */
export function reactNativeImageFormFile(imageUri: string, fileName?: string) {
  const name = fileName ?? fileNameFromUri(imageUri);
  const type = mimeTypeFromName(name);
  let uri = imageUri;

  if (Platform.OS === 'ios' && uri.startsWith('file://')) {
    uri = uri.replace('file://', '');
  }

  return {
    uri,
    name,
    type,
  } as unknown as Blob;
}