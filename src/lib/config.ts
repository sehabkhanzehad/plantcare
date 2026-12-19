import Constants from 'expo-constants';

const DEV_DEFAULT_API_BASE_URL = 'http://localhost:8000/api';

function normalizeBaseUrl(value: string): string {
  return value.trim().replace(/\/$/, '');
}

export function getApiBaseUrl(): string {
  const fromPublicEnv = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (fromPublicEnv) {
    return normalizeBaseUrl(fromPublicEnv);
  }

  const fromExtra = Constants.expoConfig?.extra?.apiBaseUrl;
  if (typeof fromExtra === 'string' && fromExtra.length > 0) {
    return normalizeBaseUrl(fromExtra);
  }

  if (__DEV__) {
    return DEV_DEFAULT_API_BASE_URL;
  }

  throw new Error(
    'EXPO_PUBLIC_API_BASE_URL is not configured. Copy frontend/.env.example to frontend/.env',
  );
}