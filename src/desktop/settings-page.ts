import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { DesktopSettings, SETTINGS_EVENT, SETTINGS_PATCH_EVENT, SETTINGS_REQUEST_EVENT } from './settings';

// This window never owns the settings: it shows what the main window broadcasts and sends back
// only the field you just changed, so a stale form can't undo a change made from the menu.
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const fields = {
  petSize: el<HTMLInputElement>('petSize'),
  energy: el<HTMLInputElement>('energy'),
  musicVolume: el<HTMLInputElement>('musicVolume'),
  tooltips: el<HTMLInputElement>('tooltips'),
  sound: el<HTMLInputElement>('sound'),
  monster: el<HTMLInputElement>('monster'),
  music: el<HTMLInputElement>('music'),
  decor: el<HTMLInputElement>('decor'),
  sleepWhenIdle: el<HTMLInputElement>('sleepWhenIdle'),
};
type Field = keyof typeof fields;
const isNumber = (key: Field) => fields[key].type === 'range';

function labels() {
  el('sizeValue').textContent = `${fields.petSize.value}px`;
  el('energyValue').textContent = `${fields.energy.value}x`;
  el('musicVolumeValue').textContent = `${Math.round(Number(fields.musicVolume.value) * 100)}%`;
}

function fill(settings: DesktopSettings) {
  for (const key of Object.keys(fields) as Field[]) {
    if (isNumber(key)) fields[key].value = String(settings[key]);
    else fields[key].checked = settings[key] as boolean;
  }
  labels();
}

document.addEventListener('input', e => {
  const key = (e.target as HTMLElement).id as Field;
  if (!(key in fields)) return;
  labels();
  void emit(SETTINGS_PATCH_EVENT, { [key]: isNumber(key) ? Number(fields[key].value) : fields[key].checked });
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
