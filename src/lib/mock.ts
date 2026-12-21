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
  type Auth,
  type Data,
  type Draft,
  type LedgerEntry,
  type Plan,
  type PlanPage,
  type Profile,
  type ProviderBundle,
  type Session,
  type SessionUser,
  type Site,
  type UserRole,
} from './types';

const SESSION_KEY = 'sadara.auth.session';
const USERS_KEY = 'sadara.auth.users';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

type StoredMockUser = SessionUser & {
  passwordDigest: string;
  status?: 'active' | 'suspended';
  lastSeenAt?: string | null;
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
    role: normalizeUserRole(record.role),
    planCode: normalizePlanCode(record.planCode),
    credits: record.credits,
    emailConfirmed: record.emailConfirmed,
    createdAt: record.createdAt,
  };
}

function toProfile(record: StoredMockUser): Profile {
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    role: normalizeUserRole(record.role),
    planCode: normalizePlanCode(record.planCode),
    credits: record.credits,
    status: normalizeUserStatus(record.status),
    createdAt: record.createdAt,
    lastSeenAt: record.lastSeenAt ?? null,
  };
}

function createSessionRecord(user: SessionUser): Session {
  return {
    user,
    accessToken: createId('mock_tok'),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
  };
}

function cloneSite(site: Site): Site {
  return { ...site, competitors: [...site.competitors] };
}

function cloneAnalysis(analysis: Analysis): Analysis {
  return {
    ...analysis,
    metrics: { ...analysis.metrics },
    issues: analysis.issues.map((issue: AnalysisIssue) => ({ ...issue })),
  };
}

const INITIAL_MOCK_SITES: Site[] = [
  {
    id: 'site_01',
    url: 'https://matjar-noor.example',
    domain: 'matjar-noor.example',
    productName: 'متجر نور للعطور',
    description: 'متجر إلكتروني لبيع العطور الشرقية والعود مع شحن داخل الخليج.',
    competitors: ['oud-house.example', 'amber-arabia.example'],
    audience: 'متسوقو العطور الفاخرة والهدايا',
    createdAt: '2026-10-12T08:30:00Z',
  },
  {
    id: 'site_02',
    url: 'https://fawtara-app.example',
    domain: 'fawtara-app.example',
    productName: 'فوترة السحابية',
    description: 'نظام فواتير إلكترونية ومحاسبة مبسطة للشركات الصغيرة.',
    competitors: ['qoyod-alt.example', 'daftra-alt.example'],
    audience: 'أصحاب المتاجر والشركات الصغيرة في السعودية',
    createdAt: '2026-10-20T11:15:00Z',
  },
  {
    id: 'site_03',
    url: 'https://wasl-pos.example',
    domain: 'wasl-pos.example',
    productName: 'وصل لنقاط البيع',
    description: 'تطبيق كاشير ونقاط بيع سحابي للمقاهي والمطاعم.',
    competitors: ['foodics-alt.example', 'marmin-alt.example'],
    audience: 'مديرو المقاهي والمطاعم وسلاسل التجزئة',
    createdAt: '2026-11-02T09:45:00Z',
  },
  {
    id: 'site_04',
    url: 'https://bayan-hr.example',
    domain: 'bayan-hr.example',
    productName: 'بيان للموارد البشرية',
    description: 'منصة إدارة حضور ورواتب وإجازات الفرق عن بُعد.',
    competitors: ['jisr-alt.example'],
    audience: 'فرق الموارد البشرية في الشركات المتوسطة',
    createdAt: '2026-11-11T13:20:00Z',
  },
  {
    id: 'site_05',
    url: 'https://qalam-store.example',
    domain: 'qalam-store.example',
    productName: 'متجر قلم للأدوات المكتبية',
    description: 'تجهيزات مكتبية ودفاتر وأدوات كتابة للمدارس والمكاتب.',
    competitors: ['maktaba-alt.example'],
    audience: 'الطلاب والشركات الناشئة في مصر والخليج',
    createdAt: '2026-11-18T10:00:00Z',
  },
  {
    id: 'site_06',
    url: 'https://madar-learn.example',
    domain: 'madar-learn.example',
    productName: 'منصة مدار للتدريب',
    description: 'دورات عملية باللغة العربية في التسويق وتطوير المنتجات.',
    competitors: ['dawrat-alt.example'],
    audience: 'المحترفون والباحثون عن تطوير المهارات',
    createdAt: '2026-11-27T14:10:00Z',
  },
  {
    id: 'site_07',
    url: 'https://rawaq-cloud.example',
    domain: 'rawaq-cloud.example',
    productName: 'رواق لإدارة العيادات',
    description: 'حجز مواعيد وملفات مرضى للعيادات الطبية الصغيرة.',
    competitors: [],
    audience: 'العيادات الخاصة والمراكز الطبية',
    createdAt: '2026-12-09T12:00:00Z',
  },
  {
    id: 'site_08',
    url: 'https://safar-desk.example',
    domain: 'safar-desk.example',
    productName: 'مكتب سفر للحجوزات',
    description: 'برامج سياحية وحجوزات طيران وفنادق للشركات.',
    competitors: ['rihla-alt.example'],
    audience: 'منسقو سفر الشركات والعائلات',
    createdAt: '2026-12-14T07:50:00Z',
  },
];

