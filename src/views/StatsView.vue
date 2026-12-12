<script setup>
import { computed, onMounted, ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { fetchCompletedSessions } from '../lib/studySessionsApi'
import PlantIllustration from '../components/PlantIllustration.vue'

const GROWTH_STAGES = [
  { key: 'seedling', label: 'Seedling' },
  { key: 'sprout', label: 'Sprout' },
  { key: 'budding', label: 'Budding' },
  { key: 'blooming', label: 'Blooming' },
  { key: 'full-bloom', label: 'Full Bloom' },
]
const SESSIONS_PER_STAGE = 15
const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const dayNames = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' }

const authStore = useAuthStore()
const loading = ref(true)
const loadError = ref('')
const sessions = ref([]) // { startedAt: Date, endedAt: Date, minutes: number, dateKey: string }

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

// Monday-based start of week for a given date.
function startOfWeek(date) {
  const d = startOfDay(date)
  const isoDay = (d.getDay() + 6) % 7 // 0 = Monday
  d.setDate(d.getDate() - isoDay)
  return d
}

function addDays(date, days) {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

function formatDuration(totalMinutes) {
  const minutes = Math.round(totalMinutes)
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  if (hours === 0) return `${mins}m`
  return `${hours}h ${mins}m`
}

onMounted(async () => {
  const userId = authStore.user?.id
  if (!userId) {
    loading.value = false
    return
  }
  try {
    const rows = await fetchCompletedSessions(userId)
    sessions.value = rows
      .filter((row) => row.ended_at)
      .map((row) => {
        const startedAt = new Date(row.started_at)
        const endedAt = new Date(row.ended_at)
        return {
          startedAt,
          endedAt,
          minutes: Math.max(0, (endedAt - startedAt) / 60000),
          dateKey: dateKey(startedAt),
        }
      })
  } catch (err) {
    loadError.value = err.message || 'Could not load your stats.'
  } finally {
    loading.value = false
  }
})

const hasAnyData = computed(() => sessions.value.length > 0)

const totalFocusMinutes = computed(() => sessions.value.reduce((sum, s) => sum + s.minutes, 0))
const totalSessionsCount = computed(() => sessions.value.length)

const now = new Date()
const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1)
const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)

function sessionsInRange(start, end) {
  return sessions.value.filter((s) => s.startedAt >= start && s.startedAt < end)
}

const currentMonthSessions = computed(() => sessionsInRange(currentMonthStart, addDays(currentMonthStart, 31)).filter((s) => s.startedAt < now))
const previousMonthSessions = computed(() => sessionsInRange(previousMonthStart, currentMonthStart))

function percentChange(current, previous) {
  if (previous === 0) return current > 0 ? null : 0
  return Math.round(((current - previous) / previous) * 100)
}

const focusTimeDetail = computed(() => {
  if (!hasAnyData.value) return 'No sessions yet'
  const curMinutes = currentMonthSessions.value.reduce((sum, s) => sum + s.minutes, 0)
  const prevMinutes = previousMonthSessions.value.reduce((sum, s) => sum + s.minutes, 0)
  const change = percentChange(curMinutes, prevMinutes)
  if (change === null) return 'New this month'
  const arrow = change >= 0 ? '↑' : '↓'
  return `${arrow} ${Math.abs(change)}% vs last month`
})

const sessionsCountDetail = computed(() => {
  if (!hasAnyData.value) return 'No sessions yet'
  const diff = currentMonthSessions.value.length - previousMonthSessions.value.length
  if (previousMonthSessions.value.length === 0 && currentMonthSessions.value.length > 0) return 'New this month'
  if (diff === 0) return 'Same as last month'
  const arrow = diff > 0 ? '↑' : '↓'
  return `${arrow} ${Math.abs(diff)} sessions vs last month`
})

// Streaks, based on distinct calendar days with at least one completed session.
const activeDayKeys = computed(() => new Set(sessions.value.map((s) => s.dateKey)))

