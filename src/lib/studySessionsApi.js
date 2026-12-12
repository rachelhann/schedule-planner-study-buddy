import { supabase } from './supabaseClient'
import { getStageIndex, GROWTH_STAGES } from './growthStages'
import { createNotification } from './notificationsApi'

export async function fetchCompletedSessionCount(userId) {
  const { count, error } = await supabase
    .from('study_sessions')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('completed', true)

  if (error) throw error
  return count ?? 0
}

export async function fetchCompletedSessions(userId) {
  const { data, error } = await supabase
    .from('study_sessions')
    .select('id, started_at, ended_at')
    .eq('user_id', userId)
    .eq('completed', true)
    .order('started_at', { ascending: true })

  if (error) throw error
  return data
}

export async function logCompletedSession(userId, startedAt, endedAt, taskId = null) {
  const { data, error } = await supabase
    .from('study_sessions')
    .insert({ user_id: userId, started_at: startedAt, ended_at: endedAt, completed: true, task_id: taskId })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function finishFocusSession(userId, end, minutes, taskId) {
  const endedAt = new Date(end).toISOString()
  const startedAt = new Date(end - minutes * 60000).toISOString()
  await logCompletedSession(userId, startedAt, endedAt, taskId)
  const count = await fetchCompletedSessionCount(userId)
  const stage = getStageIndex(count)
  if (stage > getStageIndex(count - 1)) {
    await createNotification(userId, {
      title: `Your plant grew! Now ${GROWTH_STAGES[stage].label}`,
      message: `You've completed ${count} focus sessions.`,
      scheduled_for: endedAt,
    })
  }
  return count
}