const INITIAL_MOCK_ANALYSES: Analysis[] = [
  {
    id: 'an_01',
    siteId: 'site_01',
    fetchedAt: '2026-12-20T18:40:00Z',
    score: 88,
    status: 'healthy',
    metrics: {
      titleLength: 48,
      wordCount: 920,
      internalLinks: 18,
      hasRobots: true,
      hasSitemap: true,
      hasLlms: true,
      hasSchema: true,
    },
    issues: [
      {
        level: 'info',
        message: 'ملف llms.txt مختصر ولا يذكر صفحات الأسئلة الشائعة.',
        fix: 'أضف روابط صفحات المقارنة والأسئلة الشائعة داخل llms.txt.',
      },
    ],
  },
  {
    id: 'an_02',
    siteId: 'site_02',
    fetchedAt: '2026-12-20T15:22:00Z',
    score: 82,
    status: 'healthy',
    metrics: {
      titleLength: 54,
      wordCount: 780,
      internalLinks: 14,
      hasRobots: true,
      hasSitemap: true,
      hasLlms: false,
      hasSchema: true,
    },
    issues: [
      {
        level: 'warning',
        message: 'ملف llms.txt غير موجود على المسار الرئيسي.',
        fix: 'أنشئ ملف llms.txt يعرّف المنتج وروابط الصفحات الأساسية.',
      },
      {
        level: 'info',
        message: 'وصف الصفحة الرئيسية قصير مقارنة ببقية الأقسام.',
        fix: 'اكتب وصف ميتا بين 120 و160 حرفاً يوضح القيمة الأساسية.',
      },
    ],
  },
  {
    id: 'an_03',
    siteId: 'site_03',
    fetchedAt: '2026-12-19T20:41:00Z',
    score: 64,
    status: 'needs_review',
    metrics: {
      titleLength: 68,
      wordCount: 410,
      internalLinks: 7,
      hasRobots: true,
      hasSitemap: false,
      hasLlms: false,
      hasSchema: false,
    },
    issues: [
      {
        level: 'warning',
        message: 'ملف sitemap.xml غير متاح في robots.txt أو المسار المعتاد.',
        fix: 'ولّد خريطة موقع XML وأضف رابطها داخل robots.txt.',
      },
      {
        level: 'warning',
        message: 'لا توجد بيانات منظمة JSON-LD في الصفحة الرئيسية.',
        fix: 'أضف مخطط SoftwareApplication أو Organization بصيغة JSON-LD.',
      },
      {
        level: 'info',
        message: 'عنوان الصفحة أطول من الطول المفضّل (68 حرفاً).',
        fix: 'اختصر عنوان الصفحة إلى أقل من 60 حرفاً مع إبقاء الكلمة المفتاحية.',
      },
    ],
  },
  {
    id: 'an_04',
    siteId: 'site_04',
    fetchedAt: '2026-12-18T14:15:00Z',
    score: 42,
    status: 'critical',
    metrics: {
      titleLength: 19,
      wordCount: 165,
      internalLinks: 2,
      hasRobots: false,
      hasSitemap: false,
      hasLlms: false,
      hasSchema: false,
    },
    issues: [
      {
        level: 'critical',
        message: 'الصفحة الرئيسية تفتقر إلى عنوان H1 واضح.',
        fix: 'أضف عنوان H1 واحداً يصف المنتج والجمهور المستهدف.',
      },
      {
        level: 'critical',
        message: 'وصف الميتا غير موجود.',
        fix: 'أضف وسم meta description واضحاً يشرح عرض القيمة.',
      },
      {
        level: 'warning',
        message: 'عدد الكلمات في الصفحة الرئيسية منخفض (165 كلمة).',
        fix: 'أضف قسماً يشرح حالات الاستخدام والأسئلة الشائعة.',
      },
    ],
  },
  {
    id: 'an_05',
    siteId: 'site_05',
    fetchedAt: '2026-12-17T11:05:00Z',
    score: 91,
    status: 'healthy',
    metrics: {
      titleLength: 46,
      wordCount: 1140,
      internalLinks: 24,
      hasRobots: true,
      hasSitemap: true,
      hasLlms: true,
      hasSchema: true,
    },
    issues: [],
  },
  {
    id: 'an_06',
    siteId: 'site_06',
    fetchedAt: '2026-12-18T16:10:00Z',
    score: 71,
    status: 'needs_review',
    metrics: {
      titleLength: 52,
      wordCount: 540,
      internalLinks: 11,
      hasRobots: true,
      hasSitemap: true,
      hasLlms: false,
      hasSchema: false,
    },
    issues: [
      {
        level: 'warning',
        message: 'البيانات المنظمة Schema غير مفعّلة لصفحة الدورات.',
        fix: 'أضف JSON-LD من نوع Organization وFAQPage.',
      },
    ],
  },
  {
    id: 'an_08',
    siteId: 'site_08',
    fetchedAt: '2026-12-16T09:30:00Z',
    score: null,
    status: 'failed',
    metrics: {},
    issues: [],
    error: 'انتهت مهلة الاتصال أثناء جلب الصفحة الرئيسية وrobots.txt.',
  },
];

