import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ensureStudioClient } from '../lib/studio-client';
import Shell from '../components/Shell';

type Project = {
  id: string;
  name: string;
  tagline: string;
  url: string;
  cta: string;
  builtIn?: boolean;
};

const BUILT_IN_PROJECTS: Project[] = [
  {
    id: 'sadara-studio',
    name: 'Sadara Studio | استوديو صدارة',
    tagline: 'تصوير منتجات أزياء بالذكاء الاصطناعي لتجار سلة والتجارة الإلكترونية: موديلات افتراضية وخلفيات جاهزة للبيع.',
    url: 'https://studio.sadara-ai.com/',
    cta: 'افتح الاستوديو',
    builtIn: true,
  },
  {
    id: 'seo-sadara',
    name: 'SEO Sadara | صدارة SEO',
    tagline: 'تحليل موقع وخطة صفحات بنية شراء ومسودات عربية بموافقتك، عشان منتجك يتلاقى في جوجل وإجابات الذكاء الاصطناعي.',
    url: 'https://seo-sadara.pages.dev/',
    cta: 'افتح صدارة SEO',
    builtIn: true,
  },
];

const STORAGE_KEY = 'sadara-growth-projects';

const CAMPAIGN_IDEAS = [
  {
    title: 'صورة تبيع + صفحة تقنع',
    body: 'اعمل صورة منتج احترافية في الاستوديو، وبعدين ولّد صفحة مقارنة من SEO Sadara بنفس الكلمة اللي العميل بيبحث بيها. الصورة تجيب العين، والصفحة تجيب قرار الشراء.',
    channel: 'فيسبوك + صفحة منتج',
    campaign: 'studio-photo-seo-page',
  },
  {
    title: 'قبل / بعد لمتجر حقيقي',
    body: 'انشر صورتين لنفس القطعة: تصوير موبايل عادي مقابل نتيجة الاستوديو، واربط البوست بصفحة «بدائل» أو «أسعار» من خطة السيو عشان اللي يقتنع يلاقي مكان يقرأ ويشتري.',
    channel: 'فيسبوك + إنستجرام',
    campaign: 'before-after-store',
  },
  {
    title: 'حزمة التاجر الكاملة',
    body: 'قدّم الاستوديو وSEO Sadara كحزمة واحدة: صور منتجات + صفحات مقارنة وبدائل + وصف عربي جاهز. رسالة واحدة واضحة: «متجرك يتشاف ويتباع».',
    channel: 'لاندينج + واتساب',
    campaign: 'merchant-bundle',
  },
  {
    title: 'صفحة لكل منافس',
    body: 'من خطة SEO Sadara ولّد صفحة «منتجك مقابل المنافس» لكل منافس، وحط فيها صورة من الاستوديو. اللي بيقارن قبل الشراء هو أقرب عميل للشراء.',
    channel: 'جوجل + إجابات AI',
    campaign: 'competitor-pages',
  },
  {
    title: 'أسبوع محتوى من مشروع واحد',
    body: 'خد منتج واحد: صورة من الاستوديو، بوست تعليمي، صفحة دليل من السيو، وسؤال تفاعلي. مشروع واحد يغذي كل القنوات بروابط UTM منفصلة عشان تعرف إيه اللي جاب نتيجة.',
    channel: 'محتوى أسبوعي',
    campaign: 'one-product-week',
  },
];

