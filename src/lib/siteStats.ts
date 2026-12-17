import type { DashboardData } from '@/services/permService';

/**
 * Headline PERM stats baked into the static HTML at build time, so search
 * engines see current numbers. The site is a static export on GitHub Pages;
 * freshness comes from the scheduled rebuild in .github/workflows/deploy.yml.
 */
export interface SiteStats {
  medianDays: number;
  lowerDays: number;
  upperDays: number;
  /** e.g. "May 2026": latest submission month DOL is certifying */
  latestActiveMonth: string;
  currentBacklog: number;
  /** ISO date (YYYY-MM-DD) of the latest data */
  asOf: string;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

let cached: Promise<SiteStats | null> | null = null;

async function loadSiteStats(): Promise<SiteStats | null> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) return null;

  try {
    const res = await fetch(`${apiUrl}/data/dashboard?days=30&data_type=certified`, {
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`status ${res.status}`);
    const data: DashboardData = await res.json();

    const pt = data.metrics.processing_times;
    const monthNum = data.perm_cases.latest_month_activity.latest_active_month;
    // Find the newest backlog entry for that month number to get its year
    const sameMonth = data.monthly_backlog.filter((m) => m.month.startsWith(MONTHS[monthNum - 1]));
    const backlogMatch = sameMonth.filter((m) => m.is_active).at(-1) ?? sameMonth.at(-1);
    const latestActiveMonth = backlogMatch?.month ?? MONTHS[monthNum - 1];

    return {
      medianDays: pt.median_days,
      lowerDays: pt.lower_estimate_days,
      upperDays: pt.upper_estimate_days,
      latestActiveMonth,
      currentBacklog: data.metrics.current_backlog,
      asOf: data.perm_cases.daily_activity.data_date || pt.as_of_date.slice(0, 10),
    };
  } catch (error) {
    // Never fail the build over this; pages fall back to generic copy
    console.warn('[siteStats] Could not load dashboard stats at build time:', error);
    return null;
  }
}

/** Memoized per build so every page shares one API call. */
export function getSiteStats(): Promise<SiteStats | null> {
  cached ??= loadSiteStats();
  return cached;
}

export function formatAsOf(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

export function formatMonthYear(iso: string): string {
  const [y, m] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

/** Live Q&A used for both the visible homepage FAQ and its FAQPage JSON-LD. */
export function buildHomeFaq(stats: SiteStats): { q: string; a: string }[] {
  const asOf = formatAsOf(stats.asOf);
  return [
    {
      q: 'How long does PERM processing take right now?',
      a: `As of ${asOf}, PERM applications take about ${stats.medianDays} days to process (range ${stats.lowerDays}-${stats.upperDays} days)`,
    },
    {
      q: 'Which PERM submission month is DOL processing now?',
      a: `As of ${asOf}, the Department of Labor is certifying PERM applications submitted in ${stats.latestActiveMonth}. Within each submission month, DOL works roughly alphabetically by employer name.`,
    },
    {
      q: 'How many PERM applications are pending?',
      a: `About ${stats.currentBacklog.toLocaleString('en-US')} PERM applications are pending in analyst review as of ${asOf}, based on daily Department of Labor case status data.`,
    },
    {
      q: 'How often is this PERM data updated?',
      a: 'PERM Analytics updates its processing times, backlog and case statuses daily, around 9 PM Eastern, from public Department of Labor data.',
    },
  ];
}
