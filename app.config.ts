import type { ConfigContext, ExpoConfig } from 'expo/config';

import appJson from './app.json';

const defaultApiBaseUrl = 'http://localhost:8000/api';

export default ({ config }: ConfigContext): ExpoConfig => {
  const fromEnv = process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/$/, '');
  const apiBaseUrl = fromEnv || defaultApiBaseUrl;
  const baseExpo = appJson.expo as ExpoConfig;

  return {
    ...config,
    ...baseExpo,
    extra: {
      ...baseExpo.extra,
      ...config.extra,
      apiBaseUrl,
    },
  };
};