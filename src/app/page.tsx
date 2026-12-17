import type { Metadata } from 'next';
import Container from '@/components/Container';
import { getSiteStats, formatAsOf, formatMonthYear } from '@/lib/siteStats';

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

const schemaData = [
  {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'PERM Analytics',
    url: 'https://permupdate.com',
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

export default async function Home() {
  const stats = await getSiteStats();
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemaData) }}
      />
      <Container stats={stats} />
    </>
  );
}
