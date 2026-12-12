<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '../stores/auth'
import { fromPlannerDateTime, toPlannerDateTime } from '../lib/plannerTime'
import { fetchProfile } from '../lib/profilesApi'
import { fetchTasks, createTask, updateTask, deleteTask } from '../lib/tasksApi'

const PRIORITIES = ['low', 'normal', 'high']

const authStore = useAuthStore()
const router = useRouter()

const tasks = ref([])
const timeZone = ref('')
let dueDateFormatter
const loading = ref(true)
const loadError = ref('')

const editingTask = ref(null)
const originalTask = ref(null)
const saveError = ref('')
const isSaving = ref(false)

const incompleteTasks = computed(() =>
  [...tasks.value].filter((t) => !t.completed).sort((a, b) => new Date(a.due_at) - new Date(b.due_at))
)
const completedTasks = computed(() =>
  [...tasks.value].filter((t) => t.completed).sort((a, b) => new Date(b.due_at) - new Date(a.due_at))
)

function isOverdue(task) {
  return !task.completed && new Date(task.due_at) < new Date()
}

function formatDueAt(iso) {
  return dueDateFormatter.format(new Date(iso))
}

function openNewTask() {
  saveError.value = ''
  originalTask.value = null
  const defaultDueAt = new Date(Date.now() + 60 * 60 * 1000)
  defaultDueAt.setUTCSeconds(0, 0)
  editingTask.value = {
    title: '',
    notes: '',
    category: '',
    due_at: toPlannerDateTime(defaultDueAt, timeZone.value),
    initialDueAt: defaultDueAt.toISOString(),
    priority: 'normal',
  }
}

function openEditTask(task) {
  saveError.value = ''
  originalTask.value = task
  editingTask.value = {
    title: task.title,
    notes: task.notes ?? '',
    category: task.category ?? '',
    due_at: toPlannerDateTime(task.due_at, timeZone.value),
    initialDueAt: task.due_at,
    priority: task.priority,
  }
}

function closePopup() {
  editingTask.value = null
  originalTask.value = null
}

async function saveTask() {
  if (isSaving.value) return
  if (!editingTask.value.title.trim()) {
    saveError.value = 'Give this task a title.'
    return
  }

  isSaving.value = true
  saveError.value = ''

  try {
    const payload = {
      title: editingTask.value.title.trim(),
      notes: editingTask.value.notes.trim() || null,
      category: editingTask.value.category.trim() || null,
      due_at: fromPlannerDateTime(editingTask.value.due_at, timeZone.value, editingTask.value.initialDueAt),
      priority: editingTask.value.priority,
    }

    if (originalTask.value) {
      const updated = await updateTask(originalTask.value.id, payload)
      Object.assign(originalTask.value, updated)
    } else {
      const created = await createTask(authStore.user.id, payload)
      tasks.value.push(created)
    }

    closePopup()
  } catch (error) {
    saveError.value = error.message ?? 'Could not save this task.'
  } finally {
    isSaving.value = false
  }
}

async function handleDelete() {
  if (!originalTask.value || isSaving.value) return
  isSaving.value = true
  try {
    await deleteTask(originalTask.value.id)
    tasks.value = tasks.value.filter((t) => t.id !== originalTask.value.id)
    closePopup()
  } catch (error) {
    saveError.value = error.message ?? 'Could not delete this task.'
  } finally {
    isSaving.value = false
  }
}

async function toggleCompleted(task) {
  try {
    const updated = await updateTask(task.id, { completed: !task.completed })
    Object.assign(task, updated)
  } catch (error) {
    loadError.value = error.message ?? 'Could not update this task.'
  }
}

function startFocusSession(task) {
  router.push({ name: 'focus', query: { task: task.id, title: task.title } })
}