const currentStreak = computed(() => {
  const keys = activeDayKeys.value
  if (keys.size === 0) return 0
  let cursor = startOfDay(new Date())
  if (!keys.has(dateKey(cursor))) {
    cursor = addDays(cursor, -1)
    if (!keys.has(dateKey(cursor))) return 0
  }
  let streak = 0
  while (keys.has(dateKey(cursor))) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
})

const longestStreak = computed(() => {
  const keys = [...activeDayKeys.value].sort()
  if (keys.length === 0) return 0
  let best = 1
  let run = 1
  for (let i = 1; i < keys.length; i += 1) {
    const prevDate = new Date(keys[i - 1])
    const curDate = new Date(keys[i])
    const diffDays = Math.round((curDate - prevDate) / 86400000)
    run = diffDays === 1 ? run + 1 : 1
    best = Math.max(best, run)
  }
  return best
})

// Sessions this week (Monday - Sunday).
const weekStart = startOfWeek(new Date())
const week = computed(() =>
  DAY_ORDER.map((label, i) => {
    const date = addDays(weekStart, i)
    const key = dateKey(date)
    const count = sessions.value.filter((s) => s.dateKey === key).length
    return { day: label, date, sessions: count }
  })
)
const hasWeekData = computed(() => week.value.some((d) => d.sessions > 0))
const maxWeekSessions = computed(() => Math.max(1, ...week.value.map((d) => d.sessions)))

const hoveredDay = ref(null)
const focusedDay = ref(null)
const activeDay = computed(() => hoveredDay.value ?? focusedDay.value)
function dismissSessionTooltip() {
  hoveredDay.value = null
  focusedDay.value = null
}

// Streak calendar: last 4 complete weeks (28 days), Monday-start rows.
const heatmapStart = addDays(startOfWeek(new Date()), -21)
const activity = computed(() =>
  Array.from({ length: 28 }, (_, i) => {
    const date = addDays(heatmapStart, i)
    const key = dateKey(date)
    const count = sessions.value.filter((s) => s.dateKey === key).length
    const level = count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count <= 4 ? 3 : 4
    return { date, count, level }
  })
)
const hasHeatmapData = computed(() => activity.value.some((cell) => cell.count > 0))

// Plant progress, mirrors the Growth page's stage thresholds.
const stageIndex = computed(() => Math.min(Math.floor(totalSessionsCount.value / SESSIONS_PER_STAGE), GROWTH_STAGES.length - 1))
const currentStage = computed(() => GROWTH_STAGES[stageIndex.value])
const sessionsIntoStage = computed(() => totalSessionsCount.value - stageIndex.value * SESSIONS_PER_STAGE)
const isFullyGrown = computed(() => stageIndex.value === GROWTH_STAGES.length - 1)
const sessionsToNextStage = computed(() => (isFullyGrown.value ? null : SESSIONS_PER_STAGE - sessionsIntoStage.value))
</script>

