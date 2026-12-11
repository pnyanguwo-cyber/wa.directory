import { getSupabase } from './supabase-server'

// bot_settings KV: the admin digest cursor, the dormant priority-supplier
// switch, and future small config values. Never throws — missing keys read
// as empty strings.

export async function getBotSetting(key: string): Promise<string> {
  try {
    const { data } = await getSupabase()
      .from('bot_settings')
      .select('value')
      .eq('key', key)
      .maybeSingle()
    return data && typeof data.value === 'string' ? data.value : ''
  } catch {
    return ''
  }
}

export async function setBotSetting(key: string, value: string): Promise<boolean> {
  try {
    await getSupabase()
      .from('bot_settings')
      .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
    return true
  } catch {
    return false
  }
}

export async function deleteBotSetting(key: string): Promise<boolean> {
  try {
    const { error } = await getSupabase().from('bot_settings').delete().eq('key', key)
    return !error
  } catch {
    return false
  }
}

/** Deletes every setting whose key starts with `prefix`; returns the keys removed. */
export async function deleteBotSettingsWithPrefix(prefix: string): Promise<string[]> {
  try {
    const { data, error } = await getSupabase()
      .from('bot_settings')
      .delete()
      .like('key', `${prefix}%`)
      .select('key')
    if (error) return []
    return ((data || []) as { key: string }[]).map(row => row.key)
  } catch {
    return []
  }
}

