import type { Theme } from '@/settings';

// The main window owns the settings and saves them in its localStorage. Other windows never read
// the storage: the settings window sends single-field patches, and everyone listens to the
// broadcast of the full state.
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
  decor: boolean,
  sleepWhenIdle: boolean,
}

export const SETTINGS_EVENT = 'settings-changed'; // main -> everyone, payload: DesktopSettings
export const SETTINGS_PATCH_EVENT = 'settings-patch'; // a window -> main, payload: Partial<DesktopSettings>
export const SETTINGS_REQUEST_EVENT = 'settings-request'; // a window -> main: send me the current state

const KEY = 'dashpets.desktop';
const DEFAULTS: DesktopSettings = { petSize: 75, energy: 1, tooltips: true, sound: false, monster: false, music: false, track: 'adventure', musicVolume: 0.5, roster: ['dog'], scene: 'plain', decor: true, sleepWhenIdle: true };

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
