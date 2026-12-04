// Saved in localStorage, which the main and settings windows share. The settings window edits
// everything except `roster`; the main window owns that.
export type DesktopSettings = {
  petSize: number,
  energy: number,
  tooltips: boolean,
  sound: boolean,
  roster: string[],
}

export const SETTINGS_EVENT = 'settings-changed';

const KEY = 'dashpets.desktop';
const DEFAULTS: DesktopSettings = { petSize: 75, energy: 1, tooltips: true, sound: false, roster: ['dog'] };

export function loadSettings(): DesktopSettings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings: DesktopSettings) {
  localStorage.setItem(KEY, JSON.stringify(settings));
}
