import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, getStoredSessionId, setStoredSessionId } from '@/lib/api';
import type { BackendUserRole, LoginResponseData, SessionUser, UserRole } from '@/types/api';

interface AuthContextValue {
  user: SessionUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (credentials: { emailOrPhone: string; password: string }) => Promise<SessionUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<SessionUser | null>;
  setUser: (user: SessionUser | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const BACKEND_TO_CANONICAL_ROLE: Record<string, UserRole> = {
  'super-admin': 'SUPER_ADMIN',
  super_admin: 'SUPER_ADMIN',
  root: 'ROOT',
  admin: 'ADMIN',
  buyer: 'BUYER',
  aggregator: 'AGGREGATOR',
  consumer: 'CONSUMER',
  farmer: 'FARMER',
  dealer: 'DEALER',
};

const CANONICAL_TO_BACKEND_ROLE: Record<string, BackendUserRole> = {
  SUPER_ADMIN: 'super-admin',
  'SUPER-ADMIN': 'super-admin',
  ROOT: 'root',
  ADMIN: 'admin',
  BUYER: 'buyer',
  AGGREGATOR: 'aggregator',
  CONSUMER: 'consumer',
  FARMER: 'farmer',
  DEALER: 'dealer',
};

export function normalizeUserRole(rawRole?: string | null): UserRole {
  const cleaned = rawRole?.trim().toLowerCase();
  if (!cleaned) return 'CONSUMER';
  if (cleaned in BACKEND_TO_CANONICAL_ROLE) {
    return BACKEND_TO_CANONICAL_ROLE[cleaned];
  }
  return cleaned.replace(/-/g, '_').toUpperCase() as UserRole;
}

export function toBackendRole(role: string): BackendUserRole {
  const normalizedKey = role.trim().toUpperCase();
  if (normalizedKey in CANONICAL_TO_BACKEND_ROLE) {
    return CANONICAL_TO_BACKEND_ROLE[normalizedKey];
  }
  return role.trim().toLowerCase().replace(/_/g, '-') as BackendUserRole;
}

export function isAdminRole(role?: string | null): boolean {
  const normalized = normalizeUserRole(role);
  return normalized === 'ADMIN' || normalized === 'SUPER_ADMIN' || normalized === 'ROOT';
}

function normalizeSessionUser(rawUser: SessionUser | null | undefined): SessionUser | null {
  if (!rawUser) return null;
  return {
    ...rawUser,
    role: normalizeUserRole(rawUser.role),
  };
}

export function getDefaultRouteForRole(role: UserRole | string): string {
  switch (normalizeUserRole(role)) {
    case 'ADMIN':
    case 'SUPER_ADMIN':
    case 'ROOT':
      return '/admin';
    case 'BUYER':
      return '/buyer';
    case 'AGGREGATOR':
      return '/aggregator';
    case 'CONSUMER':
      return '/marketplace';
    default:
      return '/';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setRawUser] = useState<SessionUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const setUser = useCallback((nextUser: SessionUser | null) => {
    setRawUser(normalizeSessionUser(nextUser));
  }, []);

  const refreshSession = useCallback(async (): Promise<SessionUser | null> => {
    try {
      const res = await api.get<{ user?: SessionUser } & Partial<SessionUser>>('/auth/session');
      const resolvedUser = normalizeSessionUser((res.data?.user ?? res.data) as SessionUser | undefined);
      if (resolvedUser && resolvedUser.id && resolvedUser.role) {
        setRawUser(resolvedUser);
        return resolvedUser;
      }
      setRawUser(null);
      return null;
    } catch {
      setRawUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    refreshSession().finally(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [refreshSession]);

  const login = useCallback(
    async (credentials: { emailOrPhone: string; password: string }): Promise<SessionUser> => {
      const res = await api.post<LoginResponseData>('/auth/login', credentials, {
        skipAuthRefresh: true,
      });
      if (res.data.sessionId) {
        setStoredSessionId(res.data.sessionId);
      }
      const normalizedUser = normalizeSessionUser(res.data.user) ?? res.data.user;
      setRawUser(normalizedUser);
      return normalizedUser;
    },
    [],
  );

  const logout = useCallback(async () => {
    const sessionId = getStoredSessionId();
    try {
      await api.post('/auth/logout', sessionId ? { sessionId } : {});
    } catch {
      // Clear local session even if server cookie already expired
    } finally {
      setStoredSessionId(null);
      setRawUser(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      login,
      logout,
      refreshSession,
      setUser,
    }),
    [user, isLoading, login, logout, refreshSession, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
