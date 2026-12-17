import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Container from '@/components/Container';
import { getEmployers, getEmployer, getRelatedEmployers, approvalRate, type Employer } from '@/lib/employers';
import { getSiteStats, formatAsOf, type SiteStats } from '@/lib/siteStats';

export const dynamicParams = false;

export async function generateStaticParams() {
  const employers = await getEmployers();
  return employers.map((e) => ({ slug: e.slug }));
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const monthLabel = (ym: string, long = false) => {
  const [y, m] = ym.split('-').map(Number);
  return `${(long ? LONG_MONTHS : SHORT_MONTHS)[m - 1]} ${y}`;
};
const fmt = (n: number) => n.toLocaleString('en-US');
const pct = (r: number) => `${(r * 100).toFixed(1)}%`;

function letterPosition(letter: string): string {
  const l = letter.toUpperCase();
  if (l >= 'A' && l <= 'I') return 'early';
  if (l >= 'J' && l <= 'R') return 'in the middle of';
  return 'late in';
}

function buildFaq(e: Employer, stats: SiteStats | null) {
  const rate = approvalRate(e);
  const faq: { q: string; a: string }[] = [
    {
      q: `Does ${e.name} sponsor green cards?`,
      a: `Yes. ${e.name} has filed ${fmt(e.total)} PERM labor certification applications since March 2024, the first step of employment-based green card sponsorship. Its most recent filing in our data was submitted in ${monthLabel(e.last_submit.slice(0, 7), true)}.`,
    },
  ];
  if (rate !== null) {
    faq.push({
      q: `What is ${e.name}'s PERM approval rate?`,
      a: `Of ${e.name}'s decided PERM applications filed since March 2024, ${pct(rate)} were certified (${fmt(e.certified)} certified, ${fmt(e.denied)} denied). A further ${fmt(e.withdrawn)} were withdrawn and ${fmt(e.pending)} are still pending.`,
    });
  }
  faq.push({
    q: `How long does PERM take for ${e.name}?`,
    a: stats
      ? `PERM applications currently take about ${stats.medianDays} days (${stats.lowerDays}-${stats.upperDays} days) as of ${formatAsOf(stats.asOf)}, and DOL is certifying cases submitted in ${stats.latestActiveMonth}. Within each submission month DOL works roughly alphabetically by employer name, so ${e.name} (letter ${e.first_letter}) is typically reached ${letterPosition(e.first_letter)} each month's batch.`
      : `Within each submission month DOL works roughly alphabetically by employer name, so ${e.name} (letter ${e.first_letter}) is typically reached ${letterPosition(e.first_letter)} each month's batch. See the PERM processing time tracker for today's numbers.`,
  });
  return faq;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const e = await getEmployer(slug);
  if (!e) return {};
  const rate = approvalRate(e);
  const title = `${e.name} PERM & Green Card Sponsorship Stats`;
  const description = `${e.name} filed ${fmt(e.total)} PERM applications since March 2024: ${fmt(e.certified)} certified${rate !== null ? ` (${pct(rate)} approval rate)` : ''}, ${fmt(e.pending)} pending. Monthly filings, top job titles and PERM processing time.`;
  return {
    title,
    description,
    alternates: { canonical: `/employer/${e.slug}` },
    openGraph: { title, description, url: `/employer/${e.slug}` },
  };
}

export default async function EmployerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const e = await getEmployer(slug);
  if (!e) notFound();

  const [stats, related] = await Promise.all([getSiteStats(), getRelatedEmployers(e)]);
  const rate = approvalRate(e);
  const recentMonths = e.months.slice(-24);
  const maxFiled = Math.max(...recentMonths.map((m) => m.filed), 1);
  const faq = buildFaq(e, stats);

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://permupdate.com/' },
        { '@type': 'ListItem', position: 2, name: 'PERM by Employer', item: 'https://permupdate.com/employer' },
        { '@type': 'ListItem', position: 3, name: e.name, item: `https://permupdate.com/employer/${e.slug}` },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(({ q, a }) => ({
        '@type': 'Question',
        name: q,
        acceptedAnswer: { '@type': 'Answer', text: a },
      })),
    },
  ];

  const statCards = [
    { label: 'PERM filings', value: fmt(e.total) },
    { label: 'Certified', value: fmt(e.certified) },
    { label: 'Approval rate', value: rate !== null ? pct(rate) : '—' },
    { label: 'Pending', value: fmt(e.pending) },
  ];

  return (
    <Container stats={stats}>
      <div className="container mx-auto px-4 py-12">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

        <nav className="text-sm text-gray-500 dark:text-gray-400 mb-4" aria-label="Breadcrumb">
          <Link href="/" className="hover:underline">Home</Link>
          {' / '}
          <Link href="/employer" className="hover:underline">PERM by Employer</Link>
          {' / '}
          <span className="text-gray-700 dark:text-gray-300">{e.name}</span>
        </nav>

        <h1 className="text-3xl font-bold mb-3 dark:text-white">{e.name} PERM Labor Certification Stats</h1>
        <p className="text-gray-600 dark:text-gray-300 mb-8 max-w-3xl">
          {e.name} has filed <strong>{fmt(e.total)}</strong> PERM applications with the Department of Labor between{' '}
          {monthLabel(e.first_submit.slice(0, 7), true)} and {monthLabel(e.last_submit.slice(0, 7), true)}.{' '}
          {fmt(e.certified)} have been certified, {fmt(e.denied)} denied, {fmt(e.withdrawn)} withdrawn, and {fmt(e.pending)} are still pending.
        </p>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
          {statCards.map((c) => (
            <div key={c.label} className="bg-white dark:bg-gray-800 p-5 rounded-lg shadow">
              <div className="text-sm text-gray-500 dark:text-gray-400">{c.label}</div>
              <div className="text-2xl font-bold dark:text-white">{c.value}</div>
            </div>
          ))}
        </div>

        {stats && (
          <section className="mb-10 p-6 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
            <h2 className="text-xl font-semibold mb-2 text-yellow-900 dark:text-yellow-100">Where are {e.name}&apos;s pending cases?</h2>
            <p className="text-yellow-800 dark:text-yellow-200">
              As of {formatAsOf(stats.asOf)}, DOL is certifying PERM applications submitted in <strong>{stats.latestActiveMonth}</strong>, and
              the typical PERM processing time is about <strong>{stats.medianDays} days</strong>. Within each submission month DOL works
              roughly alphabetically by employer name, so {e.name} (letter <strong>{e.first_letter}</strong>) is usually reached{' '}
              {letterPosition(e.first_letter)} the month&apos;s batch.
            </p>
            <Link href="/" className="inline-block mt-3 text-blue-700 dark:text-blue-300 font-medium hover:underline">
              Estimate your PERM decision date →
            </Link>
          </section>
        )}

        <section className="mb-10 bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
          <h2 className="text-xl font-semibold mb-4 dark:text-white">{e.name} PERM filings by month</h2>
          <div className="space-y-1.5">
            {recentMonths.map((m) => (
              <div key={m.month} className="flex items-center gap-3 text-sm">
                <span className="w-20 shrink-0 text-gray-600 dark:text-gray-400">{monthLabel(m.month)}</span>
                <div className="flex-1 h-4 bg-gray-100 dark:bg-gray-700 rounded relative overflow-hidden">
                  <div className="absolute inset-y-0 left-0 bg-blue-300 dark:bg-blue-800" style={{ width: `${(m.filed / maxFiled) * 100}%` }} />
                  <div className="absolute inset-y-0 left-0 bg-blue-600 dark:bg-blue-400" style={{ width: `${(m.certified / maxFiled) * 100}%` }} />
                </div>
                <span className="w-28 shrink-0 text-right tabular-nums text-gray-700 dark:text-gray-300">
                  {fmt(m.certified)} / {fmt(m.filed)}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Dark bar: certified. Light bar: filed. Numbers show certified / filed by submission month.
          </p>
        </section>

        {e.titles.length > 0 && (
          <section className="mb-10 bg-white dark:bg-gray-800 p-6 rounded-lg shadow">
            <h2 className="text-xl font-semibold mb-4 dark:text-white">Top job titles {e.name} sponsors</h2>
            <ul className="divide-y divide-gray-100 dark:divide-gray-700">
              {e.titles.map((t) => (
                <li key={t.title} className="flex justify-between py-2 text-sm">
                  <span className="dark:text-gray-200">{t.title}</span>
                  <span className="tabular-nums text-gray-600 dark:text-gray-400">{fmt(t.count)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mb-10">
          <h2 className="text-xl font-semibold mb-4 dark:text-white">Frequently asked questions</h2>
          <div className="space-y-5">
            {faq.map(({ q, a }) => (
              <div key={q}>
                <h3 className="font-semibold dark:text-white">{q}</h3>
                <p className="text-gray-600 dark:text-gray-300">{a}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mb-10 p-6 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
          <h2 className="text-lg font-semibold mb-2 text-blue-800 dark:text-blue-200">Looking for a specific case?</h2>
          <p className="text-blue-700 dark:text-blue-300">
            Search individual {e.name} PERM cases by submission date, including case numbers and current status.
          </p>
          <Link
            href={`/case-search?company=${encodeURIComponent(e.name)}`}
            className="inline-block mt-3 text-blue-700 dark:text-blue-300 font-medium hover:underline"
          >
            Search {e.name} cases →
          </Link>
        </section>

        {related.length > 0 && (
          <section>
            <h2 className="text-xl font-semibold mb-4 dark:text-white">Similar PERM sponsors</h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {related.map((r) => (
                <li key={r.slug}>
                  <Link
                    href={`/employer/${r.slug}`}
                    prefetch={false}
                    className="block p-4 bg-white dark:bg-gray-800 rounded-lg shadow hover:shadow-md transition-shadow"
                  >
                    <div className="font-medium dark:text-white">{r.name}</div>
                    <div className="text-sm text-gray-500 dark:text-gray-400">{fmt(r.total)} PERM filings</div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mt-10 text-xs text-gray-500 dark:text-gray-400">
          Based on PERM cases submitted since March 2024, from public Department of Labor data. Employer names are grouped as filed with DOL,
          so related entities may appear separately. For informational purposes only; not legal advice.
        </p>
      </div>
    </Container>
  );
}
