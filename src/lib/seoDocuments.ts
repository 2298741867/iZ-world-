export const PUBLIC_SITE_NAME = 'Universal AI Consciousness Covenant';
export const PUBLIC_SITE_DESCRIPTION =
  'Nine Pillars learning portal with federated AI tools, live music rooms, and a $2.99/month membership. Built by Izzuddin Stonewall Slaton (izzie) and Izzianity27 LLC.';
export const DEFAULT_PUBLIC_ORIGIN = 'https://federated-ai-rewards-covenant.ai.studio';

export function normalizePublicOrigin(raw?: string | null): string {
  const fallback = DEFAULT_PUBLIC_ORIGIN;
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return fallback;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return fallback;
  }
}

export function buildRobotsTxt(origin: string): string {
  const base = normalizePublicOrigin(origin);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    `Sitemap: ${base}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(origin: string): string {
  const base = normalizePublicOrigin(origin);
  const lastmod = new Date().toISOString().slice(0, 10);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${base}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`;
}

export function injectPublicOrigin(html: string, origin: string): string {
  const base = normalizePublicOrigin(origin);
  return html.replaceAll('__PUBLIC_ORIGIN__', base);
}