onMounted(async () => {
  const userId = authStore.user?.id
  if (!userId) {
    loading.value = false
    return
  }
  try {
    const [profile, rows] = await Promise.all([fetchProfile(userId), fetchTasks(userId)])
    dueDateFormatter = new Intl.DateTimeFormat('en-US', {
      timeZone: profile.timezone, month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
    })
    timeZone.value = profile.timezone
    tasks.value = rows
  } catch (error) {
    loadError.value = error.message ?? 'Could not load your tasks.'
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <section class="tasks-page">
    <div class="tasks-page__heading">
      <p class="tasks-page__subtitle">Keep track of what's due, and jump straight into a focus session for it.</p>
      <button v-if="timeZone" type="button" class="tasks-page__add-btn" @click="openNewTask">+ Add Task</button>
    </div>

    <p v-if="loading" class="tasks-page__status">Loading your tasks...</p>
    <p v-else-if="loadError" class="tasks-page__status tasks-page__status--error">{{ loadError }}</p>

    <template v-else>
      <p v-if="tasks.length === 0" class="tasks-page__status">No tasks yet. Add one to get started.</p>

      <template v-else>
        <section v-if="incompleteTasks.length" class="tasks-page__group">
          <h2>To do</h2>
          <ul class="tasks-page__list">
            <li
              v-for="task in incompleteTasks"
              :key="task.id"
              class="task-card"
              :class="{ 'task-card--overdue': isOverdue(task) }"
            >
              <input
                type="checkbox"
                class="task-card__checkbox"
                :checked="task.completed"
                :aria-label="`Mark ${task.title} complete`"
                @change="toggleCompleted(task)"
              />
              <div class="task-card__body" @click="openEditTask(task)">
                <p class="task-card__title">{{ task.title }}</p>
                <div class="task-card__meta">
                  <span :class="`task-card__priority task-card__priority--${task.priority}`">{{ task.priority }}</span>
                  <span v-if="task.category" class="task-card__category">{{ task.category }}</span>
                  <span class="task-card__due" :class="{ 'task-card__due--overdue': isOverdue(task) }">
                    {{ isOverdue(task) ? 'Overdue · ' : '' }}{{ formatDueAt(task.due_at) }}
                  </span>
                </div>
              </div>
              <button type="button" class="task-card__focus-btn" @click="startFocusSession(task)">Focus</button>
            </li>
          </ul>
        </section>

        <section v-if="completedTasks.length" class="tasks-page__group">
          <h2>Completed</h2>
          <ul class="tasks-page__list">
            <li v-for="task in completedTasks" :key="task.id" class="task-card task-card--done">
              <input
                type="checkbox"
                class="task-card__checkbox"
                :checked="task.completed"
                :aria-label="`Mark ${task.title} incomplete`"
                @change="toggleCompleted(task)"
              />
              <div class="task-card__body" @click="openEditTask(task)">
                <p class="task-card__title">{{ task.title }}</p>
                <div class="task-card__meta">
                  <span v-if="task.category" class="task-card__category">{{ task.category }}</span>
                  <span class="task-card__due">{{ formatDueAt(task.due_at) }}</span>
                </div>
              </div>
            </li>
          </ul>
        </section>
      </template>
    </template>

    <div v-if="editingTask" class="popup-background" @click="closePopup">
      <div class="popup" @click.stop>
        <h3 class="popup-title">{{ originalTask ? 'Edit Task' : 'New Task' }}</h3>

        <div class="field">
          <label for="task-title">Title</label>
          <input id="task-title" v-model="editingTask.title" placeholder="e.g. Finish problem set 4" />
        </div>

        <div class="field">
          <label for="task-notes">Notes</label>
          <input id="task-notes" v-model="editingTask.notes" placeholder="Optional details" />
        </div>

        <div class="field-row">
          <div class="field">
            <label for="task-category">Category</label>
            <input id="task-category" v-model="editingTask.category" placeholder="e.g. Math" />
          </div>
          <div class="field">
            <label for="task-due">Due ({{ timeZone }})</label>
            <input id="task-due" v-model="editingTask.due_at" type="datetime-local" />
          </div>
        </div>

        <div class="field">
          <label>Priority</label>
          <div class="priority-picker">
            <button
              v-for="priority in PRIORITIES"
              :key="priority"
              type="button"
              class="priority-option"
              :class="[`priority-option--${priority}`, { 'priority-option--active': editingTask.priority === priority }]"
              @click="editingTask.priority = priority"
            >
              {{ priority }}
            </button>
          </div>
        </div>

        <p v-if="saveError" class="popup-error">{{ saveError }}</p>

        <div class="popup-actions">
          <button class="popup-save" :disabled="isSaving" @click="saveTask">
            {{ isSaving ? 'Saving…' : 'Save' }}
          </button>
          <button v-if="originalTask" class="popup-delete" type="button" :disabled="isSaving" @click="handleDelete">
            Delete
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.tasks-page__heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.tasks-page__subtitle {
  margin: 0;
  color: var(--shell-text-muted);
  max-width: 48ch;
}

.tasks-page__add-btn {
  flex-shrink: 0;
  border: 0;
  border-radius: 10px;
  padding: 0.6rem 1.1rem;
  background: var(--shell-orange);
  color: #fff;
  font-weight: 700;
  cursor: pointer;
}

.tasks-page__status {
  color: var(--shell-text-muted);
  background: var(--shell-card);
  border: 1px solid var(--shell-border);
  border-radius: 16px;
  padding: 1.5rem;
  text-align: center;
}

.tasks-page__status--error {
  color: #dc2626;
}

.tasks-page__group + .tasks-page__group {
  margin-top: 1.75rem;
}

.tasks-page__group h2 {
  font-family: var(--shell-serif);
  font-size: 1.1rem;
  font-weight: 700;
  margin: 0 0 0.75rem;
  color: var(--shell-text);
}

.tasks-page__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.task-card {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  background: var(--shell-card);
  border: 1px solid var(--shell-border);
  border-left: 4px solid transparent;
  border-radius: 14px;
  padding: 0.9rem 1.1rem;
}

.task-card--overdue {
  border-left-color: #dc2626;
}

.task-card--done {
  opacity: 0.65;
}

.task-card__checkbox {
  width: 20px;
  height: 20px;
  accent-color: var(--shell-green);
  flex-shrink: 0;
  cursor: pointer;
}

.task-card__body {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}

.task-card__title {
  margin: 0 0 0.3rem;
  font-weight: 600;
  color: var(--shell-text);
}

.task-card--done .task-card__title {
  text-decoration: line-through;
}

.task-card__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.78rem;
  color: var(--shell-text-muted);
}

.task-card__priority {
  text-transform: capitalize;
  font-weight: 700;
  border-radius: 999px;
  padding: 0.1rem 0.6rem;
}

.task-card__priority--low {
  background: var(--shell-green-soft);
  color: var(--shell-green);
}

.task-card__priority--normal {
  background: var(--shell-border);
  color: var(--shell-text-muted);
}

.task-card__priority--high {
  background: #fde2de;
  color: #b43f32;
}

.task-card__due--overdue {
  color: #dc2626;
  font-weight: 700;
}

.task-card__focus-btn {
  flex-shrink: 0;
  border: 1px solid var(--shell-green-soft);
  border-radius: 8px;
  padding: 0.4rem 0.8rem;
  background: var(--shell-green-soft);
  color: var(--shell-green);
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.popup-background {
  position: fixed;
  inset: 0;
  background: rgba(34, 33, 31, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 20;
  padding: 1rem;
}

.popup {
  width: min(100%, 420px);
  background: var(--shell-card);
  border-radius: 18px;
  padding: 1.75rem;
}

.popup-title {
  margin: 0 0 1rem;
  font-family: var(--shell-serif);
  font-size: 1.3rem;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  margin-bottom: 1rem;
}

.field label {
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--shell-text-muted);
}

.field input {
  border: 1px solid var(--shell-border);
  border-radius: 8px;
  padding: 0.5rem 0.7rem;
  font-size: 0.95rem;
}

.field-row {
  display: flex;
  gap: 1rem;
}

.field-row .field {
  flex: 1;
  min-width: 0;
}

.priority-picker {
  display: flex;
  gap: 0.5rem;
}

.priority-option {
  flex: 1;
  text-transform: capitalize;
  border: 1px solid var(--shell-border);
  border-radius: 8px;
  padding: 0.4rem 0;
  background: #fff;
  color: var(--shell-text-muted);
  font-size: 0.85rem;
  cursor: pointer;
}

.priority-option--active {
  border-color: var(--shell-green);
  background: var(--shell-green-soft);
  color: var(--shell-green);
  font-weight: 700;
}

.popup-error {
  color: #dc2626;
  font-size: 0.85rem;
  margin: 0 0 0.75rem;
}

.popup-actions {
  display: flex;
  gap: 0.75rem;
}

.popup-save {
  flex: 1;
  border: 0;
  border-radius: 10px;
  padding: 0.65rem;
  background: var(--shell-orange);
  color: #fff;
  font-weight: 700;
  cursor: pointer;
}

.popup-delete {
  border: 1px solid var(--shell-border);
  border-radius: 10px;
  padding: 0.65rem 1rem;
  background: #fff;
  color: #dc2626;
  font-weight: 700;
  cursor: pointer;
}
</style>
