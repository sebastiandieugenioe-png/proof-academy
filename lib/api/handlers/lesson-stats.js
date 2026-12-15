// Anonymous lesson counters — works with or without an account.
//
//   Public:
//     POST /api/lesson-stats   { event: 'start'|'complete', courseSlug, lessonSlug,
//                                firstThisWeek?, returning? }
//   Admin:
//     GET  /api/admin/lesson-stats?weeks=8
//
// Privacy: nothing that identifies a person or a browser is stored. No IP, no
// user agent, no user id, no cookie, no visitor id. Each event only increments
// a counter for (ISO week, lesson, with/without account).
//
// "People who finished ≥1 lesson this week" is counted by the browser itself:
// it remembers locally the last week it was counted (only a week key such as
// "2026-W51", never an id) and sends firstThisWeek=true once per week.
// That local note is only written when the visitor has given consent
// (osc_consent cookie, see components/AttributionTracker.js), so without
// consent we still count starts and completions, but not distinct people.
import { getDb } from '@/lib/mongo';
import { isSafeSlug } from '@/lib/validators';
import { rateLimit, ipFromRequest } from '@/lib/rate-limit';
import { getUserIdFromRequest } from '@/lib/user-session';
import { isoWeek } from '@/lib/iso-week';
import { json, err, tooMany } from '../utils';
import { requireAdmin } from '../admin-guard';
import { findLessonMerged } from '../data';

const EVENTS = new Set(['start', 'complete']);

export async function handle(ctx) {
  const { method, seg, request, body, url } = ctx;

  // -------- POST /api/lesson-stats (public) --------
  if (method === 'POST' && seg === 'lesson-stats') {
    // The IP is only used in memory by the rate limiter; it is never stored.
    const rl = rateLimit(`lesson-stats:${ipFromRequest(request)}`, { max: 30, windowMs: 60 * 1000 });
    if (!rl.allowed) return tooMany(rl.retryAfterMs);

    const event = body?.event;
    const courseSlug = body?.courseSlug;
    const lessonSlug = body?.lessonSlug;
    if (!EVENTS.has(event) || !isSafeSlug(courseSlug) || !isSafeSlug(lessonSlug)) {
      return err('Invalid event', 400);
    }
    // Only real lessons get a counter, so junk requests can't create rows.
    const found = await findLessonMerged(courseSlug, lessonSlug);
    if (!found) return err('Lesson not found', 404);

    let account = false;
    try { account = !!(await getUserIdFromRequest(request)); } catch { /* anonymous */ }

    const week = isoWeek();
    const now = new Date();
    const db = await getDb();
    await db.collection('lesson_counts').updateOne(
      { week, courseSlug, lessonSlug, account },
      {
        $inc: event === 'start' ? { started: 1 } : { completed: 1 },
        $setOnInsert: { createdAt: now },
        $set: { updatedAt: now },
      },
      { upsert: true }
    );

    if (event === 'complete' && body?.firstThisWeek === true) {
      await db.collection('weekly_learners').updateOne(
        { week },
        {
          $inc: { learners: 1, returning: body?.returning === true ? 1 : 0 },
          $setOnInsert: { createdAt: now },
          $set: { updatedAt: now },
        },
        { upsert: true }
      );
    }
    return json({ ok: true });
  }

  // -------- GET /api/admin/lesson-stats --------
  if (method === 'GET' && seg === 'admin/lesson-stats') {
    const g = requireAdmin(request); if (g.response) return g.response;
    const n = Math.min(Math.max(parseInt(url.searchParams.get('weeks') || '8', 10) || 8, 1), 52);
    return json({ weeks: await weeklyLessonStats(n) });
  }

  return null;
}

// Last `n` weeks, newest first. Exported so /admin/overview can reuse it.
export async function weeklyLessonStats(n = 8) {
  const db = await getDb();
  const weeks = [];
  const d = new Date();
  for (let i = 0; i < n; i += 1) weeks.push(isoWeek(new Date(d.getTime() - i * 7 * 86400000)));
  const [counts, learners] = await Promise.all([
    db.collection('lesson_counts').aggregate([
      { $match: { week: { $in: weeks } } },
      { $group: { _id: { w: '$week', a: '$account' }, started: { $sum: '$started' }, completed: { $sum: '$completed' } } },
    ]).toArray(),
    db.collection('weekly_learners').find({ week: { $in: weeks } }).toArray(),
  ]);
  return weeks.map((week) => {
    const row = { week, startedAnon: 0, completedAnon: 0, startedAccount: 0, completedAccount: 0, learners: 0, returning: 0 };
    for (const c of counts) {
      if (c._id.w !== week) continue;
      if (c._id.a) { row.startedAccount += c.started || 0; row.completedAccount += c.completed || 0; }
      else { row.startedAnon += c.started || 0; row.completedAnon += c.completed || 0; }
    }
    const l = learners.find((x) => x.week === week);
    if (l) { row.learners = l.learners || 0; row.returning = l.returning || 0; }
    return row;
  });
}
