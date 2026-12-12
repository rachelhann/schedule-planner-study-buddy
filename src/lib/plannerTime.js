const formatters = new Map()

function getFormatter(timeZone) {
  if (!formatters.has(timeZone)) {
    formatters.set(timeZone, new Intl.DateTimeFormat('en-US', {
      timeZone,
      calendar: 'iso8601',
      numberingSystem: 'latn',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }))
  }

  return formatters.get(timeZone)
}

function wallTime(instant, timeZone) {
  const { year, month, day, hour, minute, second } = Object.fromEntries(
    getFormatter(timeZone).formatToParts(new Date(instant)).map(({ type, value }) => [type, value]),
  )
  return `${year.padStart(4, '0')}-${month}-${day}T${hour}:${minute}:${second}`
}

export function toPlannerDateTime(instant, timeZone) {
  return wallTime(instant, timeZone).slice(0, 16)
}

export function fromPlannerDateTime(value, timeZone, existingInstant) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    throw new RangeError('Enter a valid date and time.')
  }

  const wallTimestamp = Date.parse(`${value}:00Z`)
  if (!Number.isFinite(wallTimestamp) || new Date(wallTimestamp).toISOString().slice(0, 16) !== value) {
    throw new RangeError('Enter a valid date and time.')
  }

  if (existingInstant && toPlannerDateTime(existingInstant, timeZone) === value) {
    return existingInstant
  }

  // Sample both sides of a possible offset change, then round-trip each candidate.
  const day = 24 * 60 * 60 * 1000
  for (const sample of [wallTimestamp - day, wallTimestamp, wallTimestamp + day]) {
    const offset = Date.parse(`${wallTime(sample, timeZone)}Z`) - sample
    const candidate = new Date(wallTimestamp - offset)
    if (toPlannerDateTime(candidate, timeZone) === value) {
      return candidate.toISOString()
    }
  }

  throw new RangeError(`This time does not exist in ${timeZone}. Choose a different time.`)
}
