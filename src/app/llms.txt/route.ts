import { getSiteStats, formatAsOf } from '@/lib/siteStats';
import { getEmployers } from '@/lib/employers';

export const dynamic = 'force-static';

const BASE = 'https://permupdate.com';

/** /llms.txt (llmstxt.org): a plain-text site summary for AI assistants, regenerated each build. */
export async function GET() {
  const [stats, employers] = await Promise.all([getSiteStats(), getEmployers()]);

  const current = stats
    ? [
        `## Current PERM numbers (as of ${formatAsOf(stats.asOf)})`,
        '',
        `- Median PERM processing time: ${stats.medianDays} days (range ${stats.lowerDays}-${stats.upperDays} days)`,
        `- Submission month DOL is certifying: ${stats.latestActiveMonth}`,
        `- PERM cases pending: ${stats.currentBacklog.toLocaleString('en-US')}`,
        '- Within a submission month, DOL works roughly alphabetically by employer name.',
        '',
      ]
    : [];

  const body = [
    '# PERM Analytics (permupdate.com)',
    '',
    '> Daily PERM labor certification (ETA Form 9089) processing times, DOL backlog by submission month, case status changes, and timeline predictions, derived from public U.S. Department of Labor data. Updated daily around 9 PM Eastern.',
    '',
    ...current,
    '## Key pages',
    '',
    `- [PERM processing time tracker](${BASE}/): current processing time, backlog by month, daily certified volume, and a decision-date estimator`,
    `- [Daily updated PERM cases](${BASE}/updated-cases): cases whose status changed on a given day`,
    `- [PERM case search](${BASE}/case-search): look up cases by employer and submission date`,
    `- [PERM sponsors by employer](${BASE}/employer): filings, approval rates and sponsored job titles for ${employers.length.toLocaleString('en-US')} employers`,
    `- [Visa bulletin tracker](${BASE}/visa-bulletin): EB-2 and EB-3 priority date history`,
    `- [How the timeline estimator works](${BASE}/how-it-works)`,
    `- [PERM process explained](${BASE}/about-perm-process)`,
    `- [FAQ](${BASE}/faq)`,
    '',
    '## Top PERM sponsors',
    '',
    ...employers.slice(0, 50).map((e) => `- [${e.name}](${BASE}/employer/${e.slug}): ${e.total.toLocaleString('en-US')} PERM filings since March 2024`),
    '',
    '## Notes',
    '',
    '- Data is informational, not legal advice. The official source for an individual case is the DOL FLAG case status search: https://flag.dol.gov/case-status-search',
    '',
  ].join('\n');

  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