<template>
  <section class="stats-page" aria-labelledby="stats-title">
    <header class="page-heading">
      <div>
        <h1 id="stats-title">Your stats</h1>
        <p>Last 4 weeks of focus activity.</p>
      </div>
    </header>

    <p v-if="loading" class="status-message">Loading your stats...</p>
    <p v-else-if="loadError" class="status-message status-message--error">{{ loadError }}</p>

    <template v-else>
      <div class="summary-grid">
        <article class="panel summary-card">
          <h2>Total focus time</h2>
          <p class="stat-value">{{ formatDuration(totalFocusMinutes) }}</p>
          <p class="stat-detail">{{ focusTimeDetail }}</p>
        </article>
        <article class="panel summary-card">
          <h2>Sessions completed</h2>
          <p class="stat-value">{{ totalSessionsCount }}</p>
          <p class="stat-detail">{{ sessionsCountDetail }}</p>
        </article>
        <article class="panel summary-card">
          <h2>Current streak</h2>
          <p class="stat-value">{{ currentStreak }} {{ currentStreak === 1 ? 'day' : 'days' }}</p>
          <p class="stat-detail stat-detail--warm">{{ hasAnyData ? `Best: ${longestStreak} ${longestStreak === 1 ? 'day' : 'days'}` : 'No sessions yet' }}</p>
        </article>
      </div>

      <div class="activity-grid">
        <section class="panel sessions-panel" aria-labelledby="sessions-title">
          <div class="panel-heading">
            <h2 id="sessions-title">Sessions this week</h2>
            <span class="period-label">This week</span>
          </div>
          <p class="panel-description">Every session is a step forward.</p>

          <p v-if="!hasWeekData" class="empty-state">No sessions logged this week.</p>
          <div v-else class="bar-chart" role="group" aria-label="Sessions this week" @keydown.esc="dismissSessionTooltip">
            <div v-for="day in week" :key="day.day" class="bar-column">
              <div class="bar-track">
                <div
                  class="bar-shell"
                  :class="{ 'bar-shell--active': activeDay === day.day }"
                  :style="{ height: `${day.sessions === 0 ? 0 : (day.sessions / maxWeekSessions) * 85}%` }"
                  tabindex="0" role="img"
                  :aria-label="`${dayNames[day.day]}: ${day.sessions} ${day.sessions === 1 ? 'session' : 'sessions'}`"
                  :aria-describedby="activeDay === day.day ? 'session-tooltip' : undefined"
                  @pointerenter="hoveredDay = day.day"
                  @pointerleave="hoveredDay = null"
                  @focus="focusedDay = day.day"
                  @blur="focusedDay = null"
                >
                  <div class="bar" aria-hidden="true"><span class="bar-value">{{ day.sessions }}</span></div>
                  <div v-if="activeDay === day.day" id="session-tooltip" class="bar-tooltip" role="tooltip">
                    <strong>{{ dayNames[day.day] }}</strong>
                    <span>{{ day.sessions }} {{ day.sessions === 1 ? 'session' : 'sessions' }} completed</span>
                  </div>
                </div>
              </div>
              <span class="bar-label">{{ day.day }}</span>
            </div>
          </div>
        </section>

        <section class="panel streak-panel" aria-labelledby="streak-title">
          <h2 id="streak-title">Streak calendar</h2>
          <p class="panel-description">Darker means more sessions that day.</p>

          <p v-if="!hasHeatmapData" class="empty-state">No activity recorded in the last 4 weeks.</p>
          <template v-else>
            <div class="heatmap-days" aria-hidden="true">
              <span v-for="label in DAY_ORDER" :key="label">{{ label.charAt(0) }}</span>
            </div>
            <div class="heatmap" role="img" aria-label="Activity for the last four weeks. Each row runs Monday through Sunday; darker squares represent more sessions.">
              <span
                v-for="cell in activity"
                :key="cell.date.toISOString()"
                class="heatmap-cell"
                :class="`level-${cell.level}`"
                :title="`${cell.date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}: ${cell.count} ${cell.count === 1 ? 'session' : 'sessions'}`"
              ></span>
            </div>
            <div class="heatmap-legend" aria-hidden="true">
              <span>Less</span><span v-for="level in 5" :key="level" class="heatmap-cell" :class="`level-${level - 1}`"></span><span>More</span>
            </div>
          </template>
          <p class="streak-note">✧ Small steps. Steady progress.</p>
        </section>
      </div>

      <div class="details-grid">
        <section class="panel plant-panel" aria-labelledby="plant-title">
          <h2 id="plant-title">Plant progress</h2>
          <p v-if="!hasAnyData" class="empty-state">Complete a focus session to start growing your plant.</p>
          <template v-else>
            <div class="plant-content">
              <div class="plant-illustration">
                <PlantIllustration :stage="currentStage.key" />
              </div>
              <div class="plant-status">
                <span class="eyebrow">Current stage</span>
                <h3>{{ currentStage.label }}</h3>
                <p>Growing with every session.</p>
              </div>
            </div>
            <progress :value="sessionsIntoStage" :max="SESSIONS_PER_STAGE" :aria-label="`Plant growth: ${sessionsIntoStage} of ${SESSIONS_PER_STAGE} sessions to the next stage`"></progress>
            <p class="plant-encouragement">
              <template v-if="sessionsToNextStage !== null">
                <strong>Keep it up!</strong> {{ sessionsToNextStage }} more focus session{{ sessionsToNextStage === 1 ? '' : 's' }} until your next growth stage.
              </template>
              <template v-else><strong>Fully grown!</strong> Your plant has reached its final stage.</template>
            </p>
          </template>
        </section>
      </div>
    </template>
  </section>
