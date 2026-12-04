import type { Theme } from '@/settings';

// Saved in localStorage, which the main and settings windows share. The settings window edits
// everything except `roster`; the main window owns that and `scene`.
export type DesktopSettings = {
  petSize: number,
  energy: number,
  tooltips: boolean,
  sound: boolean,
  monster: boolean,
  music: boolean,
  track: string,
  musicVolume: number,
  roster: string[],
  scene: Theme,
}

export const SETTINGS_EVENT = 'settings-changed';

const KEY = 'dashpets.desktop';
const DEFAULTS: DesktopSettings = { petSize: 75, energy: 1, tooltips: true, sound: false, monster: false, music: false, track: 'adventure', musicVolume: 0.5, roster: ['dog'], scene: 'plain' };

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
