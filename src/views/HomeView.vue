<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useAuthStore } from '../stores/auth'
import { createCalendarFile } from '../lib/calendarExport'
import { fetchEvents, fetchEventsForExport, createEvent, updateEvent, deleteEvent as deleteEventRow } from '../lib/eventsApi'
import { fromPlannerDateTime, toPlannerDateTime } from '../lib/plannerTime'
import { fetchProfile } from '../lib/profilesApi'

const authStore = useAuthStore()

const timeZone = ref('')
const selectedDate = ref('')
const events = ref([])
const loading = ref(true)
const loadError = ref('')
const moveError = ref('')
const saveError = ref('')
const isSaving = ref(false)
const isExporting = ref(false)
const exportMessage = ref('')
const exportError = ref('')

const editingEvent = ref(null)
const originalEvent = ref(null)

const colorOptions = ['green', 'orange', 'pink', 'lavender', 'mint', 'yellow', 'sky']

const startHour = ref(0)
const endHour = ref(23)

const visibleHours = computed(() => {
  const hours = []
  for (let hour = startHour.value; hour <= endHour.value; hour++) {
    hours.push(hour)
  }
  return hours
})

function onStartHourChange() {
  if (startHour.value >= endHour.value) {
    endHour.value = Math.min(23, startHour.value + 1)
  }
}

function onEndHourChange() {
  if (endHour.value <= startHour.value) {
    startHour.value = Math.max(0, endHour.value - 1)
  }
}

function addDays(dateKey, count) {
  const date = new Date(`${dateKey}T00:00Z`)
  date.setUTCDate(date.getUTCDate() + count)
  return date.toISOString().slice(0, 10)
}

const days = computed(() => {
  if (!selectedDate.value) return []

  const weekday = new Date(`${selectedDate.value}T00:00Z`).getUTCDay()
  return Array.from({ length: 7 }, (_, index) => addDays(selectedDate.value, index - weekday))
})

const eventsByDate = computed(() => {
  const byDate = Object.fromEntries(days.value.map((day) => [day, []]))

  for (const event of events.value) {
    const startsAt = toPlannerDateTime(event.starts_at, timeZone.value)
    const endsAt = toPlannerDateTime(event.ends_at, timeZone.value)
    const startDay = startsAt.slice(0, 10)
    const endDay = endsAt.slice(0, 10)

    for (const day of days.value) {
      if (day < startDay || day > endDay) continue

      const start = day === startDay ? timeToHours(startsAt.slice(11)) : 0
      const end = day === endDay ? timeToHours(endsAt.slice(11)) : 24
      if (day !== startDay && end === 0) continue

      byDate[day].push({
        event,
        start,
        end,
        draggable: day === startDay &&
          (day === endDay || endsAt === `${addDays(day, 1)}T00:00`) && end > start,
      })
    }
  }

  return byDate
})

function formatDay(day, options) {
  return new Date(`${day}T00:00Z`).toLocaleDateString('en-US', { ...options, timeZone: 'UTC' })
}

function toDbPayload(draft, original) {
  const startsAt = fromPlannerDateTime(draft.startsAt, timeZone.value, original?.starts_at)
  const endsAt = fromPlannerDateTime(draft.endsAt, timeZone.value, original?.ends_at)

  if (Date.parse(endsAt) <= Date.parse(startsAt)) {
    throw new RangeError('End time must be after start time.')
  }

  return { title: draft.title, starts_at: startsAt, ends_at: endsAt, color: draft.color }
}

function replaceEvent(updated) {
  events.value = events.value.map((event) => event.id === updated.id ? updated : event)
}

async function saveEvent() {
  if (isSaving.value) return

  isSaving.value = true
  saveError.value = ''

  try {
    const payload = toDbPayload(editingEvent.value, originalEvent.value)

    if (originalEvent.value) {
      const updated = await updateEvent(originalEvent.value.id, payload)
      replaceEvent(updated)
    } else {
      const created = await createEvent(authStore.user.id, payload)
      events.value.push(created)
    }

    editingEvent.value = null
    originalEvent.value = null
  } catch (error) {
    saveError.value = error.message ?? 'Could not save this event.'
  } finally {
    isSaving.value = false
  }
}

