import { data, type Site } from './provider';

export const STUDIO_CLIENT = {
  url: 'https://studio.sadara-ai.com/',
  productName: 'Sadara Studio',
  description:
    'استوديو تصوير أزياء بالذكاء الاصطناعي لتجار سلة والتجارة الإلكترونية: صور منتجات على موديلات افتراضية وخلفيات احترافية من صورة واحدة.',
  competitors: ['Rokon', 'Botika', 'FASHN'],
  audience: 'تجار ملابس وأزياء على سلة',
};

/** Adds Sadara Studio as a client site (or returns the existing one). */
export async function ensureStudioClient(): Promise<{ site: Site; created: boolean }> {
  const sites = await data.sites.list();
  const existing = sites.find((site) => site.domain === 'studio.sadara-ai.com');
  if (existing) return { site: existing, created: false };
  const site = await data.sites.create(STUDIO_CLIENT);
  return { site, created: true };
}
