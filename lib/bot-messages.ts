import { getBotSetting } from './bot-settings'

// Look up an admin-overridden message by key. Returns the override if present,
// otherwise the provided fallback (which may be a string or a function of
// params). Keeps the default wording in code so the bot keeps working when no
// override is set.
export async function getBotMessage(key: string, fallback: string): Promise<string> {
  try {
    const raw = await getBotSetting('bot_messages')
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Record<string, string>
    const v = parsed?.[key]
    if (typeof v === 'string' && v.trim()) return v
  } catch {
    // fallthrough
  }
  return fallback
}

export async function getAllBotMessages(): Promise<Record<string, string>> {
  try {
    const raw = await getBotSetting('bot_messages')
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}
