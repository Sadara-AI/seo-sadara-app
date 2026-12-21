import {
  createClient,
  type Session as SupabaseSession,
  type SupabaseClient,
  type User as SupabaseUser,
} from '@supabase/supabase-js';
import {
  AuthError,
  EMAIL_PATTERN,
  TRIAL_CREDITS,
  deriveAnalysisStatus,
  extractDomain,
  normalizeEmail,
  normalizePlanCode,
  normalizeSiteUrl,
  normalizeUserRole,
  normalizeUserStatus,
  type Analysis,
  type AnalysisIssue,
  type AnalysisMetrics,
  type AnalysisStatus,
  type Auth,
  type Data,
  type Profile,
  type ProviderBundle,
  type Session,
  type SessionUser,
  type Site,
} from './types';
import { createPlanData } from './plans-supabase';

type ProfileRow = {
  id: string;
  email: string;
  name: string | null;
  role: string | null;
  plan_code: string | null;
  credits: number | null;
  status: string | null;
  created_at: string;
  last_seen_at: string | null;
};

type SiteRow = {
  id: string;
  user_id: string;
  url: string;
  domain: string;
  product_name: string;
  description: string | null;
  competitors: string[] | null;
  audience: string | null;
  created_at: string;
};

type AnalysisRow = {
  id: string;
  site_id: string;
  fetched_at: string;
  score: number | null;
  status?: string | null;
  metrics: Record<string, unknown> | null;
  issues: unknown;
  error?: string | null;
};

type AnalyzeApiIssue = {
  level?: unknown;
  text?: unknown;
  message?: unknown;
  fix?: unknown;
};

type AnalyzeApiResponse = {
  url?: string;
  final_url?: string;
  fetched_at?: string;
  error?: string;
  score?: number;
  checks?: Record<string, unknown>;
  issues?: AnalyzeApiIssue[];
};

function getRedirectUrl(path: string): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return `${window.location.origin}${path}`;
}

function mapProfileRow(row: ProfileRow): Profile {
  return {
    id: row.id,
    email: row.email,
    name: row.name?.trim() || row.email.split('@')[0] || 'مستخدم',
    role: normalizeUserRole(row.role),
    planCode: normalizePlanCode(row.plan_code),
    credits: typeof row.credits === 'number' ? row.credits : 0,
    status: normalizeUserStatus(row.status),
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at ?? null,
  };
}

function buildFallbackSessionUser(user: SupabaseUser, nameOverride?: string): SessionUser {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const metaName = typeof metadata.name === 'string' ? metadata.name.trim() : '';
  const email = user.email ?? '';
  return {
    id: user.id,
    email,
    name: nameOverride?.trim() || metaName || email.split('@')[0] || 'مستخدم',
    role: normalizeUserRole(metadata.role),
    planCode: normalizePlanCode(metadata.plan_code),
    credits: TRIAL_CREDITS,
    emailConfirmed: Boolean(user.email_confirmed_at),
    createdAt: user.created_at,
  };
}

function mapSiteRow(row: SiteRow): Site {
  return {
    id: row.id,
    url: row.url,
    domain: row.domain || extractDomain(row.url),
    productName: row.product_name,
    description: row.description ?? '',
    competitors: Array.isArray(row.competitors) ? [...row.competitors] : [],
    audience: row.audience ?? '',
    createdAt: row.created_at,
  };
}

function normalizeIssueLevel(value: unknown): AnalysisIssue['level'] {
  if (value === 'critical' || value === 'warning' || value === 'info') {
    return value;
  }
  return 'info';
}

function parseIssues(raw: unknown): AnalysisIssue[] {
  if (!Array.isArray(raw)) return [];
  const result: AnalysisIssue[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Record<string, unknown>;
    const message =
      typeof candidate.message === 'string'
        ? candidate.message
        : typeof candidate.text === 'string'
          ? candidate.text
          : '';
    if (!message) continue;
    result.push({
      level: normalizeIssueLevel(candidate.level),
      message,
      fix: typeof candidate.fix === 'string' ? candidate.fix : '',
    });
  }
  return result;
}

