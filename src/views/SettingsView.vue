<script setup>
import { computed, onMounted, ref } from 'vue'
import { useFocusTimer } from '../stores/focusTimer'
import { useAuthStore } from '../stores/auth'
import { fetchProfile, updateProfile } from '../lib/profilesApi'

const TIMEZONES =
  typeof Intl.supportedValuesOf === 'function'
    ? Intl.supportedValuesOf('timeZone')
    : ['America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York']

const timer = useFocusTimer()
const authStore = useAuthStore()

const loading = ref(true)
const loadError = ref('')
const saving = ref(false)
const saveError = ref('')
const saveMessage = ref('')

const email = ref('')
const displayName = ref('')
const timezone = ref('America/Los_Angeles')
const timeZoneOptions = computed(() => [...new Set(['UTC', ...TIMEZONES, timezone.value])])
const defaultFocusMinutes = ref(25)
const defaultBreakMinutes = ref(5)

async function handleSave() {
  saveError.value = ''
  saveMessage.value = ''

  if (!displayName.value.trim()) {
    saveError.value = 'Display name cannot be empty.'
    return
  }
  if (defaultFocusMinutes.value < 1 || defaultBreakMinutes.value < 1) {
    saveError.value = 'Focus and break minutes must be at least 1.'
    return
  }

  saving.value = true
  try {
    await updateProfile(authStore.user.id, {
      display_name: displayName.value.trim(),
      timezone: timezone.value,
      default_focus_minutes: defaultFocusMinutes.value,
      default_break_minutes: defaultBreakMinutes.value,
    })
    timer.applyDefaults(defaultFocusMinutes.value, defaultBreakMinutes.value)
    saveMessage.value = 'Settings saved.'
  } catch (error) {
    saveError.value = error.message ?? 'Could not save your settings.'
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  const userId = authStore.user?.id
  if (!userId) {
    loading.value = false
    return
  }
  try {
    const profile = await fetchProfile(userId)
    email.value = profile.email ?? authStore.user.email ?? ''
    displayName.value = profile.display_name ?? ''
    timezone.value = profile.timezone
    defaultFocusMinutes.value = profile.default_focus_minutes
    defaultBreakMinutes.value = profile.default_break_minutes
  } catch (error) {
    loadError.value = error.message ?? 'Could not load your settings.'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section class="settings-page">
    <p class="settings-page__subtitle">Your account and focus-session defaults.</p>

    <p v-if="loading" class="settings-page__status">Loading your settings...</p>
    <p v-else-if="loadError" class="settings-page__status settings-page__status--error">{{ loadError }}</p>

    <form v-else class="settings-page__card" @submit.prevent="handleSave">
      <div class="field">
        <label for="settings-email">Email</label>
        <input id="settings-email" type="email" :value="email" disabled />
      </div>

      <div class="field">
        <label for="settings-name">Display name</label>
        <input id="settings-name" v-model="displayName" type="text" placeholder="Your name" />
      </div>

      <div class="field">
        <label for="settings-timezone">Timezone</label>
        <select id="settings-timezone" v-model="timezone">
          <option v-for="tz in timeZoneOptions" :key="tz" :value="tz">{{ tz }}</option>
        </select>
      </div>

      <h2 class="settings-page__section-title">Focus session defaults</h2>

      <div class="field-row">
        <div class="field">
          <label for="settings-focus-minutes">Focus minutes</label>
          <input id="settings-focus-minutes" v-model.number="defaultFocusMinutes" type="number" min="1" max="120" />
        </div>
        <div class="field">
          <label for="settings-break-minutes">Break minutes</label>
          <input id="settings-break-minutes" v-model.number="defaultBreakMinutes" type="number" min="1" max="60" />
        </div>
      </div>

      <p v-if="saveError" class="settings-page__error">{{ saveError }}</p>
      <p v-if="saveMessage" class="settings-page__message">{{ saveMessage }}</p>

      <button class="settings-page__save-btn" type="submit" :disabled="saving">
        {{ saving ? 'Saving...' : 'Save settings' }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.settings-page__subtitle {
  margin: -1rem 0 1.5rem;
  color: var(--shell-text-muted);
}

.settings-page__status {
  color: var(--shell-text-muted);
  background: var(--shell-card);
  border: 1px solid var(--shell-border);
  border-radius: 16px;
  padding: 1.5rem;
  text-align: center;
}

.settings-page__status--error {
  color: #dc2626;
}

.settings-page__card {
  max-width: 480px;
  background: var(--shell-card);
  border: 1px solid var(--shell-border);
  border-radius: 20px;
  padding: 2rem;
}

.settings-page__section-title {
  font-family: var(--shell-serif);
  font-size: 1.05rem;
  font-weight: 700;
  margin: 1.75rem 0 1rem;
  color: var(--shell-text);
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-bottom: 1.1rem;
}

.field label {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--shell-text-muted);
}

.field input,
.field select {
  border: 1px solid var(--shell-border);
  border-radius: 8px;
  padding: 0.55rem 0.7rem;
  font-size: 0.95rem;
  background: #fff;
  color: var(--shell-text);
}

.field input:disabled {
  background: var(--shell-bg);
  color: var(--shell-text-muted);
  cursor: not-allowed;
}

.field-row {
  display: flex;
  gap: 1rem;
}

.field-row .field {
  flex: 1;
  min-width: 0;
}

.settings-page__error {
  color: #dc2626;
  font-size: 0.85rem;
  margin: 0 0 0.75rem;
}

.settings-page__message {
  color: var(--shell-green);
  font-size: 0.85rem;
  margin: 0 0 0.75rem;
}

.settings-page__save-btn {
  border: 0;
  border-radius: 10px;
  padding: 0.65rem 1.4rem;
  background: var(--shell-orange);
  color: #fff;
  font-weight: 700;
  cursor: pointer;
}

.settings-page__save-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}
</style>
