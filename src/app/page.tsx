import type { Metadata } from 'next';
import Container from '@/components/Container';
import { getSiteStats, formatAsOf, formatMonthYear, buildHomeFaq, type SiteStats } from '@/lib/siteStats';

export async function generateMetadata(): Promise<Metadata> {
  const stats = await getSiteStats();

  const title = stats
    ? `PERM Processing Time: ${stats.medianDays} Days (${formatMonthYear(stats.asOf)}) | Daily PERM Tracker`
    : 'PERM Processing Time Tracker | Daily PERM Timeline & Backlog';
  const description = stats
    ? `PERM processing time is ${stats.medianDays} days as of ${formatAsOf(stats.asOf)}. DOL is certifying ${stats.latestActiveMonth} cases. Track the PERM backlog daily and predict your approval date.`
    : 'Current PERM processing times updated daily from DOL data. Track the PERM backlog, see which months DOL is working on, and predict when your labor certification will be decided.';

  return {
    title,
    description,
    alternates: { canonical: '/' },
    openGraph: {
      type: 'website',
      siteName: 'PERM Analytics',
      url: '/',
      title: stats ? `PERM Processing Time: ${stats.medianDays} Days — Updated Daily` : 'PERM Processing Time Tracker — Updated Daily',
      description,
    },
  };
}

const ORG = {
  '@type': 'Organization',
  '@id': 'https://permupdate.com/#organization',
  name: 'PERM Analytics',
  url: 'https://permupdate.com',
  logo: 'https://permupdate.com/icon.svg',
};

function buildSchema(stats: SiteStats | null) {
  const base: Record<string, unknown>[] = [
    { '@context': 'https://schema.org', ...ORG },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'PERM Analytics',
      url: 'https://permupdate.com',
      publisher: { '@id': ORG['@id'] },
    },
  {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'PERM Timeline Tracker',
    url: 'https://permupdate.com',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Any',
    description:
      'Tracks PERM labor certification processing times and predicts case completion dates using daily Department of Labor data.',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  },
  ];
  if (!stats) return base;

  const asOf = formatAsOf(stats.asOf);
  return [
    ...base,
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: 'PERM Labor Certification Processing Times and Backlog',
      description: `Daily PERM (ETA Form 9089) processing times, DOL queue position by submission month, and pending backlog, derived from public U.S. Department of Labor case status data. As of ${asOf}: median processing time ${stats.medianDays} days, DOL certifying ${stats.latestActiveMonth} submissions, ${stats.currentBacklog.toLocaleString('en-US')} cases pending.`,
      url: 'https://permupdate.com/',
      isAccessibleForFree: true,
      dateModified: stats.asOf,
      temporalCoverage: `2023-12/${stats.asOf.slice(0, 7)}`,
      spatialCoverage: 'United States',
      keywords: ['PERM processing time', 'PERM backlog', 'labor certification', 'ETA-9089', 'green card'],
      variableMeasured: [
        { '@type': 'PropertyValue', name: 'Median PERM processing time', value: stats.medianDays, unitText: 'days' },
        { '@type': 'PropertyValue', name: 'PERM cases pending', value: stats.currentBacklog },
        { '@type': 'PropertyValue', name: 'Submission month DOL is certifying', value: stats.latestActiveMonth },
      ],
      creator: { '@id': ORG['@id'] },
      isBasedOn: 'https://flag.dol.gov/case-status-search',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: buildHomeFaq(stats).map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    },
  ];
}

export default async function Home() {
  const stats = await getSiteStats();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(buildSchema(stats)) }}
      />
      <Container stats={stats} />
    </>
  );
}
