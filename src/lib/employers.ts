/**
 * Employer aggregate stats for the static /employer pages, fetched once per
 * build worker from the backend's /data/employer-stats endpoint.
 *
 * Unlike siteStats, a failed fetch fails the build: deploying without these
 * pages would 404 every indexed employer URL, while a failed build just
 * leaves the previous deployment live.
 */

export interface EmployerMonth {
  month: string; // YYYY-MM
  filed: number;
  certified: number;
}

export interface Employer {
  slug: string;
  name: string;
  first_letter: string;
  total: number;
  certified: number;
  denied: number;
  withdrawn: number;
  pending: number;
  first_submit: string;
  last_submit: string;
  months: EmployerMonth[];
  titles: { title: string; count: number }[];
}

type ApiEmployer = Omit<Employer, 'slug'>;

export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

async function fetchWithRetry(url: string, attempts = 3): Promise<Response> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (res.ok) return res;
      lastError = new Error(`status ${res.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
  }
  throw lastError;
}

async function loadEmployers(): Promise<Employer[]> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) throw new Error('[employers] NEXT_PUBLIC_API_URL is not set');

  const res = await fetchWithRetry(`${apiUrl}/data/employer-stats?min_cases=25`);
  const data: { employers: ApiEmployer[] } = await res.json();
  if (!data.employers?.length) throw new Error('[employers] API returned no employers');

  // Stable unique slugs: employers arrive sorted by total desc, so the bigger
  // filer keeps the clean slug on a collision.
  const seen = new Map<string, number>();
  return data.employers
    .map((e) => {
      const base = slugify(e.name) || 'employer';
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      return { ...e, slug: n === 1 ? base : `${base}-${n}` };
    });
}

let cached: Promise<Employer[]> | null = null;

export function getEmployers(): Promise<Employer[]> {
  cached ??= loadEmployers();
  return cached;
}

export async function getEmployer(slug: string): Promise<Employer | undefined> {
  return (await getEmployers()).find((e) => e.slug === slug);
}

/** Certified / (certified + denied); null when nothing is decided yet. */
export function approvalRate(e: Employer): number | null {
  const decided = e.certified + e.denied;
  return decided > 0 ? e.certified / decided : null;
}

/** Other employers whose most common job title matches, biggest first. */
export async function getRelatedEmployers(e: Employer, limit = 6): Promise<Employer[]> {
  const topTitle = e.titles[0]?.title.toLowerCase();
  const all = await getEmployers();
  const sameTitle = topTitle
    ? all.filter((o) => o.slug !== e.slug && o.titles[0]?.title.toLowerCase() === topTitle)
    : [];
  if (sameTitle.length >= limit) return sameTitle.slice(0, limit);
  // Pad with same-letter employers so every page links somewhere
  const sameLetter = all.filter(
    (o) => o.slug !== e.slug && o.first_letter === e.first_letter && !sameTitle.includes(o),
  );
  return [...sameTitle, ...sameLetter].slice(0, limit);
}
