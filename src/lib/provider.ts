import { useEffect, useState } from 'react';

export type UserRole = 'user' | 'admin';
export type PlanCode = 'starter' | 'pro' | 'business';

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  planCode: PlanCode;
  credits: number;
  emailConfirmed: boolean;
  createdAt: string;
};

export type Session = {
  user: SessionUser;
  accessToken: string;
  expiresAt: string;
};

export type Auth = {
  signUp(input: { name: string; email: string; password: string }): Promise<Session>;
  signIn(input: { email: string; password: string }): Promise<Session>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  session(): Promise<Session | null>;
  onChange(cb: (s: Session | null) => void): () => void;
};

export type AuthErrorCode =
  | 'invalid_input'
  | 'invalid_credentials'
  | 'email_exists'
  | 'storage_unavailable';

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

export const TRIAL_CREDITS = 20;

const SESSION_KEY = 'sadara.auth.session';
const USERS_KEY = 'sadara.auth.users';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

type StoredMockUser = SessionUser & {
  passwordDigest: string;
};

type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

const memoryFallback = createMemoryStorage();

function getStorage(): StorageLike {
  if (typeof window === 'undefined') return memoryFallback;
  try {
    const probeKey = '__sadara_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return memoryFallback;
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

// Mock-only deterministic digest so local preview never stores raw password text.
// Not a substitute for server-side password hashing (e.g. Supabase Auth).
function mockPasswordDigest(email: string, password: string): string {
  const input = `sadara-mock:${normalizeEmail(email)}:${password}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function isValidSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<Session>;
  if (
    typeof candidate.accessToken !== 'string' ||
    typeof candidate.expiresAt !== 'string' ||
    !candidate.user ||
    typeof candidate.user !== 'object'
  ) {
    return false;
  }
  const expiresMs = Date.parse(candidate.expiresAt);
  if (Number.isNaN(expiresMs) || expiresMs <= Date.now()) {
    return false;
  }
  const user = candidate.user as Partial<SessionUser>;
  return (
    typeof user.id === 'string' &&
    typeof user.email === 'string' &&
    typeof user.name === 'string' &&
    (user.role === 'user' || user.role === 'admin') &&
    typeof user.credits === 'number'
  );
}

function toSessionUser(record: StoredMockUser): SessionUser {
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    role: record.role,
    planCode: record.planCode,
    credits: record.credits,
    emailConfirmed: record.emailConfirmed,
    createdAt: record.createdAt,
  };
}

function createSessionRecord(user: SessionUser): Session {
  return {
    user,
    accessToken: createId('mock_tok'),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
  };
}

function createMockAuth(): Auth {
  const listeners = new Set<(s: Session | null) => void>();

  function readUsers(): StoredMockUser[] {
    const parsed = parseJson<StoredMockUser[]>(getStorage().getItem(USERS_KEY));
    return Array.isArray(parsed) ? parsed : [];
  }

  function writeUsers(users: StoredMockUser[]): void {
    getStorage().setItem(USERS_KEY, JSON.stringify(users));
  }

  function readSession(): Session | null {
    const storage = getStorage();
    const parsed = parseJson<unknown>(storage.getItem(SESSION_KEY));
    if (!parsed) return null;
    if (!isValidSession(parsed)) {
      storage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  }

  function notify(next: Session | null): void {
    listeners.forEach((cb) => cb(next));
  }

  function writeSession(next: Session | null): void {
    const storage = getStorage();
    if (next) {
      storage.setItem(SESSION_KEY, JSON.stringify(next));
    } else {
      storage.removeItem(SESSION_KEY);
    }
    notify(next);
  }

  return {
    async signUp({ name, email, password }) {
      const cleanName = name.trim();
      const cleanEmail = normalizeEmail(email);

      if (cleanName.length < 2) {
        throw new AuthError('invalid_input', 'اكتب الاسم الكامل (حرفان على الأقل).');
      }
      if (!EMAIL_PATTERN.test(cleanEmail)) {
        throw new AuthError('invalid_input', 'أدخل بريداً إلكترونياً صحيحاً.');
      }
      if (password.length < 6) {
        throw new AuthError('invalid_input', 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      }

      const users = readUsers();
      if (users.some((u) => normalizeEmail(u.email) === cleanEmail)) {
        throw new AuthError(
          'email_exists',
          'هذا البريد مسجّل بالفعل. يمكنك تسجيل الدخول بدلاً من إنشاء حساب جديد.'
        );
      }

      // First created account becomes admin, matching the schema spec in AGENTS.md §5.
      const role: UserRole = users.length === 0 ? 'admin' : 'user';
      const newUser: StoredMockUser = {
        id: createId('usr'),
        email: cleanEmail,
        name: cleanName,
        role,
        planCode: 'starter',
        credits: TRIAL_CREDITS,
        emailConfirmed: false,
        createdAt: new Date().toISOString(),
        passwordDigest: mockPasswordDigest(cleanEmail, password),
      };

      writeUsers([...users, newUser]);
      const nextSession = createSessionRecord(toSessionUser(newUser));
      writeSession(nextSession);
      return nextSession;
    },

    async signIn({ email, password }) {
      const cleanEmail = normalizeEmail(email);
      if (!EMAIL_PATTERN.test(cleanEmail)) {
        throw new AuthError('invalid_input', 'أدخل بريداً إلكترونياً صحيحاً.');
      }
      if (!password) {
        throw new AuthError('invalid_input', 'أدخل كلمة المرور.');
      }

      const users = readUsers();
      const match = users.find((u) => normalizeEmail(u.email) === cleanEmail);
      const digest = mockPasswordDigest(cleanEmail, password);

      if (!match || match.passwordDigest !== digest) {
        throw new AuthError(
          'invalid_credentials',
          'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
        );
      }

      const nextSession = createSessionRecord(toSessionUser(match));
      writeSession(nextSession);
      return nextSession;
    },

    async signOut() {
      writeSession(null);
    },

    async resetPassword(email) {
      const cleanEmail = normalizeEmail(email);
      if (!EMAIL_PATTERN.test(cleanEmail)) {
        throw new AuthError('invalid_input', 'أدخل بريداً إلكترونياً صحيحاً.');
      }
      // Mock mode resolves without revealing whether the email exists.
    },

    async session() {
      return readSession();
    },

    onChange(cb) {
      listeners.add(cb);

      const handleStorage = (event: StorageEvent) => {
        if (event.key === SESSION_KEY || event.key === null) {
          cb(readSession());
        }
      };

      if (typeof window !== 'undefined') {
        window.addEventListener('storage', handleStorage);
      }

      return () => {
        listeners.delete(cb);
        if (typeof window !== 'undefined') {
          window.removeEventListener('storage', handleStorage);
        }
      };
    },
  };
}

export const auth: Auth = createMockAuth();

export type UseSessionResult = {
  session: Session | null;
  user: SessionUser | null;
  loading: boolean;
};

export function useSession(): UseSessionResult {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    auth
      .session()
      .then((initial) => {
        if (!active) return;
        setSession(initial);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
        setLoading(false);
      });

    const unsubscribe = auth.onChange((next) => {
      if (!active) return;
      setSession(next);
      setLoading(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return {
    session,
    user: session?.user ?? null,
    loading,
  };
}