function parseMetrics(raw: Record<string, unknown> | null): {
  metrics: AnalysisMetrics;
  error?: string;
} {
  if (!raw || typeof raw !== 'object') return { metrics: {} };
  const metrics: AnalysisMetrics = {};

  if (typeof raw.titleLength === 'number') metrics.titleLength = raw.titleLength;
  if (typeof raw.wordCount === 'number') metrics.wordCount = raw.wordCount;
  if (typeof raw.internalLinks === 'number') metrics.internalLinks = raw.internalLinks;
  if (typeof raw.hasRobots === 'boolean') metrics.hasRobots = raw.hasRobots;
  if (typeof raw.hasSitemap === 'boolean') metrics.hasSitemap = raw.hasSitemap;
  if (typeof raw.hasLlms === 'boolean') metrics.hasLlms = raw.hasLlms;
  if (typeof raw.hasSchema === 'boolean') metrics.hasSchema = raw.hasSchema;

  const error = typeof raw.error === 'string' && raw.error ? raw.error : undefined;
  return { metrics, error };
}

function serializeMetrics(metrics: AnalysisMetrics | undefined, error?: string): Record<string, unknown> {
  const payload: Record<string, unknown> = { ...(metrics ?? {}) };
  if (error) {
    payload.error = error;
  }
  return payload;
}

function normalizeAnalysisStatus(value: unknown, score: number | null): AnalysisStatus {
  if (
    value === 'healthy' ||
    value === 'needs_review' ||
    value === 'critical' ||
    value === 'failed'
  ) {
    return value;
  }
  return deriveAnalysisStatus(score);
}

function mapAnalysisRow(row: AnalysisRow): Analysis {
  const score = typeof row.score === 'number' ? row.score : null;
  const { metrics, error: metricsError } = parseMetrics(row.metrics);
  const error =
    typeof row.error === 'string' && row.error
      ? row.error
      : metricsError;

  return {
    id: row.id,
    siteId: row.site_id,
    fetchedAt: row.fetched_at,
    score,
    status: normalizeAnalysisStatus(row.status, score),
    metrics,
    issues: parseIssues(row.issues),
    ...(error ? { error } : {}),
  };
}

function mapSupabaseAuthError(error: { message: string; status?: number }): AuthError {
  const msg = error.message.toLowerCase();

  if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials')) {
    return new AuthError('invalid_credentials', 'البريد الإلكتروني أو كلمة المرور غير صحيحة.');
  }
  if (msg.includes('user already registered') || msg.includes('already exists')) {
    return new AuthError(
      'email_exists',
      'هذا البريد مسجّل بالفعل. يمكنك تسجيل الدخول بدلاً من إنشاء حساب جديد.'
    );
  }
  if (msg.includes('email not confirmed')) {
    return new AuthError(
      'email_not_confirmed',
      'يرجى تأكيد بريدك الإلكتروني عبر الرابط المرسل قبل تسجيل الدخول.'
    );
  }
  if (error.status === 429 || msg.includes('rate limit') || msg.includes('too many requests')) {
    return new AuthError(
      'rate_limited',
      'تم تجاوز عدد المحاولات المسموح بها مؤقتاً. انتظر قليلاً ثم حاول مرة أخرى.'
    );
  }
  if (msg.includes('password') && msg.includes('6')) {
    return new AuthError('invalid_input', 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return new AuthError('network_error', 'تعذر الاتصال بخادم الحسابات. تحقق من الاتصال وحاول مجدداً.');
  }

  return new AuthError('unknown', error.message || 'تعذر إتمام العملية الآن. حاول مرة أخرى.');
}

