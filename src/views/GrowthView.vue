<script setup>
import { computed, onMounted, ref } from 'vue'
import { useAuthStore } from '../stores/auth'
import { GROWTH_STAGES as STAGES, SESSIONS_PER_STAGE, getStageIndex } from '../lib/growthStages'
import { fetchCompletedSessions } from '../lib/studySessionsApi'
import { computeStreaks } from '../lib/streaks'
import PlantIllustration from '../components/PlantIllustration.vue'

const authStore = useAuthStore()
const totalSessions = ref(0)
const currentStreak = ref(0)
const longestStreak = ref(0)
const growthHistory = ref([{ label: 'Planted seedling', date: 'Today' }])

function formatMilestoneDate(date) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// Derives real growth-history milestones from completed session dates: a
// "Planted seedling" entry for the first-ever session, then one entry per
// stage reached, each dated by the session that crossed its threshold.
function computeGrowthHistory(sessions) {
  if (sessions.length === 0) return [{ label: 'Planted seedling', date: 'Today' }]

  const sorted = [...sessions].sort((a, b) => a.startedAt - b.startedAt)
  const history = [{ label: 'Planted seedling', date: formatMilestoneDate(sorted[0].startedAt) }]

  let lastStage = 0
  sorted.forEach((session, i) => {
    const stage = getStageIndex(i + 1)
    if (stage > lastStage) {
      history.push({ label: `${STAGES[stage].label} stage reached`, date: formatMilestoneDate(session.startedAt) })
      lastStage = stage
    }
  })

  return history.reverse()
}

const stageIndex = computed(() => getStageIndex(totalSessions.value))
const currentStage = computed(() => STAGES[stageIndex.value])
const isFullyGrown = computed(() => stageIndex.value === STAGES.length - 1)
const sessionsIntoStage = computed(() => totalSessions.value - stageIndex.value * SESSIONS_PER_STAGE)
const progressPercent = computed(() => (isFullyGrown.value ? 100 : Math.min(100, (sessionsIntoStage.value / SESSIONS_PER_STAGE) * 100)))
const sessionsToNext = computed(() => (isFullyGrown.value ? null : SESSIONS_PER_STAGE - sessionsIntoStage.value))
const nextStageLabel = computed(() => (isFullyGrown.value ? null : STAGES[stageIndex.value + 1].label))

onMounted(async () => {
  const userId = authStore.user?.id
  if (!userId) return
  try {
    const rows = await fetchCompletedSessions(userId)
    const sessions = rows.map((row) => ({ startedAt: new Date(row.started_at) }))
    totalSessions.value = sessions.length
    const { current, longest } = computeStreaks(sessions.map((s) => s.startedAt))
    currentStreak.value = current
    longestStreak.value = longest
    growthHistory.value = computeGrowthHistory(sessions)
  } catch (error) {
    console.error('Failed to load completed sessions', error)
  }
})
</script>

<template>
  <div class="growth-page">
    <div class="growth-page__main">
      <p class="growth-page__subtitle">Fed by every completed focus session, not the ones you skip.</p>

      <section class="growth-page__card">
        <span class="growth-page__badge">{{ currentStage.label }} stage</span>

        <div class="growth-page__plant">
          <transition name="grow" mode="out-in">
            <PlantIllustration :key="currentStage.key" :stage="currentStage.key" />
          </transition>
        </div>

        <div class="growth-page__progress-row">
          <span>{{ totalSessions }} sessions completed</span>
          <span v-if="!isFullyGrown">{{ sessionsToNext }} more to {{ nextStageLabel }}</span>
          <span v-else>Fully grown</span>
        </div>
        <div class="growth-page__progress-track">
          <div class="growth-page__progress-fill" :style="{ width: progressPercent + '%' }"></div>
        </div>

        <div class="growth-page__stepper">
          <template v-for="(stage, i) in STAGES" :key="stage.key">
            <div
              class="growth-page__step"
              :class="`growth-page__step--${i < stageIndex ? 'done' : i === stageIndex ? 'current' : 'upcoming'}`"
            >
              <span class="growth-page__step-dot">
                <svg v-if="i < stageIndex" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3.5 8.5 6.5 11.5 12.5 4.5" />
                </svg>
                <span v-else-if="i === stageIndex" class="growth-page__step-current"></span>
              </span>
              <span class="growth-page__step-label">{{ stage.label }}</span>
            </div>
            <div v-if="i < STAGES.length - 1" class="growth-page__step-line" :class="{ 'growth-page__step-line--done': i < stageIndex }"></div>
          </template>
        </div>
      </section>
    </div>

    <aside class="growth-page__side">
      <div class="growth-page__stat-card">
        <div>
          <p class="growth-page__stat-label">Current streak</p>
          <p class="growth-page__stat-value">{{ currentStreak }} days</p>
        </div>
        <span class="growth-page__stat-icon growth-page__stat-icon--flame">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
            <path d="M12 21c-3.5 0-6-2.5-6-6 0-3 2-5 3-8 .5 2 2 3 2 5 1-1 1.5-3 1-5 3 2 6 5 6 8 0 3.5-2.5 6-6 6Z" />
          </svg>
        </span>
      </div>

      <div class="growth-page__stat-card">
        <div>
          <p class="growth-page__stat-label">Longest streak</p>
          <p class="growth-page__stat-value">{{ longestStreak }} days</p>
        </div>
        <span class="growth-page__stat-icon growth-page__stat-icon--leaf">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">
            <path d="M12 21c-5-1-8-5-8-10 7 0 11-2 16-9 0 9-3 16-8 19Z" />
          </svg>
        </span>
      </div>

      <div class="growth-page__history-card">
        <p class="growth-page__history-title">Growth history</p>
        <ul class="growth-page__history-list">
          <li v-for="entry in growthHistory" :key="entry.label" class="growth-page__history-item">
            <span>{{ entry.label }}</span>
            <span class="growth-page__history-date">{{ entry.date }}</span>
          </li>
        </ul>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.growth-page {
  --growth-orange-soft: #f6e6da;

  display: flex;
  gap: 2rem;
  align-items: flex-start;
}

