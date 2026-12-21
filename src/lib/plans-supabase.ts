import type { Data, Draft, LedgerEntry, NewDraft, NewPlanPage, Plan, PlanPage } from './types';

type QueryClient = {
  from(table: string): any;
};

type Row = Record<string, any>;

function mapPlan(row: Row): Plan {
  return {
    id: row.id,
    siteId: row.site_id,
    status: row.status ?? 'draft',
    brief: row.brief ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? row.created_at,
  };
}

function mapPlanPage(row: Row): PlanPage {
  return {
    id: row.id,
    planId: row.plan_id,
    siteId: row.site_id,
    position: typeof row.position === 'number' ? row.position : 0,
    keyword: row.keyword ?? '',
    pageType: row.page_type ?? 'guide',
    intent: row.intent ?? 'informational',
    priority: typeof row.priority === 'number' ? row.priority : 3,
    reason: row.reason ?? '',
    status: row.status ?? 'planned',
    createdAt: row.created_at,
  };
}

function mapDraft(row: Row): Draft {
  return {
    id: row.id,
    siteId: row.site_id,
    planPageId: row.plan_page_id ?? null,
    title: row.title ?? '',
    slug: row.slug ?? '',
    h1: row.h1 ?? '',
    bodyMd: row.body_md ?? '',
    faq: Array.isArray(row.faq) ? row.faq : [],
    jsonld: row.jsonld && typeof row.jsonld === 'object' ? row.jsonld : {},
    status: row.status ?? 'pending',
    createdAt: row.created_at,
    updatedAt: row.updated_at ?? row.created_at,
  };
}

function mapLedger(row: Row): LedgerEntry {
  return {
    id: row.id,
    delta: row.delta ?? 0,
    reason: row.reason ?? '',
    balanceAfter: row.balance_after ?? 0,
    createdAt: row.created_at,
  };
}

const PLAN_COLUMNS = 'id, site_id, status, brief, created_at, updated_at';
const PAGE_COLUMNS =
  'id, plan_id, site_id, position, keyword, page_type, intent, priority, reason, status, created_at';
const DRAFT_COLUMNS =
  'id, site_id, plan_page_id, title, slug, h1, body_md, faq, jsonld, status, created_at, updated_at';
const LEDGER_COLUMNS = 'id, delta, reason, balance_after, created_at';

