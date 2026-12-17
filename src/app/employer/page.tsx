import type { Metadata } from 'next';
import Link from 'next/link';
import Container from '@/components/Container';
import { getEmployers, approvalRate } from '@/lib/employers';
import { getSiteStats } from '@/lib/siteStats';

export const metadata: Metadata = {
  title: 'PERM Sponsors by Employer | Green Card Sponsorship Stats',
  description:
    'Browse PERM labor certification stats for 1,500+ employers: filings, approval rates, pending cases and top sponsored job titles, from Department of Labor data.',
  alternates: { canonical: '/employer' },
};

const fmt = (n: number) => n.toLocaleString('en-US');

export default async function EmployerIndexPage() {
  const [employers, stats] = await Promise.all([getEmployers(), getSiteStats()]);
  const top = employers.slice(0, 30);

  const byLetter = new Map<string, typeof employers>();
  for (const e of [...employers].sort((a, b) => a.name.localeCompare(b.name))) {
    const first = e.name[0]?.toUpperCase() ?? '#';
    const key = /[A-Z]/.test(first) ? first : '#';
    if (!byLetter.has(key)) byLetter.set(key, []);
    byLetter.get(key)!.push(e);
  }
  const letters = [...byLetter.keys()].sort();

  return (
    <Container stats={stats}>
      <div className="container mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold mb-3 dark:text-white">PERM Sponsors by Employer</h1>
        <p className="text-gray-600 dark:text-gray-300 mb-8 max-w-3xl">
          PERM labor certification stats for {fmt(employers.length)} employers with 25 or more filings since March 2024: how many
          applications each employer filed, how many were certified, and which jobs they sponsor.
        </p>

        <section className="mb-12">
          <h2 className="text-xl font-semibold mb-4 dark:text-white">Top PERM sponsors</h2>
          <div className="overflow-x-auto bg-white dark:bg-gray-800 rounded-lg shadow">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-4 py-3">Employer</th>
                  <th className="px-4 py-3 text-right">Filings</th>
                  <th className="px-4 py-3 text-right">Certified</th>
                  <th className="px-4 py-3 text-right">Approval rate</th>
                </tr>
              </thead>
              <tbody>
                {top.map((e) => {
                  const rate = approvalRate(e);
                  return (
                    <tr key={e.slug} className="border-b dark:border-gray-700">
                      <td className="px-4 py-2">
                        <Link href={`/employer/${e.slug}`} prefetch={false} className="text-blue-700 dark:text-blue-300 hover:underline">
                          {e.name}
                        </Link>
                      </td>
                      <td className="px-4 py-2 text-right tabular-nums dark:text-gray-200">{fmt(e.total)}</td>
                      <td className="px-4 py-2 text-right tabular-nums dark:text-gray-200">{fmt(e.certified)}</td>
                      <td className="px-4 py-2 text-right tabular-nums dark:text-gray-200">
                        {rate !== null ? `${(rate * 100).toFixed(1)}%` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-semibold mb-4 dark:text-white">All employers A–Z</h2>
          <nav className="flex flex-wrap gap-2 mb-6">
            {letters.map((l) => (
              <a key={l} href={`#letter-${l}`} className="px-2.5 py-1 rounded bg-gray-100 dark:bg-gray-800 text-sm dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700">
                {l}
              </a>
            ))}
          </nav>
          {letters.map((l) => (
            <div key={l} id={`letter-${l}`} className="mb-8 scroll-mt-4">
              <h3 className="text-lg font-semibold mb-2 dark:text-white">{l}</h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1 text-sm">
                {byLetter.get(l)!.map((e) => (
                  <li key={e.slug}>
                    <Link href={`/employer/${e.slug}`} prefetch={false} className="text-blue-700 dark:text-blue-300 hover:underline">
                      {e.name}
                    </Link>{' '}
                    <span className="text-gray-500 dark:text-gray-400">({fmt(e.total)})</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      </div>
    </Container>
  );
}
