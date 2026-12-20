export type UserRole = 'user' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type PlanCode = 'starter' | 'pro' | 'business';
export type ProviderMode = 'mock' | 'supabase';

export type Profile = {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  planCode: PlanCode;
  credits: number;
  status: UserStatus;
  createdAt: string;
  lastSeenAt: string | null;
};

export type ProfileUpdate = {
  name?: string;
};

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
  getSession(): Promise<Session | null>;
  onChange(cb: (s: Session | null) => void): () => void;
};

export type AuthErrorCode =
  | 'invalid_input'
  | 'invalid_credentials'
  | 'email_exists'
  | 'email_not_confirmed'
  | 'rate_limited'
  | 'network_error'
  | 'storage_unavailable'
  | 'unauthorized'
  | 'forbidden'
  | 'unknown';

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

export const TRIAL_CREDITS = 20;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type UseSessionResult = {
  session: Session | null;
  user: SessionUser | null;
  loading: boolean;
};

export type Site = {
  id: string;
  url: string;
  domain: string;
  productName: string;
  description: string;
  competitors: string[];
  audience: string;
  createdAt: string;
};

export type NewSite = {
  url: string;
  productName: string;
  description?: string;
  competitors?: string[];
  audience?: string;
};

export type SiteUpdate = Partial<NewSite>;

export type AnalysisStatus = 'healthy' | 'needs_review' | 'critical' | 'failed';

export type AnalysisIssue = {
  level: 'critical' | 'warning' | 'info';
  message: string;
  fix: string;
};

export type AnalysisMetrics = {
  titleLength?: number;
  wordCount?: number;
  internalLinks?: number;
  hasRobots?: boolean;
  hasSitemap?: boolean;
  hasLlms?: boolean;
  hasSchema?: boolean;
};

export type Analysis = {
  id: string;
  siteId: string;
  fetchedAt: string;
  score: number | null;
  status: AnalysisStatus;
  metrics: AnalysisMetrics;
  issues: AnalysisIssue[];
  error?: string;
};

export type NewAnalysis = {
  siteId: string;
  fetchedAt?: string;
  score: number | null;
  status?: AnalysisStatus;
  metrics?: AnalysisMetrics;
  issues?: AnalysisIssue[];
  error?: string;
};

export type AnalysisUpdate = {
  fetchedAt?: string;
  score?: number | null;
  status?: AnalysisStatus;
  metrics?: AnalysisMetrics;
  issues?: AnalysisIssue[];
  error?: string;
};

export type Data = {
  me(): Promise<Profile>;
  profile: {
    get(): Promise<Profile>;
    update(input: ProfileUpdate): Promise<Profile>;
  };
  sites: {
    list(): Promise<Site[]>;
    get(id: string): Promise<Site>;
    create(input: NewSite): Promise<Site>;
    update(id: string, input: SiteUpdate): Promise<Site>;
    remove(id: string): Promise<void>;
  };
  analyses: {
    list(siteId: string): Promise<Analysis[]>;
    get(id: string): Promise<Analysis>;
    latest(siteId: string): Promise<Analysis | null>;
    create(input: NewAnalysis): Promise<Analysis>;
    update(id: string, input: AnalysisUpdate): Promise<Analysis>;
    remove(id: string): Promise<void>;
    run(siteId: string): Promise<Analysis>;
  };
  admin: {
    users(): Promise<Profile[]>;
  };
};

export type ProviderBundle = {
  mode: ProviderMode;
  auth: Auth;
  data: Data;
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeSiteUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function extractDomain(rawUrl: string): string {
  const withScheme = normalizeSiteUrl(rawUrl);
  try {
    return new URL(withScheme).hostname.toLowerCase();
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

export function deriveAnalysisStatus(score: number | null): AnalysisStatus {
  if (score === null) return 'failed';
  if (score >= 80) return 'healthy';
  if (score >= 50) return 'needs_review';
  return 'critical';
}

export function normalizePlanCode(value: unknown): PlanCode {
  if (value === 'pro' || value === 'business' || value === 'starter') {
    return value;
  }
  return 'starter';
}

export function normalizeUserRole(value: unknown): UserRole {
  return value === 'admin' ? 'admin' : 'user';
}

export function normalizeUserStatus(value: unknown): UserStatus {
  return value === 'suspended' ? 'suspended' : 'active';
}