function formatHourLabel(hour) {
  const period = hour < 12 ? 'AM' : 'PM'
  const displayHour = hour % 12 === 0 ? 12 : hour % 12
  return `${displayHour} ${period}`
}

function timeToHours(time) {
  const [hours, minutes] = time.split(':').map(Number)

  return hours + minutes / 60
}

function dateTimeAtHour(day, hour) {
  const totalMinutes = Math.round(hour * 60)
  if (totalMinutes === 24 * 60) return `${addDays(day, 1)}T00:00`

  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0')
  const minutes = String(totalMinutes % 60).padStart(2, '0')
  return `${day}T${hours}:${minutes}`
}

const dragState = shallowRef(null)
const justDragged = ref(false)

function startEventDrag(day, segment, pointerEvent) {
  justDragged.value = false
  if (!segment.draggable || isSaving.value) return

  moveError.value = ''
  dragState.value = { day, segment, startClientY: pointerEvent.clientY, shift: 0 }

  window.addEventListener('pointermove', onEventDragMove)
  window.addEventListener('pointerup', onEventDragEnd)
  window.addEventListener('pointercancel', stopEventDrag)
}

function onEventDragMove(pointerEvent) {
  const drag = dragState.value
  const { segment, startClientY } = drag
  const delta = Math.round(((pointerEvent.clientY - startClientY) / 50) * 4) / 4
  dragState.value = { ...drag, shift: Math.max(-segment.start, Math.min(24 - segment.end, delta)) }
}

function stopEventDrag() {
  window.removeEventListener('pointermove', onEventDragMove)
  window.removeEventListener('pointerup', onEventDragEnd)
  window.removeEventListener('pointercancel', stopEventDrag)
  dragState.value = null
}

async function onEventDragEnd() {
  const drag = dragState.value
  stopEventDrag()
  if (!drag?.shift) return

  justDragged.value = true
  isSaving.value = true
  const { event, start, end } = drag.segment

  try {
    const payload = toDbPayload({
      title: event.title,
      color: event.color,
      startsAt: dateTimeAtHour(drag.day, start + drag.shift),
      endsAt: dateTimeAtHour(drag.day, end + drag.shift),
    }, event)
    replaceEvent(await updateEvent(event.id, payload))
  } catch (error) {
    moveError.value = error.message ?? 'Could not reschedule this event.'
  } finally {
    isSaving.value = false
  }
}

function eventClicked(event) {
  if (justDragged.value) {
    justDragged.value = false
    return
  }
  if (isSaving.value) return

  originalEvent.value = event
  editingEvent.value = {
    title: event.title,
    startsAt: toPlannerDateTime(event.starts_at, timeZone.value),
    endsAt: toPlannerDateTime(event.ends_at, timeZone.value),
    color: event.color,
  }
}

function openNewEvent(day, hour) {
  originalEvent.value = null
  editingEvent.value = {
    title: '',
    startsAt: dateTimeAtHour(day, hour),
    endsAt: dateTimeAtHour(day, hour + 1),
    color: 'sky',
  }
}

function openNewEventDefault() {
  const today = toPlannerDateTime(Date.now(), timeZone.value)
  const dateKey = today.slice(0, 10)
  openNewEvent(days.value.includes(dateKey) ? dateKey : days.value[0], Number(today.slice(11, 13)))
}

function closePopup() {
  editingEvent.value = null
  originalEvent.value = null
  saveError.value = ''
}

async function deleteEvent() {
  if (!originalEvent.value || isSaving.value) return

  isSaving.value = true
  saveError.value = ''

  try {
    await deleteEventRow(originalEvent.value.id)
    events.value = events.value.filter((event) => event.id !== originalEvent.value.id)
    editingEvent.value = null
    originalEvent.value = null
  } catch (error) {
    saveError.value = error.message ?? 'Could not delete this event.'
  } finally {
    isSaving.value = false
  }
}

async function exportCalendar() {
  if (isExporting.value) return

  isExporting.value = true
  exportMessage.value = ''
  exportError.value = ''

  try {
    const rows = await fetchEventsForExport(authStore.user.id)
    if (!rows.length) {
      exportMessage.value = 'There are no calendar events to export yet.'
      return
    }

    const content = createCalendarFile(rows, timeZone.value)
    const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'study-buddy-calendar.ics'
    document.body.append(link)
    try {
      link.click()
    } finally {
      link.remove()
      // Give the browser time to start reading the file before revoking the URL.
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
    }
  } catch (error) {
    console.error('Failed to export calendar', error)
    exportError.value = 'Could not export the calendar. Please try again.'
  } finally {
    isExporting.value = false
  }
}