.growth-page__main {
  flex: 1;
  min-width: 0;
}

.growth-page__subtitle {
  margin: -1rem 0 1.5rem;
  color: var(--shell-text-muted);
}

.growth-page__card {
  background: var(--shell-card);
  border: 1px solid var(--shell-border);
  border-radius: 20px;
  padding: 2.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
}

.growth-page__badge {
  font-size: 0.8rem;
  font-weight: 600;
  padding: 0.3rem 0.9rem;
  border-radius: 999px;
  background: var(--shell-green-soft);
  color: var(--shell-green);
}

.growth-page__plant {
  width: 220px;
  height: 220px;
}

.grow-enter-active,
.grow-leave-active {
  transition: opacity 0.4s ease, transform 0.4s ease;
}
.grow-enter-from {
  opacity: 0;
  transform: scale(0.85);
}
.grow-leave-to {
  opacity: 0;
  transform: scale(1.1);
}

.growth-page__progress-row {
  width: 100%;
  display: flex;
  justify-content: space-between;
  font-size: 0.85rem;
  color: var(--shell-text-muted);
}

.growth-page__progress-track {
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: #efe8da;
  overflow: hidden;
}

.growth-page__progress-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--shell-green);
  transition: width 0.3s ease;
}

.growth-page__stepper {
  width: 100%;
  display: flex;
  align-items: flex-start;
}

.growth-page__step {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.4rem;
  width: 64px;
}

.growth-page__step-line {
  flex: 1;
  height: 1.5px;
  margin-top: 13px;
  background: var(--shell-border);
}
.growth-page__step-line--done {
  background: var(--shell-green);
}

.growth-page__step-dot {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1.5px solid var(--shell-border);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}
.growth-page__step-dot svg {
  width: 13px;
  height: 13px;
}

.growth-page__step--done .growth-page__step-dot {
  background: var(--shell-green);
  border-color: var(--shell-green);
}
.growth-page__step--current .growth-page__step-dot {
  border-color: var(--shell-orange);
}
.growth-page__step-current {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--shell-orange);
}

.growth-page__step-label {
  font-size: 0.78rem;
  color: var(--shell-text-muted);
  text-align: center;
}
.growth-page__step--current .growth-page__step-label {
  color: var(--shell-text);
  font-weight: 700;
}

.growth-page__side {
  width: 300px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.growth-page__stat-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--shell-card);
  border: 1px solid var(--shell-border);
  border-radius: 16px;
  padding: 1.25rem;
}

.growth-page__stat-label {
  margin: 0;
  font-size: 0.8rem;
  color: var(--shell-text-muted);
}

.growth-page__stat-value {
  margin: 0.25rem 0 0;
  font-family: var(--shell-serif);
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--shell-text);
}

.growth-page__stat-icon {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.growth-page__stat-icon svg {
  width: 18px;
  height: 18px;
}
.growth-page__stat-icon--flame {
  background: var(--growth-orange-soft);
  color: var(--shell-orange);
}
.growth-page__stat-icon--leaf {
  background: var(--shell-green-soft);
  color: var(--shell-green);
}

.growth-page__history-card {
  background: var(--shell-card);
  border: 1px solid var(--shell-border);
  border-radius: 16px;
  padding: 1.25rem;
}

.growth-page__history-title {
  margin: 0 0 0.9rem;
  font-size: 0.9rem;
  font-weight: 700;
}

.growth-page__history-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.growth-page__history-item {
  display: flex;
  justify-content: space-between;
  font-size: 0.88rem;
}

.growth-page__history-date {
  color: var(--shell-text-muted);
}

@media (max-width: 800px) {
  .growth-page {
    flex-direction: column;
  }
  .growth-page__side {
    width: auto;
  }
}
</style>