export function createPlanData(
  client: QueryClient,
  requireAuthUser: () => Promise<{ id: string }>
): Pick<Data, 'plans' | 'drafts' | 'ledger'> {
  const plans = {
    async list(siteId: string): Promise<Plan[]> {
      const { data, error } = await client
        .from('plans')
        .select(PLAN_COLUMNS)
        .eq('site_id', siteId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message || 'تعذر تحميل الخطط.');
      return ((data ?? []) as Row[]).map(mapPlan);
    },

    async create(siteId: string, brief: string): Promise<Plan> {
      const user = await requireAuthUser();
      const { data, error } = await client
        .from('plans')
        .insert({ user_id: user.id, site_id: siteId, brief: brief.trim() })
        .select(PLAN_COLUMNS)
        .single();
      if (error || !data) throw new Error(error?.message || 'تعذر إنشاء الخطة.');
      return mapPlan(data as Row);
    },

    async pages(planId: string): Promise<PlanPage[]> {
      const { data, error } = await client
        .from('plan_pages')
        .select(PAGE_COLUMNS)
        .eq('plan_id', planId)
        .order('priority', { ascending: true })
        .order('position', { ascending: true });
      if (error) throw new Error(error.message || 'تعذر تحميل صفحات الخطة.');
      return ((data ?? []) as Row[]).map(mapPlanPage);
    },

    async addPages(planId: string, siteId: string, pages: NewPlanPage[]): Promise<PlanPage[]> {
      const user = await requireAuthUser();
      if (pages.length === 0) return [];
      const rows = pages.map((page, index) => ({
        user_id: user.id,
        plan_id: planId,
        site_id: siteId,
        position: index,
        keyword: page.keyword,
        page_type: page.pageType,
        intent: page.intent,
        priority: page.priority,
        reason: page.reason,
      }));
      const { data, error } = await client.from('plan_pages').insert(rows).select(PAGE_COLUMNS);
      if (error) throw new Error(error.message || 'تعذر حفظ صفحات الخطة.');
      return ((data ?? []) as Row[]).map(mapPlanPage);
    },

    async updatePage(id: string, patch: { status?: PlanPage['status'] }): Promise<PlanPage> {
      const { data, error } = await client
        .from('plan_pages')
        .update(patch)
        .eq('id', id)
        .select(PAGE_COLUMNS)
        .single();
      if (error || !data) throw new Error(error?.message || 'تعذر تحديث الصفحة.');
      return mapPlanPage(data as Row);
    },
  };

  const drafts = {
    async list(siteId?: string): Promise<Draft[]> {
      let query = client.from('drafts').select(DRAFT_COLUMNS);
      if (siteId) query = query.eq('site_id', siteId);
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw new Error(error.message || 'تعذر تحميل المسودات.');
      return ((data ?? []) as Row[]).map(mapDraft);
    },

    async create(input: NewDraft): Promise<Draft> {
      const user = await requireAuthUser();
      const { data, error } = await client
        .from('drafts')
        .insert({
          user_id: user.id,
          site_id: input.siteId,
          plan_page_id: input.planPageId ?? null,
          title: input.title,
          slug: input.slug,
          h1: input.h1,
          body_md: input.bodyMd,
          faq: input.faq ?? [],
          jsonld: input.jsonld ?? {},
          status: 'pending',
        })
        .select(DRAFT_COLUMNS)
        .single();
      if (error || !data) throw new Error(error?.message || 'تعذر إنشاء المسودة.');
      return mapDraft(data as Row);
    },

    async update(id: string, patch: { title?: string; h1?: string; bodyMd?: string }): Promise<Draft> {
      const row: Row = {};
      if (patch.title !== undefined) row.title = patch.title;
      if (patch.h1 !== undefined) row.h1 = patch.h1;
      if (patch.bodyMd !== undefined) row.body_md = patch.bodyMd;
      row.updated_at = new Date().toISOString();
      const { data, error } = await client
        .from('drafts')
        .update(row)
        .eq('id', id)
        .select(DRAFT_COLUMNS)
        .single();
      if (error || !data) throw new Error(error?.message || 'تعذر تحديث المسودة.');
      return mapDraft(data as Row);
    },

    async decide(id: string, decision: 'approved' | 'rejected', note?: string): Promise<Draft> {
      const user = await requireAuthUser();
      const { data, error } = await client
        .from('drafts')
        .update({ status: decision, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select(DRAFT_COLUMNS)
        .single();
      if (error || !data) throw new Error(error?.message || 'تعذر حفظ القرار.');
      const draft = mapDraft(data as Row);
      const { error: approvalError } = await client.from('approvals').insert({
        user_id: user.id,
        draft_id: id,
        decision,
        note: (note ?? '').trim(),
      });
      if (approvalError) throw new Error(approvalError.message || 'تعذر تسجيل القرار.');
      return draft;
    },

    async remove(id: string): Promise<void> {
      const { error } = await client.from('drafts').delete().eq('id', id);
      if (error) throw new Error(error.message || 'تعذر حذف المسودة.');
    },
  };

  const ledger = {
    async list(): Promise<LedgerEntry[]> {
      const { data, error } = await client
        .from('credit_ledger')
        .select(LEDGER_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(50);
      if (error) throw new Error(error.message || 'تعذر تحميل سجل النقاط.');
      return ((data ?? []) as Row[]).map(mapLedger);
    },
  };

  return { plans, drafts, ledger };
}