function loadCustomProjects(): Project[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is Project =>
        Boolean(item) &&
        typeof (item as Project).id === 'string' &&
        typeof (item as Project).name === 'string' &&
        typeof (item as Project).url === 'string',
    );
  } catch {
    return [];
  }
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export default function Growth() {
  const [customProjects, setCustomProjects] = useState<Project[]>([]);
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [url, setUrl] = useState('');
  const [projectId, setProjectId] = useState(BUILT_IN_PROJECTS[0].id);
  const [source, setSource] = useState('facebook');
  const [medium, setMedium] = useState('social');
  const [campaign, setCampaign] = useState('studio-launch');
  const [content, setContent] = useState('');
  const [notice, setNotice] = useState('');
  const [addingStudio, setAddingStudio] = useState(false);
  const navigate = useNavigate();
  const [error, setError] = useState('');

  useEffect(() => {
    setCustomProjects(loadCustomProjects());
  }, []);

  const projects = useMemo(
    () => [...BUILT_IN_PROJECTS, ...customProjects],
    [customProjects],
  );
  const selectedProject = projects.find((project) => project.id === projectId) ?? projects[0];

  const utmUrl = useMemo(() => {
    if (!selectedProject) return '';
    try {
      const target = new URL(normalizeUrl(selectedProject.url));
      if (source.trim()) target.searchParams.set('utm_source', source.trim());
      if (medium.trim()) target.searchParams.set('utm_medium', medium.trim());
      if (campaign.trim()) target.searchParams.set('utm_campaign', campaign.trim());
      if (content.trim()) target.searchParams.set('utm_content', content.trim());
      target.searchParams.set('utm_term', 'sadara-ecosystem');
      return target.toString();
    } catch {
      return '';
    }
  }, [selectedProject, source, medium, campaign, content]);

  function persist(next: Project[]) {
    setCustomProjects(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      setError('المتصفح منع الحفظ المحلي، المشروع هيظهر في الجلسة دي بس.');
    }
  }

  function addProject() {
    setError('');
    setNotice('');
    const cleanName = name.trim();
    const cleanUrl = normalizeUrl(url);
    if (!cleanName || !cleanUrl) {
      setError('اكتب اسم المشروع ورابطه على الأقل.');
      return;
    }
    try {
      new URL(cleanUrl);
    } catch {
      setError('الرابط مش سليم. اكتبه بصيغة example.com أو https://example.com');
      return;
    }
    const project: Project = {
      id: `custom-${Date.now()}`,
      name: cleanName,
      tagline: tagline.trim() || 'مشروع من منظومة صدارة.',
      url: cleanUrl,
      cta: 'افتح المشروع',
    };
    persist([...customProjects, project]);
    setProjectId(project.id);
    setName('');
    setTagline('');
    setUrl('');
    setNotice('اتضاف المشروع لمركز النمو واتحفظ على جهازك.');
  }

  async function addStudioAsClient() {
    setError('');
    setNotice('');
    setAddingStudio(true);
    try {
      const { created } = await ensureStudioClient();
      setNotice(
        created
          ? 'اتضاف Sadara Studio كعميل أول. بنوديك لصفحة الخطط تولّد له خطة صفحات.'
          : 'Sadara Studio موجود أصلًا كعميل. بنوديك لصفحة الخطط.',
      );
      navigate('/app/plans');
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'تعذر إضافة الاستوديو كعميل. ضيفه يدويًا من صفحة المواقع: studio.sadara-ai.com',
      );
    } finally {
      setAddingStudio(false);
    }
  }

  function removeProject(id: string) {
    persist(customProjects.filter((project) => project.id !== id));
    if (projectId === id) setProjectId(BUILT_IN_PROJECTS[0].id);
    setNotice('اتشال المشروع من مركز النمو.');
  }

  async function copyText(text: string, message: string) {
    setError('');
    try {
      await navigator.clipboard.writeText(text);
      setNotice(message);
    } catch {
      setError('المتصفح منع النسخ التلقائي. حدد النص وانسخه يدويًا.');
    }
  }

  return (
    <Shell variant="app" title="مركز النمو">
      <div className="gx-page">
        <div className="gx-head">
          <div>
            <h1>مركز النمو والتسويق المتبادل</h1>
            <p>
              كل مشاريع المنظومة في مكان واحد: الاستوديو يجيب العين بالصورة، وSEO Sadara يجيب
              العميل من البحث. اعمل روابط UTM لكل حملة عشان تعرف كل قناة جابت إيه، من غير تخمين.
            </p>
          </div>
          <Link to="/app/plans" className="btn btn-primary">ولّد خطة صفحات</Link>
        </div>

        {error ? <p className="gx-alert gx-alert-error" role="alert">{error}</p> : null}
        {notice ? <p className="gx-alert gx-alert-success" role="status">{notice}</p> : null}

        <section className="panel-card">
          <div className="panel-card-head">
            <h2>دراسة حالة: العميل الأول Sadara Studio</h2>
            <span className="status-pill status-clay">عميل داخل صدارة SEO</span>
          </div>
          <p className="gx-muted">
            الاستوديو هنا مش إعلان، هو عميل بيستخدم صدارة SEO لتسويق نفسه: موقع
            studio.sadara-ai.com بيتضاف كموقع عميل، وتتولد له خطة صفحات بنية شراء موجهة
            لتجار ملابس وأزياء على سلة: «Sadara Studio مقابل Rokon»، «بدائل Rokon»،
            «أسعار Sadara Studio»، و«Sadara Studio لتجار ملابس وأزياء على سلة».
            كل صفحة تتحول لمسودة عربية تراجعها وتعتمدها وتصدّرها، ونفس الأسلوب يتكرر
            مع أي عميل أو مشروع تاني.
          </p>
          <div className="gx-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={addingStudio}
              onClick={() => void addStudioAsClient()}
            >
              {addingStudio ? 'جارٍ الإضافة...' : 'ضيف الاستوديو كعميل وابدأ خطته'}
            </button>
            <Link to="/app/sites" className="btn btn-ghost">شوف مواقع العملاء</Link>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-card-head">
            <h2>مشاريع المنظومة</h2>
            <span className="gx-muted">ضيف أي مشروع جديد وهيتحفظ على جهازك</span>
          </div>
          <div className="gx-project-grid">
            {projects.map((project) => (
              <article key={project.id} className="gx-project-card">
                <h3>{project.name}</h3>
                <p>{project.tagline}</p>
                <p className="gx-muted" dir="ltr">{project.url}</p>
                <div className="gx-actions">
                  <a href={project.url} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">
                    {project.cta}
                  </a>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setProjectId(project.id);
                      setNotice(`اخترت ${project.name} لمنشئ روابط UTM تحت.`);
                    }}
                  >
                    اعمل رابط حملة
                  </button>
                  {!project.builtIn ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => removeProject(project.id)}
                    >
                      شيل المشروع
                    </button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>

          <div className="gx-form-grid gx-add-project">
            <label className="gx-field">
              <span>اسم مشروع جديد</span>
              <input value={name} onChange={(event) => setName(event.target.value)} placeholder="مثال: وصّل" />
            </label>
            <label className="gx-field">
              <span>رابط المشروع</span>
              <input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="example.com" dir="ltr" />
            </label>
            <label className="gx-field">
              <span>وصف قصير يبيع المشروع</span>
              <input value={tagline} onChange={(event) => setTagline(event.target.value)} placeholder="بيعمل إيه ولمين؟" />
            </label>
            <button type="button" className="btn btn-ghost" onClick={addProject}>
              ضيف المشروع
            </button>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-card-head">
            <h2>منشئ روابط UTM</h2>
            <span className="status-pill status-sand">قياس حقيقي بدل التخمين</span>
          </div>
          <div className="gx-form-grid">
            <label className="gx-field">
              <span>المشروع</span>
              <select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
            </label>
            <label className="gx-field">
              <span>المصدر utm_source</span>
              <input value={source} onChange={(event) => setSource(event.target.value)} placeholder="facebook" dir="ltr" />
            </label>
            <label className="gx-field">
              <span>الوسيط utm_medium</span>
              <input value={medium} onChange={(event) => setMedium(event.target.value)} placeholder="social" dir="ltr" />
            </label>
            <label className="gx-field">
              <span>الحملة utm_campaign</span>
              <input value={campaign} onChange={(event) => setCampaign(event.target.value)} placeholder="studio-launch" dir="ltr" />
            </label>
            <label className="gx-field">
              <span>المحتوى utm_content (اختياري)</span>
              <input value={content} onChange={(event) => setContent(event.target.value)} placeholder="before-after-1" dir="ltr" />
            </label>
          </div>
          <label className="gx-field gx-field-wide">
            <span>الرابط الجاهز للنشر</span>
            <input value={utmUrl} readOnly dir="ltr" />
          </label>
          <div className="gx-actions">
            <button
              type="button"
              className="btn btn-primary"
              disabled={!utmUrl}
              onClick={() => void copyText(utmUrl, 'اتنسخ رابط الحملة. الصقه في البوست أو الإعلان.')}
            >
              انسخ الرابط
            </button>
            {utmUrl ? (
              <a href={utmUrl} target="_blank" rel="noreferrer" className="btn btn-ghost">
                جرّب الرابط
              </a>
            ) : null}
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-card-head">
            <h2>أفكار حملات جاهزة تربط الاستوديو بالسيو</h2>
            <span className="gx-muted">اختار فكرة وانسخ نصها أو حوّلها لرابط حملة</span>
          </div>
          <div className="gx-card-list">
            {CAMPAIGN_IDEAS.map((idea) => (
              <article key={idea.campaign} className="gx-row-card">
                <div className="gx-row-main">
                  <div className="gx-row-tags">
                    <span className="status-pill status-sand">{idea.channel}</span>
                    <span className="gx-muted" dir="ltr">{idea.campaign}</span>
                  </div>
                  <h3>{idea.title}</h3>
                  <p>{idea.body}</p>
                </div>
                <div className="gx-actions">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setCampaign(idea.campaign);
                      setNotice(`اتظبطت الحملة على ${idea.campaign}. انسخ الرابط من منشئ UTM فوق.`);
                    }}
                  >
                    استخدمها كحملة
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => void copyText(`${idea.title}\n${idea.body}`, 'اتنسخ نص الفكرة.')}
                  >
                    انسخ الفكرة
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </Shell>
  );
}