</template>

<style scoped>
.stats-page {
  width: 100%;
  color: var(--shell-text);
  font-size: 16px;
  line-height: 1.5;
  letter-spacing: normal;
  color-scheme: light;
}
/* Keep layout portable when copied; theme variables come from the app shell or shared stylesheet. */
.stats-page, .stats-page *, .stats-page *::before, .stats-page *::after { box-sizing: border-box; }
.stats-page :where(h1, h2, h3) { color: var(--shell-text); }
.stats-page :where(h2) { font-family: inherit; font-size: 18px; font-weight: 600; line-height: 1.4; letter-spacing: normal; margin: 0; }
:where(.stats-page) p { margin: 0; }
.stats-page :focus-visible { outline: 2px solid var(--shell-green); outline-offset: 4px; }
.page-heading { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 36px; }
.page-heading h1 { font-family: var(--shell-serif); font-size: 2rem; font-weight: 700; line-height: 1.1; letter-spacing: normal; margin: 0 0 6px; }
.page-heading p { font-size: 18px; }
.status-message { color: var(--shell-text-muted); font-size: 16px; }
.status-message--error { color: var(--shell-orange); }
.panel {
  background: var(--shell-card);
  border: 1px solid var(--shell-border);
  border-radius: 22px;
  padding: 28px;
  min-width: 0;
  transition: transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
}
@media (hover: hover) {
  .panel:hover {
    transform: translateY(-3px);
    border-color: var(--shell-green-soft);
    box-shadow: 0 6px 18px color-mix(in srgb, var(--shell-text) 7%, transparent);
  }
}
.page-heading p, .panel-description { color: var(--shell-text-muted); }
.period-label { background: var(--shell-green-soft); color: var(--shell-green); border-radius: 24px; padding: 6px 12px; white-space: nowrap; font-size: 12px; }
.empty-state { color: var(--shell-text-muted); font-size: 14px; margin-top: 20px; padding: 24px 0; text-align: center; }
.summary-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; margin-bottom: 20px; }
.summary-card h2 { color: var(--shell-text-muted); font-size: 15px; font-weight: 400; }
.stat-value { font: 700 clamp(30px, 3vw, 40px)/1.3 var(--shell-serif); letter-spacing: -0.8px; margin: 10px 0; }
.stat-detail { font-size: 12px; font-weight: 600; color: var(--shell-green); }
.stat-detail--warm { color: var(--shell-orange); }
.activity-grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(270px, 1fr); gap: 20px; margin-bottom: 20px; }
.panel-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.panel-description { font-size: 14px; margin-top: 6px; }
.bar-chart { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); height: 260px; gap: 12px; margin-top: 20px; }
.bar-column { min-width: 0; display: flex; flex-direction: column; align-items: center; }
.bar-track { width: 100%; flex: 1; display: flex; align-items: end; justify-content: center; border-bottom: 1px solid var(--shell-border); }
.bar-shell { position: relative; width: min(100%, 34px); }
.bar { position: absolute; inset: 0; background: var(--shell-green); border-radius: 8px 8px 3px 3px; transition: transform 180ms ease, box-shadow 180ms ease; }
.bar-shell--active .bar { transform: translateY(-5px); box-shadow: 0 5px 10px color-mix(in srgb, var(--shell-text) 15%, transparent); }
.bar-shell--active .bar-value { visibility: hidden; }
.bar-shell--active { z-index: 1; }
.bar-tooltip { position: absolute; bottom: calc(100% + 16px); left: 50%; transform: translateX(-50%); width: max-content; padding: 12px 16px; background: var(--shell-card); border: 1px solid var(--shell-border); border-radius: 10px; box-shadow: 0 4px 14px color-mix(in srgb, var(--shell-text) 10%, transparent); pointer-events: none; font-size: 13px; }
.bar-tooltip strong { display: block; color: var(--shell-green); font-size: 16px; margin-bottom: 4px; }
.bar-tooltip span { color: var(--shell-text-muted); }
.bar-column:first-child .bar-tooltip { left: 0; transform: none; }
.bar-column:last-child .bar-tooltip { left: auto; right: 0; transform: none; }
@media (prefers-reduced-motion: reduce) {
  .panel { transition: none; }
  .panel:hover { transform: none; }
  .bar { transition: none; }
  .bar-shell--active .bar { transform: none; }
}
.bar-value { position: absolute; top: -25px; width: 100%; text-align: center; color: var(--shell-text-muted); font-size: 12px; }
.bar-label { color: var(--shell-text-muted); font-size: 11px; padding-top: 10px; }
.heatmap-days, .heatmap { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; }
.heatmap-days { margin: 24px 0 8px; color: var(--shell-text-muted); font-size: 10px; text-align: center; }
.heatmap-cell { display: block; aspect-ratio: 1; border-radius: 6px; }
.level-0 { background: var(--shell-bg); }
.level-1 { background: color-mix(in srgb, var(--shell-green) 20%, var(--shell-green-soft)); }
.level-2 { background: color-mix(in srgb, var(--shell-green) 40%, var(--shell-green-soft)); }
.level-3 { background: color-mix(in srgb, var(--shell-green) 65%, var(--shell-green-soft)); }
.level-4 { background: var(--shell-green); }
.heatmap-legend { display: flex; align-items: center; justify-content: flex-end; gap: 5px; margin-top: 14px; font-size: 10px; color: var(--shell-text-muted); }
.heatmap-legend .heatmap-cell { width: 11px; border-radius: 3px; }
.streak-note { border-top: 1px solid var(--shell-border); margin-top: 22px; padding-top: 16px; color: var(--shell-green); font-size: 12px; }
.details-grid { display: grid; grid-template-columns: 1fr; gap: 20px; }
progress { display: block; width: 100%; height: 7px; border: 0; border-radius: 8px; overflow: hidden; background: var(--shell-green-soft); accent-color: var(--shell-green); }
progress::-webkit-progress-bar { background: var(--shell-green-soft); border-radius: 8px; }
progress::-webkit-progress-value { background: var(--shell-green); border-radius: 8px; }
progress::-moz-progress-bar { background: var(--shell-green); border-radius: 8px; }
.plant-content { display: flex; align-items: center; gap: 20px; margin: 12px 0 16px; }
.plant-illustration { width: 86px; height: 120px; flex-shrink: 0; }
.eyebrow { color: var(--shell-text-muted); font-size: 11px; }
.plant-status h3 { color: var(--shell-green); font: 700 24px/1.3 var(--shell-serif); margin: 3px 0 6px; }
.plant-status p { font-size: 14px; color: var(--shell-text-muted); }
.plant-encouragement { background: var(--shell-green-soft); border-radius: 8px; margin-top: 14px; padding: 12px; font-size: 12px; color: var(--shell-green); }
.plant-encouragement strong { display: block; margin-bottom: 2px; color: var(--shell-green); }
@media (max-width: 1100px) {
  .page-heading { align-items: flex-start; flex-direction: column; }
  .summary-grid { gap: 12px; }
  .summary-card { padding: 18px 14px; }
  .activity-grid { grid-template-columns: 1fr; }
  .streak-panel .heatmap, .heatmap-days { max-width: 340px; margin-left: auto; margin-right: auto; }
}
@media (max-width: 480px) {
  .summary-grid { grid-template-columns: 1fr; }
  .panel { padding: 20px; }
  .summary-card { padding: 18px 20px; }
  .stat-value { font-size: 32px; margin: 5px 0; }
  .bar-chart { gap: 8px; height: 210px; }
}
</style>
