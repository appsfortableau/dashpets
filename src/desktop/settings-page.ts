import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { DesktopSettings, SETTINGS_EVENT, SETTINGS_PATCH_EVENT, SETTINGS_REQUEST_EVENT } from './settings';

// This window never owns the settings: it shows what the main window broadcasts and sends back
// only the field you just changed, so a stale form can't undo a change made from the menu.
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const ids = [
  'petSize', 'energy', 'musicVolume', 'tooltips', 'sound', 'monster', 'music', 'decor', 'sleepWhenIdle',
  'aiEnabled', 'aiProvider', 'aiApiKey', 'aiModel', 'aiBaseUrl', 'aiAbout', 'companionMode', 'companionSpeed', 'clippy', 'clippyReminders',
] as const;
type Field = typeof ids[number];
const fields = Object.fromEntries(ids.map(id => [id, el<HTMLInputElement>(id)])) as Record<Field, HTMLInputElement>;

const read = (key: Field) => {
  const field = fields[key];
  if (field.type === 'checkbox') return field.checked;
  return field.type === 'range' || key === 'companionSpeed' ? Number(field.value) : field.value;
};

function labels() {
  el('sizeValue').textContent = `${fields.petSize.value}px`;
  el('energyValue').textContent = `${fields.energy.value}x`;
  el('musicVolumeValue').textContent = `${Math.round(Number(fields.musicVolume.value) * 100)}%`;
  const anthropic = fields.aiProvider.value === 'anthropic';
  fields.aiModel.placeholder = anthropic ? 'claude-sonnet-5-5' : 'gpt-4o-mini';
  fields.aiBaseUrl.placeholder = anthropic ? 'https://api.anthropic.com' : 'https://api.openai.com/v1';
}

function fill(settings: DesktopSettings) {
  for (const key of ids) {
    const field = fields[key];
    if (field.type === 'checkbox') field.checked = Boolean(settings[key]);
    else if (field.value !== String(settings[key])) field.value = String(settings[key]); // untouched while you type
  }
  labels();
}

document.addEventListener('input', e => {
  const key = (e.target as HTMLElement).id as Field;
  if (!(key in fields)) return;
  labels();
  void emit(SETTINGS_PATCH_EVENT, { [key]: read(key) });
});

const win = getCurrentWindow();
const request = () => void emit(SETTINGS_REQUEST_EVENT);
listen<DesktopSettings>(SETTINGS_EVENT, e => fill(e.payload)).then(request);
win.onFocusChanged(({ payload: focused }) => focused && request()); // always show the current state when opened

// Closing only hides the window so it opens instantly next time.
win.onCloseRequested(e => {
  e.preventDefault();
  void win.hide();
});
