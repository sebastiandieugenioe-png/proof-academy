// ISO-8601 week key in UTC, e.g. "2026-W51". Weeks start on Monday.
// Shared by the browser (lesson-stats beacon) and the server so both agree.
export function isoWeek(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const day = d.getUTCDay() || 7 // Mon=1 … Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - day) // Thursday of this week decides the year
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

// Week key of the week before `date`.
export function previousIsoWeek(date = new Date()) {
  return isoWeek(new Date(date.getTime() - 7 * 86400000))
}
