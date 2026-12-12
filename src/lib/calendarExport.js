import { toPlannerDateTime } from './plannerTime.js'

const encoder = new TextEncoder()
const CRLF = '\r\n'

function escapeText(value) {
  return value.replaceAll('\\', '\\\\').replaceAll(';', '\\;').replaceAll(',', '\\,').replace(/\r\n?|\n/g, '\\n')
}

function foldLine(line) {
  if (encoder.encode(line).length <= 75) return line

  let folded = ''
  let bytes = 0

  for (const character of line) {
    const size = encoder.encode(character).length
    if (bytes + size > 75) {
      folded += `${CRLF} `
      bytes = 1
    }
    folded += character
    bytes += size
  }

  return folded
}

function utcStamp(value) {
  return new Date(value).toISOString().slice(0, 19).replace(/[-:]/g, '') + 'Z'
}

function eventDates(event, timeZone) {
  if (!event.all_day) {
    return [`DTSTART:${utcStamp(event.starts_at)}`, `DTEND:${utcStamp(event.ends_at)}`]
  }

  const startDate = toPlannerDateTime(event.starts_at, timeZone).slice(0, 10)
  const [endDate, endTime] = toPlannerDateTime(event.ends_at, timeZone).split('T')
  const end = new Date(`${endDate < startDate ? startDate : endDate}T00:00Z`)
  if (endDate <= startDate || endTime !== '00:00') end.setUTCDate(end.getUTCDate() + 1)

  return [
    `DTSTART;VALUE=DATE:${startDate.replaceAll('-', '')}`,
    `DTEND;VALUE=DATE:${end.toISOString().slice(0, 10).replaceAll('-', '')}`,
  ]
}

export function createCalendarFile(events, timeZone) {
  const stamp = utcStamp(Date.now())
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Study Buddy//Schedule Planner//EN', 'CALSCALE:GREGORIAN']

  for (const event of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${event.id}`,
      `DTSTAMP:${stamp}`,
      ...eventDates(event, timeZone),
      `SUMMARY:${escapeText(event.title)}`,
    )
    if (event.notes) lines.push(`DESCRIPTION:${escapeText(event.notes)}`)
    if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`)
    if (event.event_type && event.event_type !== 'other') lines.push(`CATEGORIES:${escapeText(event.event_type)}`)
    lines.push('END:VEVENT')
  }

  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join(CRLF) + CRLF
}
