function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function addDays(date, days) {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

// Computes current/longest streaks of distinct calendar days from a list of
// session dates. A streak is a run of consecutive days with at least one
// session; the current streak may start today or yesterday (so a streak
// isn't broken just because today hasn't happened yet).
export function computeStreaks(sessionDates) {
  const keys = new Set(sessionDates.map((date) => dateKey(date)))
  if (keys.size === 0) return { current: 0, longest: 0 }

  let cursor = startOfDay(new Date())
  if (!keys.has(dateKey(cursor))) {
    cursor = addDays(cursor, -1)
  }
  let current = 0
  while (keys.has(dateKey(cursor))) {
    current += 1
    cursor = addDays(cursor, -1)
  }

  const sortedKeys = [...keys].sort()
  let longest = 1
  let run = 1
  for (let i = 1; i < sortedKeys.length; i += 1) {
    const diffDays = Math.round((new Date(sortedKeys[i]) - new Date(sortedKeys[i - 1])) / 86400000)
    run = diffDays === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
  }

  return { current, longest }
}