onBeforeUnmount(stopEventDrag)

onMounted(async () => {
  try {
    const [profile, rows] = await Promise.all([fetchProfile(authStore.user.id), fetchEvents()])
    selectedDate.value = toPlannerDateTime(Date.now(), profile.timezone).slice(0, 10)
    timeZone.value = profile.timezone
    events.value = rows
  } catch (error) {
    loadError.value = error.message ?? 'Could not load the calendar.'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section>
    <p class="home-welcome">Welcome back{{ authStore.user ? `, ${authStore.user.email}` : '' }}</p>

    <p v-if="loading">Loading calendar…</p>
    <p v-else-if="loadError" role="alert" class="popup-error">{{ loadError }}</p>

    <div v-else class="calendar-card">
      <div v-if="editingEvent" class="popup-background" @click="closePopup">

        <div class="popup" @click.stop>

          <h3 class="popup-title">{{ originalEvent ? 'Edit Event' : 'New Event' }}</h3>

          <div class="field">
            <label for="event-title">Title</label>
            <input id="event-title" v-model="editingEvent.title" placeholder="e.g. Study group, exam, appointment">
          </div>

          <div class="field">
            <label for="event-start">Start ({{ timeZone }})</label>
            <input id="event-start" v-model="editingEvent.startsAt" type="datetime-local">
          </div>

          <div class="field">
            <label for="event-end">End ({{ timeZone }})</label>
            <input id="event-end" v-model="editingEvent.endsAt" type="datetime-local">
          </div>

          <div class="field">
            <label>Color</label>
            <div class="color-picker">
              <button
                  v-for="colorOption in colorOptions"
                  :key="colorOption"
                  type="button"
                  class="color-swatch"
                  :class="[`event-${colorOption}`, { 'color-swatch--active': editingEvent.color === colorOption }]"
                  :aria-label="colorOption"
                  @click="editingEvent.color = colorOption"
              ></button>
            </div>
          </div>

          <p v-if="saveError" class="popup-error">{{ saveError }}</p>

          <div class="popup-actions">
            <button class="popup-save" :disabled="isSaving" @click="saveEvent">
              {{ isSaving ? 'Saving…' : 'Save' }}
            </button>

            <button v-if="originalEvent" class="popup-delete" type="button" :disabled="isSaving" @click="deleteEvent">
              Delete
            </button>
          </div>

        </div>

      </div>
      <div class="calendar-header">
        <div class="calendar-nav-group">
          <button class="calendar-nav" @click="selectedDate = addDays(selectedDate, -7)"> &lt; </button>
          <h2 class="calendar-title">
            {{ days[0].slice(0, 7) === days[6].slice(0, 7)
              ? formatDay(days[0], { month: 'long', year: 'numeric' })
              : formatDay(days[0], { month: 'long' }) + ' - ' +
              formatDay(days[6], { month: 'long', year: 'numeric' })
            }}
          </h2>
          <button class="calendar-nav" @click="selectedDate = addDays(selectedDate, 7)"> &gt; </button>
        </div>
        <div class="calendar-actions">
          <button type="button" class="calendar-export-btn" :disabled="isExporting" @click="exportCalendar">
            {{ isExporting ? 'Exporting…' : 'Export Calendar' }}
          </button>
          <button type="button" class="new-task-btn" @click="openNewEventDefault()">+ Add Event</button>
        </div>
      </div>

      <p v-if="exportError" role="alert" class="popup-error">{{ exportError }}</p>
      <p v-else-if="exportMessage" role="status" class="calendar-timezone">{{ exportMessage }}</p>

      <div class="hour-range-picker">
        <label>
          From
          <select v-model.number="startHour" @change="onStartHourChange">
            <option v-for="hour in 24" :key="hour - 1" :value="hour - 1">{{ formatHourLabel(hour - 1) }}</option>
          </select>
        </label>
        <label>
          To
          <select v-model.number="endHour" @change="onEndHourChange">
            <option v-for="hour in 24" :key="hour - 1" :value="hour - 1">{{ formatHourLabel(hour - 1) }}</option>
          </select>
        </label>
        <span class="calendar-timezone">{{ timeZone }}</span>
      </div>

      <p v-if="moveError" role="alert" class="popup-error">{{ moveError }}</p>
      <div class="calendar-body">

        <div class="time-bar" :style="{ gridTemplateRows: `repeat(${visibleHours.length}, 50px)` }">
          <div v-for="hour in visibleHours" :key="hour" class="time">
            {{ formatHourLabel(hour) }}
          </div>
        </div>

        <div class="week">

          <div v-for="day in days" :key="day" class="day">
            <div class="day-name">
              {{ formatDay(day, { weekday: 'short' }) }}<br>
              {{ formatDay(day, { day: 'numeric' }) }}
            </div>

            <div class="day-content" :style="{ gridTemplateRows: `repeat(${visibleHours.length}, 50px)` }">

              <div
                  v-for="hour in visibleHours"
                  :key="hour"
                  class="hour-slot"
                  @click="openNewEvent(day, hour)"
              ></div>

              <div
                  v-for="segment in eventsByDate[day]"
                  :key="segment.event.id"
                  class="event"
                  :class="[`event-${segment.event.color}`, {
                    'event--draggable': segment.draggable,
                    'event--dragging': dragState?.segment === segment,
                  }]"
                  :style="{
                    top: (segment.start - startHour + (dragState?.segment === segment ? dragState.shift : 0)) * 50 + 'px',
                    height: Math.max(12, (segment.end - segment.start) * 50) + 'px'
                  }"
                  @pointerdown="startEventDrag(day, segment, $event)"
                  @click="eventClicked(segment.event)"
              >
                {{ segment.event.title }}
              </div>

            </div>

          </div>
        </div>

      </div>

    </div>
  </section>
