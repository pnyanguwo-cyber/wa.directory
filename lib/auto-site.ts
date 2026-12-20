import { getBotSetting, setBotSetting } from './bot-settings'

// One switch for automatic website creation when a new listing registers.
// Off = new listings get no auto website and no AI site copy is generated.
// An admin can still turn a website on for one listing later from the site
// editor. Missing key reads as off so tokens are not spent by default.
export const AUTO_SITE_KEY = 'auto_site_registration_enabled'

export async function autoSiteOnRegistrationEnabled(): Promise<boolean> {
  try {
    const raw = (await getBotSetting(AUTO_SITE_KEY)).trim().toLowerCase()
    return raw === 'on'
  } catch {
    return false
  }
}

export async function setAutoSiteOnRegistration(enabled: boolean): Promise<boolean> {
  return setBotSetting(AUTO_SITE_KEY, enabled ? 'on' : 'off')
}
