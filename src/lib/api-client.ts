import { getApiBaseUrl } from '@/lib/config';

export class ApiError extends Error {
  status: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, status: number, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type ApiFetchOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: Record<string, unknown>;
  token?: string | null;
};

function flattenValidationErrors(errors: Record<string, string[] | string>): Record<string, string> {
  const flat: Record<string, string> = {};

  for (const [field, messages] of Object.entries(errors)) {
    if (Array.isArray(messages)) {
      flat[field] = messages[0] ?? 'Invalid value';
    } else {
      flat[field] = messages;
    }
  }

  return flat;
}

export async function apiFetch<T>(path: string, options: ApiFetchOptions = {}): Promise<T> {
  const { method = 'GET', body, token } = options;
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let payload: unknown = null;

  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = { message: text };
    }
  }

  if (!response.ok) {
    const data = payload as {
      message?: string;
      errors?: Record<string, string[] | string>;
    };

    const fieldErrors =
      data.errors && response.status === 422 ? flattenValidationErrors(data.errors) : undefined;

    const message =
      data.message ?? fieldErrors?.email ?? fieldErrors?.password ?? `Request failed (${response.status})`;

    throw new ApiError(message, response.status, fieldErrors);
  }

  return payload as T;
}

type ApiUploadOptions = {
  token?: string | null;
  fieldName?: string;
};

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  options: ApiUploadOptions = {},
): Promise<T> {
  const { token, fieldName } = options;
  void fieldName;
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method: 'POST',
    headers,
    body: formData,
  });

  const text = await response.text();
  let payload: unknown = null;

  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      payload = { message: text };
    }
  }

  if (!response.ok) {
    const data = payload as { message?: string };
    throw new ApiError(data.message ?? `Upload failed (${response.status})`, response.status);
  }

  return payload as T;
}