</template>

<style scoped>
.home-welcome {
  color: var(--shell-text-muted);
  margin-bottom: 1.5rem;
}

.calendar-card {
  background: var(--shell-card);
  border: 1px solid var(--shell-border);
  border-radius: 22px;
  padding: 28px;
}

.calendar-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}

.calendar-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.calendar-export-btn {
  border: 1px solid var(--shell-border);
  border-radius: 10px;
  padding: 11px 16px;
  background: var(--shell-card);
  color: var(--shell-text);
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}

.calendar-export-btn:hover:not(:disabled) {
  border-color: var(--shell-green);
  color: var(--shell-green);
}

.calendar-export-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}

.calendar-nav-group {
  display: flex;
  align-items: center;
  gap: 14px;
}

.new-task-btn {
  border: none;
  border-radius: 10px;
  padding: 12px 22px;
  background: var(--shell-orange);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: background 150ms ease;
}

.new-task-btn:hover {
  background: color-mix(in srgb, var(--shell-orange) 85%, black);
}

.calendar-nav {
  cursor: pointer;
  width: 36px;
  height: 36px;
  border: 1px solid var(--shell-border);
  border-radius: 8px;
  background: var(--shell-card);
  color: var(--shell-text-muted);
  font-size: 15px;
  line-height: 1;
  transition: color 150ms ease, border-color 150ms ease;
}

.calendar-nav:hover {
  color: var(--shell-green);
  border-color: var(--shell-green-soft);
}

.calendar-title {
  font-family: var(--shell-serif);
  font-weight: 700;
  color: var(--shell-text);
  font-size: 1.3rem;
  user-select: none;
  margin: 0;
}

.calendar-body {
  display: flex;
  align-items: stretch;
}

.week {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  align-items: start;
  gap: 8px;
}

.hour-range-picker {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}

.calendar-timezone {
  color: var(--shell-text-muted);
  font-size: 13px;
}

.hour-range-picker label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--shell-text-muted);
}

.hour-range-picker select {
  border: 1px solid var(--shell-border);
  border-radius: 8px;
  padding: 6px 8px;
  font: inherit;
  font-size: 13px;
  color: var(--shell-text);
  background: var(--shell-card);
  cursor: pointer;
}

.time-bar {
  margin-top: 110px;
  width: 55px;
  flex-shrink: 0;
  display: grid;
  user-select: none;
}

.time {
  font-size: 12px;
  color: var(--shell-text-muted);
}

.day {
  border: 1px solid var(--shell-border);
  border-radius: 12px;
  overflow: hidden;
  min-height: 0;
}