function mapAnalyzeChecksToMetrics(checks: Record<string, unknown> | undefined): AnalysisMetrics {
  if (!checks || typeof checks !== 'object') return {};
  const metrics: AnalysisMetrics = {};

  if (typeof checks.title_len === 'number') metrics.titleLength = checks.title_len;
  if (typeof checks.word_count === 'number') metrics.wordCount = checks.word_count;
  if (typeof checks.internal_links === 'number') metrics.internalLinks = checks.internal_links;
  if (typeof checks.robots_txt === 'boolean') metrics.hasRobots = checks.robots_txt;
  if (typeof checks.sitemap === 'boolean') metrics.hasSitemap = checks.sitemap;
  if (typeof checks.llms_txt === 'boolean') metrics.hasLlms = checks.llms_txt;
  if (Array.isArray(checks.schema_types)) metrics.hasSchema = checks.schema_types.length > 0;

  return metrics;
}

function ensureOk<T>(data: T | null, error: { message: string; code?: string } | null, fallbackMessage: string): T {
  if (error) {
    if (error.code === '42501') {
      throw new AuthError('forbidden', 'ليست لديك صلاحية لتنفيذ هذا الإجراء.');
    }
    throw new Error(error.message || fallbackMessage);
  }
  if (data === null) {
    throw new Error(fallbackMessage);
  }
  return data;
}

