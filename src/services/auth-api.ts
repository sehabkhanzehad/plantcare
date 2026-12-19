import { apiFetch } from '@/lib/api-client';

export type ApiUserRole = 'user' | 'admin';

export type ApiAuthUser = {
  id: number;
  name: string;
  email: string;
  role: ApiUserRole;
};

type AuthResponse = {
  token: string;
  user: ApiAuthUser;
};

type UserResponse = {
  user: ApiAuthUser;
};

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/auth/register', {
    method: 'POST',
    body: input,
  });
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/auth/login', {
    method: 'POST',
    body: input,
  });
}

export async function logoutUser(token: string): Promise<void> {
  await apiFetch<{ message: string }>('/auth/logout', {
    method: 'POST',
    token,
  });
}

export async function getCurrentUser(token: string): Promise<ApiAuthUser> {
  const data = await apiFetch<UserResponse>('/auth/user', { token });

  return data.user;
}