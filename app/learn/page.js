// Index of every public lesson, grouped by learning path. Each path has an
// anchor (/learn#<course-slug>) so lessons, guides and emails can link to it.
import Link from 'next/link';
import PublicNav from '@/components/PublicNav';
import PublicFooter from '@/components/PublicFooter';
import { allCoursesMerged } from '@/lib/api/data';
import { publicCourseTitle } from '@/lib/api/utils';

// Admin edits (titles, hidden paths, new lessons) must show without a deploy.
export const dynamic = 'force-dynamic';

const siteUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://onlinespiritsclub.com';
const title = 'All Lessons: Free 5-Minute Drinks Training · Online Spirits Club';
const description =
  'Every free lesson in one place: beer, wine, whiskey, gin, rum, tequila, vodka, liqueurs and cocktails. About five minutes each. No account needed.';

export const metadata = {
  title,
  description,
  alternates: { canonical: `${siteUrl}/learn` },
  openGraph: { title, description, url: `${siteUrl}/learn`, type: 'website', siteName: 'Online Spirits Club' },
};

export default async function LearnIndex() {
  const courses = (await allCoursesMerged())
    .map((c) => ({
      slug: c.slug,
      title: publicCourseTitle(c),
      tagline: c.tagline,
      lessons: Array.isArray(c.lessons) ? c.lessons.filter((l) => l?.slug && l?.title) : [],
    }))
    .filter((c) => c.lessons.length > 0);
  const total = courses.reduce((n, c) => n + c.lessons.length, 0);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <PublicNav />
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-10 md:pt-16">
        <div className="text-[11px] uppercase tracking-[0.22em] text-slate-500 font-medium">All lessons</div>
        <h1 className="mt-4 text-4xl md:text-5xl font-semibold tracking-tight">Pick one. It takes five minutes.</h1>
        <p className="mt-4 text-lg text-slate-600 leading-relaxed">
          {total} free lessons. Read it, flip the cards, do the quick test. You don’t need an account.
        </p>

        <nav aria-label="Learning paths" className="mt-8 flex flex-wrap gap-2">
          {courses.map((c) => (
            <a key={c.slug} href={`#${c.slug}`} className="inline-flex h-10 items-center rounded-full border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:border-blue-400 hover:text-blue-700">
              {c.title}
            </a>
          ))}
        </nav>

        {courses.map((c) => (
          <section key={c.slug} id={c.slug} aria-labelledby={`${c.slug}-title`} className="mt-12 scroll-mt-20">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id={`${c.slug}-title`} className="text-2xl font-semibold tracking-tight">{c.title}</h2>
                {c.tagline && <p className="mt-1 text-slate-600">{c.tagline}</p>}
              </div>
              <a
                href={`/?course=${c.slug}&lesson=${c.lessons[0].slug}`}
                aria-label={`Start ${c.title}`}
                className="inline-flex h-10 shrink-0 items-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
              >
                Start
              </a>
            </div>
            <ol className="mt-4 divide-y divide-slate-200 border-y border-slate-200">
              {c.lessons.map((l, i) => (
                <li key={l.slug}>
                  <Link href={`/learn/${l.slug}`} prefetch={false} className="group flex items-baseline gap-3 py-3.5">
                    <span className="w-4 shrink-0 text-sm tabular-nums text-slate-500">{i + 1}</span>
                    <span className="flex-1 font-medium text-slate-900 group-hover:text-blue-700">{l.title}</span>
                    {l.minutes ? <span className="shrink-0 text-sm text-slate-500">{l.minutes} min</span> : null}
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </main>
      <PublicFooter />
    </div>
  );
}