export function createSupabaseProvider(
  url: string,
  anonKey: string
): ProviderBundle & { client: SupabaseClient } {
  const client = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  async function fetchProfileRow(userId: string): Promise<ProfileRow | null> {
    const { data, error } = await client
      .from('profiles')
      .select('id, email, name, role, plan_code, credits, status, created_at, last_seen_at')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) return null;
    return data as ProfileRow;
  }

  async function mapSupabaseSession(sbSession: SupabaseSession): Promise<Session> {
    const profileRow = await fetchProfileRow(sbSession.user.id);
    const sessionUser: SessionUser = profileRow
      ? {
          id: profileRow.id,
          email: profileRow.email || sbSession.user.email || '',
          name:
            profileRow.name?.trim() ||
            buildFallbackSessionUser(sbSession.user).name,
          role: normalizeUserRole(profileRow.role),
          planCode: normalizePlanCode(profileRow.plan_code),
          credits: typeof profileRow.credits === 'number' ? profileRow.credits : 0,
          emailConfirmed: Boolean(sbSession.user.email_confirmed_at),
          createdAt: profileRow.created_at || sbSession.user.created_at,
        }
      : buildFallbackSessionUser(sbSession.user);

    const expiresAt = sbSession.expires_at
      ? new Date(sbSession.expires_at * 1000).toISOString()
      : new Date(Date.now() + 1000 * 60 * 60).toISOString();

    return {
      user: sessionUser,
      accessToken: sbSession.access_token,
      expiresAt,
    };
  }

  async function requireAuthUser(): Promise<SupabaseUser> {
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) {
      throw new AuthError('unauthorized', 'يجب تسجيل الدخول أولاً.');
    }
    return data.user;
  }

  async function readSession(): Promise<Session | null> {
    const { data, error } = await client.auth.getSession();
    if (error || !data.session) return null;
    return mapSupabaseSession(data.session);
  }

  const auth: Auth = {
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

      const { data, error } = await client.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: { name: cleanName },
          emailRedirectTo: getRedirectUrl('/login'),
        },
      });

      if (error) {
        throw mapSupabaseAuthError(error);
      }
      if (!data.user) {
        throw new AuthError('unknown', 'تعذر إنشاء الحساب الآن. حاول مرة أخرى.');
      }

      // Supabase returns an empty identities array for duplicate sign-ups when confirmation is enabled.
      if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new AuthError(
          'email_exists',
          'هذا البريد مسجّل بالفعل. يمكنك تسجيل الدخول بدلاً من إنشاء حساب جديد.'
        );
      }

      if (data.session) {
        return mapSupabaseSession(data.session);
      }

      // Email confirmation is required before a session token is issued.
      return {
        user: buildFallbackSessionUser(data.user, cleanName),
        accessToken: '',
        expiresAt: '',
      };
    },

    async signIn({ email, password }) {
      const cleanEmail = normalizeEmail(email);
      if (!EMAIL_PATTERN.test(cleanEmail)) {
        throw new AuthError('invalid_input', 'أدخل بريداً إلكترونياً صحيحاً.');
      }
      if (!password) {
        throw new AuthError('invalid_input', 'أدخل كلمة المرور.');
      }

      const { data, error } = await client.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error) {
        throw mapSupabaseAuthError(error);
      }
      if (!data.session) {
        throw new AuthError('unknown', 'تعذر فتح الجلسة. حاول مرة أخرى.');
      }

      // Best-effort last_seen_at update without blocking sign-in.
      // Attach .then() because Postgrest queries are lazy thenables in supabase-js v2.
      void client
        .from('profiles')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('id', data.session.user.id)
        .then(
          () => undefined,
          () => undefined
        );

      return mapSupabaseSession(data.session);
    },

    async signOut() {
      const { error } = await client.auth.signOut();
      if (error) {
        throw mapSupabaseAuthError(error);
      }
    },

    async resetPassword(email) {
      const cleanEmail = normalizeEmail(email);
      if (!EMAIL_PATTERN.test(cleanEmail)) {
        throw new AuthError('invalid_input', 'أدخل بريداً إلكترونياً صحيحاً.');
      }

      const { error } = await client.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: getRedirectUrl('/login'),
      });
      if (error) {
        throw mapSupabaseAuthError(error);
      }
    },

    async session() {
      return readSession();
    },

    async getSession() {
      return readSession();
    },

    onChange(cb) {
      let active = true;
      let seq = 0;

      const { data } = client.auth.onAuthStateChange((_event, sbSession) => {
        const currentSeq = ++seq;
        if (!sbSession) {
          if (active) cb(null);
          return;
        }
        // Defer DB lookup outside the auth callback to avoid Supabase v2 client locks.
        globalThis.setTimeout(() => {
          void mapSupabaseSession(sbSession)
            .then((mapped) => {
              if (active && currentSeq === seq) {
                cb(mapped);
              }
            })
            .catch(() => {
              if (active && currentSeq === seq) {
                cb({
                  user: buildFallbackSessionUser(sbSession.user),
                  accessToken: sbSession.access_token,
                  expiresAt: sbSession.expires_at
                    ? new Date(sbSession.expires_at * 1000).toISOString()
                    : new Date(Date.now() + 1000 * 60 * 60).toISOString(),
                });
              }
            });
        }, 0);
      });

      return () => {
        active = false;
        data.subscription.unsubscribe();
      };
    },
  };

  async function getCurrentProfile(): Promise<Profile> {
    const user = await requireAuthUser();
    const { data, error } = await client
      .from('profiles')
      .select('id, email, name, role, plan_code, credits, status, created_at, last_seen_at')
      .eq('id', user.id)
      .single();

    const row = ensureOk(data as ProfileRow | null, error, 'تعذر تحميل بيانات الحساب.');
    return mapProfileRow(row);
  }

  const data: Data = {
    async me() {
      return getCurrentProfile();
    },

    profile: {
      async get() {
        return getCurrentProfile();
      },

      async update(input) {
        const user = await requireAuthUser();
        const patch: Record<string, unknown> = {};

        if (input.name !== undefined) {
          const cleanName = input.name.trim();
          if (cleanName.length < 2) {
            throw new AuthError('invalid_input', 'اكتب الاسم الكامل (حرفان على الأقل).');
          }
          patch.name = cleanName;
        }

        if (Object.keys(patch).length === 0) {
          return getCurrentProfile();
        }

        const { data, error } = await client
          .from('profiles')
          .update(patch)
          .eq('id', user.id)
          .select('id, email, name, role, plan_code, credits, status, created_at, last_seen_at')
          .single();

        const row = ensureOk(data as ProfileRow | null, error, 'تعذر تحديث بيانات الحساب.');

        if (typeof patch.name === 'string') {
          void client.auth
            .updateUser({ data: { name: patch.name } })
            .then(
              () => undefined,
              () => undefined
            );
        }

        return mapProfileRow(row);
      },
    },

    sites: {
      async list() {
        const { data, error } = await client
          .from('sites')
          .select('id, user_id, url, domain, product_name, description, competitors, audience, created_at')
          .order('created_at', { ascending: false });

        if (error) {
          throw new Error(error.message || 'تعذر تحميل قائمة المواقع.');
        }
        return ((data ?? []) as SiteRow[]).map(mapSiteRow);
      },

      async get(id) {
        const { data, error } = await client
          .from('sites')
          .select('id, user_id, url, domain, product_name, description, competitors, audience, created_at')
          .eq('id', id)
          .single();

        const row = ensureOk(data as SiteRow | null, error, 'الموقع غير موجود.');
        return mapSiteRow(row);
      },

      async create(input) {
        const user = await requireAuthUser();
        const normalizedUrl = normalizeSiteUrl(input.url);
        const domain = extractDomain(input.url);
        const productName = input.productName.trim();

        if (!normalizedUrl || !productName) {
          throw new AuthError('invalid_input', 'أدخل رابط الموقع واسم المنتج.');
        }

        const { data, error } = await client
          .from('sites')
          .insert({
            user_id: user.id,
            url: normalizedUrl,
            domain,
            product_name: productName,
            description: (input.description ?? '').trim(),
            competitors: [...(input.competitors ?? [])],
            audience: (input.audience ?? '').trim(),
          })
          .select('id, user_id, url, domain, product_name, description, competitors, audience, created_at')
          .single();

        const row = ensureOk(data as SiteRow | null, error, 'تعذر إضافة الموقع.');
        return mapSiteRow(row);
      },

      async update(id, input) {
        const patch: Record<string, unknown> = {};

        if (input.url !== undefined) {
          patch.url = normalizeSiteUrl(input.url);
          patch.domain = extractDomain(input.url);
        }
        if (input.productName !== undefined) {
          patch.product_name = input.productName.trim();
        }
        if (input.description !== undefined) {
          patch.description = input.description.trim();
        }
        if (input.competitors !== undefined) {
          patch.competitors = [...input.competitors];
        }
        if (input.audience !== undefined) {
          patch.audience = input.audience.trim();
        }

        if (Object.keys(patch).length === 0) {
          return data.sites.get(id);
        }

        const { data: updated, error } = await client
          .from('sites')
          .update(patch)
          .eq('id', id)
          .select('id, user_id, url, domain, product_name, description, competitors, audience, created_at')
          .single();

        const row = ensureOk(updated as SiteRow | null, error, 'تعذر تحديث بيانات الموقع.');
        return mapSiteRow(row);
      },

      async remove(id) {
        const { error } = await client.from('sites').delete().eq('id', id);
        if (error) {
          throw new Error(error.message || 'تعذر حذف الموقع.');
        }
      },
    },

    analyses: {
      async list(siteId) {
        const { data, error } = await client
          .from('analyses')
          .select('id, site_id, fetched_at, score, metrics, issues')
          .eq('site_id', siteId)
          .order('fetched_at', { ascending: false });

        if (error) {
          throw new Error(error.message || 'تعذر تحميل سجل الفحوصات.');
        }
        return ((data ?? []) as AnalysisRow[]).map(mapAnalysisRow);
      },

      async get(id) {
        const { data, error } = await client
          .from('analyses')
          .select('id, site_id, fetched_at, score, metrics, issues')
          .eq('id', id)
          .single();

        const row = ensureOk(data as AnalysisRow | null, error, 'سجل الفحص غير موجود.');
        return mapAnalysisRow(row);
      },

      async latest(siteId) {
        const { data, error } = await client
          .from('analyses')
          .select('id, site_id, fetched_at, score, metrics, issues')
          .eq('site_id', siteId)
          .order('fetched_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (error) {
          throw new Error(error.message || 'تعذر تحميل آخر فحص للموقع.');
        }
        return data ? mapAnalysisRow(data as AnalysisRow) : null;
      },

      async create(input) {
        const { data: created, error } = await client
          .from('analyses')
          .insert({
            site_id: input.siteId,
            fetched_at: input.fetchedAt ?? new Date().toISOString(),
            score: input.score,
            metrics: serializeMetrics(input.metrics, input.error),
            issues: (input.issues ?? []).map((issue) => ({
              level: issue.level,
              message: issue.message,
              fix: issue.fix,
            })),
          })
          .select('id, site_id, fetched_at, score, metrics, issues')
          .single();

        const row = ensureOk(created as AnalysisRow | null, error, 'تعذر حفظ نتيجة الفحص.');
        return mapAnalysisRow(row);
      },

      async update(id, input) {
        const patch: Record<string, unknown> = {};

        if (input.fetchedAt !== undefined) patch.fetched_at = input.fetchedAt;
        if (input.score !== undefined) patch.score = input.score;
        if (input.metrics !== undefined || input.error !== undefined) {
          const baseMetrics =
            input.metrics !== undefined
              ? input.metrics
              : (await data.analyses.get(id)).metrics;
          patch.metrics = serializeMetrics(baseMetrics, input.error);
        }
        if (input.issues !== undefined) {
          patch.issues = input.issues.map((issue) => ({
            level: issue.level,
            message: issue.message,
            fix: issue.fix,
          }));
        }

        if (Object.keys(patch).length === 0) {
          return data.analyses.get(id);
        }

        const { data: updated, error } = await client
          .from('analyses')
          .update(patch)
          .eq('id', id)
          .select('id, site_id, fetched_at, score, metrics, issues')
          .single();

        const row = ensureOk(updated as AnalysisRow | null, error, 'تعذر تحديث سجل الفحص.');
        return mapAnalysisRow(row);
      },

      async remove(id) {
        const { error } = await client.from('analyses').delete().eq('id', id);
        if (error) {
          throw new Error(error.message || 'تعذر حذف سجل الفحص.');
        }
      },

      async run(siteId) {
        const site = await data.sites.get(siteId);
        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: site.url }),
        });

        const payload = (await response.json().catch(() => ({}))) as AnalyzeApiResponse;
        if (!response.ok) {
          throw new Error(payload.error || `تعذر إكمال الفحص (HTTP ${response.status}).`);
        }

        const hasChecks = Boolean(
          payload.checks && typeof payload.checks === 'object' && 'https' in payload.checks
        );
        const score =
          hasChecks && typeof payload.score === 'number' ? payload.score : null;
        const issues = parseIssues(payload.issues);
        const metrics = mapAnalyzeChecksToMetrics(payload.checks);

        return data.analyses.create({
          siteId,
          fetchedAt: payload.fetched_at || new Date().toISOString(),
          score,
          status: hasChecks ? deriveAnalysisStatus(score) : 'failed',
          metrics,
          issues,
          ...(payload.error ? { error: payload.error } : {}),
        });
      },
    },

    ...createPlanData(client, requireAuthUser),

    admin: {
      async users() {
        const me = await getCurrentProfile();
        if (me.role !== 'admin') {
          throw new AuthError('forbidden', 'هذه الصفحة متاحة للمشرف فقط.');
        }

        const { data, error } = await client
          .from('profiles')
          .select('id, email, name, role, plan_code, credits, status, created_at, last_seen_at')
          .order('created_at', { ascending: false });

        if (error) {
          if (error.code === '42501') {
            throw new AuthError('forbidden', 'ليست لديك صلاحية لعرض المستخدمين.');
          }
          throw new Error(error.message || 'تعذر تحميل قائمة المستخدمين.');
        }

        return ((data ?? []) as ProfileRow[]).map(mapProfileRow);
      },
    },
  };

  return { mode: 'supabase', auth, data, client };
}
