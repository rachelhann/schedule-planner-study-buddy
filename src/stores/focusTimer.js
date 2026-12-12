import { computed, onScopeDispose, ref } from 'vue'
import { defineStore } from 'pinia'

export const PRESETS = [
  { key: '25-5', label: '25 / 5', work: 25, break: 5 },
  { key: '50-10', label: '50 / 10', work: 50, break: 10 },
]

function initialState() {
  return {
    mode: 'work', deadline: null, pausedMs: null, completedSessions: 0,
    activePreset: PRESETS[0].key, workMinutes: 25, breakMinutes: 5, configured: false,
    selectedTaskId: null, selectedTaskTitle: '',
  }
}

export const useFocusTimer = defineStore('focusTimer', () => {
  const state = ref(initialState())
  const totalCompletedSessions = ref(0)
  const now = ref(Date.now())
  const running = computed(() => state.value.deadline !== null)
  const totalSeconds = computed(() => {
    const { mode, workMinutes, breakMinutes } = state.value
    return Math.max(1, mode === 'work' ? workMinutes : breakMinutes) * 60
  })
  const remainingSeconds = computed(() => running.value
    ? Math.max(0, Math.ceil((state.value.deadline - now.value) / 1000))
    : Math.ceil((state.value.pausedMs ?? totalSeconds.value * 1000) / 1000))
  const clock = computed(() =>
    Math.floor(remainingSeconds.value / 60) + ':' + String(remainingSeconds.value % 60).padStart(2, '0'))

  let key
  let interval
  let onComplete

  function save() {
    if (key) sessionStorage.setItem(key, JSON.stringify(state.value))
  }

  function tick() {
    now.value = Date.now()
    const timer = state.value
    if (!running.value || timer.deadline > now.value) return

    const end = timer.deadline
    const finishedWork = timer.mode === 'work'
    if (finishedWork) timer.completedSessions++
    timer.mode = finishedWork ? 'break' : 'work'
    timer.deadline = end + totalSeconds.value * 1000

    // After a long suspension, don't award unattended rounds.
    if (timer.deadline <= now.value) {
      timer.mode = 'work'
      timer.deadline = null
      clearInterval(interval)
    }
    save()
    if (finishedWork) onComplete(end, timer.workMinutes, timer.selectedTaskId)
  }

  function startClock() {
    tick()
    if (running.value) interval = setInterval(tick, 1000)
  }

  function initialize(userId, complete) {
    clearInterval(interval)
    if (key) sessionStorage.removeItem(key)
    key = userId ? 'focus-timer:v1:' + userId : null
    totalCompletedSessions.value = 0
    onComplete = complete
    state.value = initialState()
    if (!key) return
    const saved = sessionStorage.getItem(key)
    if (saved) {
      try {
        Object.assign(state.value, JSON.parse(saved))
      } catch {
        sessionStorage.removeItem(key)
      }
    }
    if (running.value) startClock()
  }

  function toggleRunning() {
    const timer = state.value
    if (running.value) {
      tick()
      if (!running.value) return
      clearInterval(interval)
      timer.pausedMs = timer.deadline - now.value
      timer.deadline = null
    } else {
      timer.deadline = Date.now() + (timer.pausedMs ?? totalSeconds.value * 1000)
      timer.pausedMs = null
      startClock()
    }
    save()
  }

  function restartInterval() {
    clearInterval(interval)
    state.value.deadline = null
    state.value.pausedMs = null
    save()
  }

  function configure(work, rest, preset = 'custom') {
    if (running.value) return
    Object.assign(state.value, {
      activePreset: preset, workMinutes: work, breakMinutes: rest, pausedMs: null, configured: true,
    })
    save()
  }

  function applyDefaults(work, rest) {
    if (running.value || state.value.pausedMs !== null) return
    const preset = PRESETS.find(p => p.work === work && p.break === rest)
    configure(work, rest, preset?.key)
  }

  function selectTask(id, title) {
    state.value.selectedTaskId = id
    state.value.selectedTaskTitle = title
    save()
  }

  onScopeDispose(() => clearInterval(interval))
  return { state, totalCompletedSessions, running, totalSeconds, remainingSeconds, clock, initialize,
    toggleRunning, restartInterval, configure, applyDefaults, selectTask }
})
