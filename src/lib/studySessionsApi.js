import { supabase } from './supabaseClient'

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