.day-name {
  font-weight: 600;
  color: var(--shell-text-muted);
  padding: 10px;
  text-align: center;
  background: var(--shell-bg);
  border-bottom: 1px solid var(--shell-border);
}

.day-content {
  position: relative;

  display: grid;
  overflow: hidden;
}

.event {
  position: absolute;
  left: 4px;
  right: 4px;
  box-sizing: border-box;
  padding: 5px 8px;
  border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--event-hue) 55%, transparent);
  background: color-mix(in srgb, var(--event-hue) 32%, transparent);
  color: var(--event-hue);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  user-select: none;
  transition: transform 150ms ease, box-shadow 150ms ease;
}

.event:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 10px color-mix(in srgb, var(--shell-text) 15%, transparent);
}

.event--draggable {
  cursor: grab;
  touch-action: none;
}

.event--dragging {
  cursor: grabbing;
  z-index: 1;
  transition: none;
  box-shadow: 0 6px 16px color-mix(in srgb, var(--shell-text) 25%, transparent);
}

.event-green {
  --event-hue: #22c55e;
}

.event-orange {
  --event-hue: #f97316;
}

.event-pink {
  --event-hue: #ec4899;
}

.event-lavender {
  --event-hue: #8b5cf6;
}

.event-mint {
  --event-hue: #14b8a6;
}

.event-yellow {
  --event-hue: #f59e0b;
}

.event-sky {
  --event-hue: #0ea5e9;
}

.hour-slot {
  border-top: 1px solid var(--shell-border);
  cursor: pointer;
  transition: background 100ms ease;
}

.hour-slot:hover {
  background: var(--shell-green-soft);
}

.popup-background {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;

  background: rgba(0, 0, 0, 0.5);

  display: flex;
  justify-content: center;
  align-items: center;

  z-index: 1000;
}

.popup {
  background: var(--shell-card);
  border: 1px solid var(--shell-border);
  padding: 28px;
  border-radius: 18px;

  width: 360px;
  display: flex;
  flex-direction: column;
  gap: 16px;

  box-shadow: 0 10px 30px color-mix(in srgb, var(--shell-text) 20%, transparent);
}

.popup-title {
  font-family: var(--shell-serif);
  font-weight: 700;
  font-size: 1.2rem;
  color: var(--shell-text);
  margin: 0;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field label {
  font-size: 12px;
  font-weight: 600;
  color: var(--shell-text-muted);
}

.popup input {
  border: 1px solid var(--shell-border);
  border-radius: 8px;
  padding: 8px 10px;
  font: inherit;
  color: var(--shell-text);
  background: var(--shell-bg);
}

.popup-error {
  color: #dc2626;
  font-size: 13px;
}

.color-picker {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.color-swatch {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: none;
  padding: 0;
  background: var(--event-hue);
  cursor: pointer;
  transition: transform 100ms ease, box-shadow 100ms ease;
}

.color-swatch:hover {
  transform: scale(1.1);
}

.color-swatch--active {
  box-shadow: 0 0 0 2px var(--shell-card), 0 0 0 4px var(--event-hue);
}

.popup-actions {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}

.popup-save {
  flex: 1;
  border: none;
  border-radius: 8px;
  padding: 10px;
  background: var(--shell-green);
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}

.popup-save:hover {
  background: color-mix(in srgb, var(--shell-green) 85%, black);
}

.popup-delete {
  flex: 1;
  border: none;
  border-radius: 8px;
  padding: 10px;
  background: #dc2626;
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}

.popup-delete:hover {
  background: color-mix(in srgb, #dc2626 85%, black);
}

.popup-save:disabled,
.popup-delete:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 640px) {
  .calendar-card {
    padding: 16px;
  }

  .calendar-header {
    flex-wrap: wrap;
    justify-content: center;
  }

  .calendar-actions {
    width: 100%;
  }

  .calendar-actions button {
    flex: 1;
  }

  .hour-range-picker {
    flex-wrap: wrap;
  }

  .calendar-body {
    overflow-x: auto;
  }

  .time-bar {
    position: sticky;
    left: 0;
    background: var(--shell-card);
    z-index: 1;
  }

  .week {
    min-width: 630px;
  }

  .popup {
    width: min(360px, calc(100vw - 48px));
  }
}
</style>