export function createMockProvider(): ProviderBundle {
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

  function requireCurrentUserRecord(): StoredMockUser {
    const current = readSession();
    if (!current) {
      throw new AuthError('unauthorized', 'يجب تسجيل الدخول أولاً.');
    }
    const users = readUsers();
    const record = users.find((u) => u.id === current.user.id);
    if (record) return record;
    return {
      ...current.user,
      status: 'active',
      lastSeenAt: new Date().toISOString(),
      passwordDigest: '',
    };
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

      const users = readUsers();
      if (users.some((u) => normalizeEmail(u.email) === cleanEmail)) {
        throw new AuthError(
          'email_exists',
          'هذا البريد مسجّل بالفعل. يمكنك تسجيل الدخول بدلاً من إنشاء حساب جديد.'
        );
      }

      const now = new Date().toISOString();
      // First created account becomes admin, matching the schema spec in AGENTS.md §5.
      const role: UserRole = users.length === 0 ? 'admin' : 'user';
      const newUser: StoredMockUser = {
        id: createId('usr'),
        email: cleanEmail,
        name: cleanName,
        role,
        planCode: 'starter',
        credits: TRIAL_CREDITS,
        status: 'active',
        emailConfirmed: false,
        createdAt: now,
        lastSeenAt: now,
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
      const matchIndex = users.findIndex((u) => normalizeEmail(u.email) === cleanEmail);
      const match = matchIndex >= 0 ? users[matchIndex] : undefined;
      const digest = mockPasswordDigest(cleanEmail, password);

      if (!match || match.passwordDigest !== digest) {
        throw new AuthError(
          'invalid_credentials',
          'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
        );
      }

      const updated: StoredMockUser = {
        ...match,
        lastSeenAt: new Date().toISOString(),
      };
      const nextUsers = [...users];
      nextUsers[matchIndex] = updated;
      writeUsers(nextUsers);

      const nextSession = createSessionRecord(toSessionUser(updated));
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

    async getSession() {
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

  let sites: Site[] = INITIAL_MOCK_SITES.map(cloneSite);
  let analyses: Analysis[] = INITIAL_MOCK_ANALYSES.map(cloneAnalysis);
  let plans: Plan[] = [];
  let planPages: PlanPage[] = [];
  let drafts: Draft[] = [];
  const ledgerEntries: LedgerEntry[] = [];
  const newId = () =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  const data: Data = {
    async me() {
      return toProfile(requireCurrentUserRecord());
    },

    profile: {
      async get() {
        return toProfile(requireCurrentUserRecord());
      },

      async update(input) {
        const current = readSession();
        if (!current) {
          throw new AuthError('unauthorized', 'يجب تسجيل الدخول أولاً.');
        }
        const cleanName = input.name !== undefined ? input.name.trim() : current.user.name;
        if (cleanName.length < 2) {
          throw new AuthError('invalid_input', 'اكتب الاسم الكامل (حرفان على الأقل).');
        }

        const users = readUsers();
        const idx = users.findIndex((u) => u.id === current.user.id);
        let updatedRecord: StoredMockUser;

        if (idx >= 0) {
          updatedRecord = { ...users[idx], name: cleanName };
          const nextUsers = [...users];
          nextUsers[idx] = updatedRecord;
          writeUsers(nextUsers);
        } else {
          updatedRecord = {
            ...current.user,
            name: cleanName,
            status: 'active',
            lastSeenAt: new Date().toISOString(),
            passwordDigest: '',
          };
        }

        writeSession({
          ...current,
          user: toSessionUser(updatedRecord),
        });

        return toProfile(updatedRecord);
      },
    },

    sites: {
      async list() {
        return sites.map(cloneSite);
      },

      async get(id) {
        const found = sites.find((s) => s.id === id);
        if (!found) {
          throw new Error('الموقع غير موجود.');
        }
        return cloneSite(found);
      },

      async create(input) {
        const normalizedUrl = normalizeSiteUrl(input.url);
        const domain = extractDomain(input.url);
        const next: Site = {
          id: createId('site'),
          url: normalizedUrl,
          domain,
          productName: input.productName.trim(),
          description: (input.description ?? '').trim(),
          competitors: [...(input.competitors ?? [])],
          audience: (input.audience ?? '').trim(),
          createdAt: new Date().toISOString(),
        };
        sites = [next, ...sites];
        return cloneSite(next);
      },

      async update(id, input) {
        const idx = sites.findIndex((s) => s.id === id);
        if (idx < 0) {
          throw new Error('الموقع غير موجود.');
        }
        const existing = sites[idx];
        const nextUrl =
          input.url !== undefined ? normalizeSiteUrl(input.url) : existing.url;
        const nextDomain =
          input.url !== undefined ? extractDomain(input.url) : existing.domain;

        const updated: Site = {
          ...existing,
          url: nextUrl,
          domain: nextDomain,
          productName:
            input.productName !== undefined
              ? input.productName.trim()
              : existing.productName,
          description:
            input.description !== undefined
              ? input.description.trim()
              : existing.description,
          competitors:
            input.competitors !== undefined
              ? [...input.competitors]
              : [...existing.competitors],
          audience:
            input.audience !== undefined
              ? input.audience.trim()
              : existing.audience,
        };

        sites = [...sites.slice(0, idx), updated, ...sites.slice(idx + 1)];
        return cloneSite(updated);
      },

      async remove(id) {
        sites = sites.filter((s) => s.id !== id);
        analyses = analyses.filter((a) => a.siteId !== id);
      },
    },

    analyses: {
      async list(siteId) {
        return analyses
          .filter((a) => a.siteId === siteId)
          .sort((a, b) => Date.parse(b.fetchedAt) - Date.parse(a.fetchedAt))
          .map(cloneAnalysis);
      },

      async get(id) {
        const found = analyses.find((a) => a.id === id);
        if (!found) {
          throw new Error('سجل الفحص غير موجود.');
        }
        return cloneAnalysis(found);
      },

      async latest(siteId) {
        const matches = analyses
          .filter((a) => a.siteId === siteId)
          .sort((a, b) => Date.parse(b.fetchedAt) - Date.parse(a.fetchedAt));
        return matches[0] ? cloneAnalysis(matches[0]) : null;
      },

      async create(input) {
        if (!sites.some((s) => s.id === input.siteId)) {
          throw new Error('تعذر العثور على الموقع المرتبط بهذا الفحص.');
        }
        const status = input.status ?? deriveAnalysisStatus(input.score);
        const created: Analysis = {
          id: createId('an'),
          siteId: input.siteId,
          fetchedAt: input.fetchedAt ?? new Date().toISOString(),
          score: input.score,
          status,
          metrics: { ...(input.metrics ?? {}) },
          issues: (input.issues ?? []).map((issue) => ({ ...issue })),
          ...(input.error !== undefined ? { error: input.error } : {}),
        };
        analyses = [created, ...analyses];
        return cloneAnalysis(created);
      },

      async update(id, input) {
        const idx = analyses.findIndex((a) => a.id === id);
        if (idx < 0) {
          throw new Error('سجل الفحص غير موجود.');
        }
        const existing = analyses[idx];
        const nextScore = input.score !== undefined ? input.score : existing.score;
        const nextStatus =
          input.status !== undefined
            ? input.status
            : input.score !== undefined
              ? deriveAnalysisStatus(nextScore)
              : existing.status;

        const updated: Analysis = {
          ...existing,
          fetchedAt: input.fetchedAt ?? existing.fetchedAt,
          score: nextScore,
          status: nextStatus,
          metrics: input.metrics ? { ...input.metrics } : { ...existing.metrics },
          issues: input.issues
            ? input.issues.map((issue) => ({ ...issue }))
            : existing.issues.map((issue) => ({ ...issue })),
          ...(input.error !== undefined ? { error: input.error } : {}),
        };

        analyses = [...analyses.slice(0, idx), updated, ...analyses.slice(idx + 1)];
        return cloneAnalysis(updated);
      },

      async remove(id) {
        analyses = analyses.filter((a) => a.id !== id);
      },

      async run(siteId) {
        const site = sites.find((s) => s.id === siteId);
        if (!site) {
          throw new Error('تعذر العثور على الموقع المطلوب فحصه.');
        }

        const prev = analyses
          .filter((a) => a.siteId === siteId)
          .sort((a, b) => Date.parse(b.fetchedAt) - Date.parse(a.fetchedAt))[0];

        const nextScore =
          prev && typeof prev.score === 'number'
            ? prev.score
            : site.id === 'site_07'
              ? 76
              : 74;

        const nextAnalysis: Analysis = {
          id: createId('an'),
          siteId,
          fetchedAt: new Date().toISOString(),
          score: nextScore,
          status: deriveAnalysisStatus(nextScore),
          metrics:
            prev?.metrics && Object.keys(prev.metrics).length > 0
              ? { ...prev.metrics }
              : {
                  titleLength: 50,
                  wordCount: 640,
                  internalLinks: 9,
                  hasRobots: true,
                  hasSitemap: true,
                  hasLlms: false,
                  hasSchema: false,
                },
          issues:
            prev?.status === 'failed' || !prev
              ? [
                  {
                    level: 'warning',
                    message: 'ملف llms.txt غير موجود في وضع المعاينة المحلي.',
                    fix: 'أضف ملف llms.txt يلخّص صفحات المنتج الأساسية.',
                  },
                ]
              : prev.issues.map((issue) => ({ ...issue })),
        };

        analyses = [nextAnalysis, ...analyses];
        return cloneAnalysis(nextAnalysis);
      },
    },


    plans: {
      async list(siteId) {
        return plans.filter((plan) => plan.siteId === siteId);
      },
      async create(siteId, brief) {
        const now = new Date().toISOString();
        const plan: Plan = { id: newId(), siteId, status: 'draft', brief, createdAt: now, updatedAt: now };
        plans = [plan, ...plans];
        return plan;
      },
      async pages(planId) {
        return planPages.filter((page) => page.planId === planId).sort((a, b) => a.position - b.position);
      },
      async addPages(planId, siteId, pages) {
        const start = planPages.filter((page) => page.planId === planId).length;
        const created = pages.map((page, index) => ({
          id: newId(),
          planId,
          siteId,
          position: start + index,
          keyword: page.keyword,
          pageType: page.pageType,
          intent: page.intent,
          priority: page.priority,
          reason: page.reason,
          status: 'planned' as const,
          createdAt: new Date().toISOString(),
        }));
        planPages = [...planPages, ...created];
        return created;
      },
      async updatePage(id, patch) {
        const page = planPages.find((item) => item.id === id);
        if (!page) throw new AuthError('invalid_input', 'الصفحة غير موجودة.');
        Object.assign(page, patch);
        return page;
      },
    },

    drafts: {
      async list(siteId) {
        return siteId ? drafts.filter((draft) => draft.siteId === siteId) : [...drafts];
      },
      async create(input) {
        const now = new Date().toISOString();
        const draft: Draft = {
          id: newId(),
          siteId: input.siteId,
          planPageId: input.planPageId ?? null,
          title: input.title,
          slug: input.slug,
          h1: input.h1,
          bodyMd: input.bodyMd,
          faq: input.faq ?? [],
          jsonld: input.jsonld ?? {},
          status: 'pending',
          createdAt: now,
          updatedAt: now,
        };
        drafts = [draft, ...drafts];
        return draft;
      },
      async update(id, patch) {
        const draft = drafts.find((item) => item.id === id);
        if (!draft) throw new AuthError('invalid_input', 'المسودة غير موجودة.');
        Object.assign(draft, patch, { updatedAt: new Date().toISOString() });
        return draft;
      },
      async decide(id, decision) {
        const draft = drafts.find((item) => item.id === id);
        if (!draft) throw new AuthError('invalid_input', 'المسودة غير موجودة.');
        draft.status = decision;
        draft.updatedAt = new Date().toISOString();
        return draft;
      },
      async remove(id) {
        drafts = drafts.filter((draft) => draft.id !== id);
      },
    },

    ledger: {
      async list() {
        return [...ledgerEntries];
      },
    },

    admin: {
      async users() {
        const me = requireCurrentUserRecord();
        if (normalizeUserRole(me.role) !== 'admin') {
          throw new AuthError('forbidden', 'هذه الصفحة متاحة للمشرف فقط.');
        }
        return readUsers()
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .map(toProfile);
      },
    },
  };

  return { mode: 'mock', auth, data };
}
