import { createContext, useContext, useEffect, type PropsWithChildren } from 'react';

import { ApiError } from '@/lib/api-client';
import { useStorageState } from '@/hooks/use-storage-state';
import * as authApi from '@/services/auth-api';

import { ADMIN_DEMO_EMAIL } from '@/constants/mock-marketplace';

export type UserRole = 'user' | 'admin';

export type AuthUser = {
  id?: number;
  name: string;
  email: string;
  role: UserRole;
  avatarUri?: string;
};

type AuthContextValue = {
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: () => void;
  updateProfile: (updates: Partial<Pick<AuthUser, 'name' | 'avatarUri'>>) => void;
  session: string | null;
  user: AuthUser | null;
  hasOnboarded: boolean;
  isLoading: boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const SESSION_KEY = 'plantcare_session';
const USER_KEY = 'plantcare_user';
const ONBOARDED_KEY = 'plantcare_onboarded';

function parseUser(raw: string | null): AuthUser | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as AuthUser;
    return {
      ...parsed,
      role: parsed.role ?? (parsed.email === ADMIN_DEMO_EMAIL ? 'admin' : 'user'),
    };
  } catch {
    return null;
  }
}

function mapApiUser(apiUser: authApi.ApiAuthUser, existing?: AuthUser | null): AuthUser {
  return {
    id: apiUser.id,
    name: apiUser.name,
    email: apiUser.email,
    role: apiUser.role,
    avatarUri: existing?.avatarUri,
  };
}

export function useSession() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useSession must be wrapped in a <SessionProvider />');
  }
  return value;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [[isSessionLoading, session], setSession] = useStorageState(SESSION_KEY);
  const [[isUserLoading, userRaw], setUserRaw] = useStorageState(USER_KEY);
  const [[isOnboardedLoading, onboardedRaw], setOnboardedRaw] = useStorageState(ONBOARDED_KEY);

  const isLoading = isSessionLoading || isUserLoading || isOnboardedLoading;
  const hasOnboarded = onboardedRaw === 'true';
  const user = parseUser(userRaw);

  function clearAuthStorage() {
    setSession(null);
    setUserRaw(null);
  }

  function persistAuth(token: string, nextUser: AuthUser) {
    setSession(token);
    setUserRaw(JSON.stringify(nextUser));
  }

  useEffect(() => {
    if (isSessionLoading) {
      return;
    }

    if (!session) {
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const apiUser = await authApi.getCurrentUser(session);
        if (cancelled) return;
        persistAuth(session, mapApiUser(apiUser, parseUser(userRaw)));
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          clearAuthStorage();
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSessionLoading, session]);

  return (
    <AuthContext.Provider
      value={{
        signIn: async (email, password) => {
          const { token, user: apiUser } = await authApi.loginUser({ email, password });
          persistAuth(token, mapApiUser(apiUser));
        },
        signUp: async (name, email, password) => {
          const { token, user: apiUser } = await authApi.registerUser({
            name,
            email,
            password,
            password_confirmation: password,
          });
          persistAuth(token, mapApiUser(apiUser));
          setOnboardedRaw('true');
        },
        signOut: async () => {
          if (session) {
            try {
              await authApi.logoutUser(session);
            } catch {
              // Clear local session even if the network request fails.
            }
          }
          clearAuthStorage();
        },
        completeOnboarding: () => {
          setOnboardedRaw('true');
        },
        updateProfile: (updates) => {
          if (!user) return;
          const next: AuthUser = {
            ...user,
            ...updates,
            name: updates.name?.trim() || user.name,
          };
          setUserRaw(JSON.stringify(next));
        },
        session,
        user,
        hasOnboarded,
        isLoading,
      }}>
      {children}
    </AuthContext.Provider>
  );
}
