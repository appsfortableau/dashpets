import { emit } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { SETTINGS_EVENT, loadSettings, saveSettings } from './settings';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const petSize = el<HTMLInputElement>('petSize');
const energy = el<HTMLInputElement>('energy');
const tooltips = el<HTMLInputElement>('tooltips');
const sound = el<HTMLInputElement>('sound');

const initial = loadSettings();
petSize.value = String(initial.petSize);
energy.value = String(initial.energy);
tooltips.checked = initial.tooltips;
sound.checked = initial.sound;

function show() {
  el('sizeValue').textContent = `${petSize.value}px`;
  el('energyValue').textContent = `${energy.value}x`;
}
show();

// Re-read before saving: the main window owns the roster and may have changed it.
document.addEventListener('input', () => {
  show();
  saveSettings({
    ...loadSettings(),
    petSize: Number(petSize.value),
    energy: Number(energy.value),
    tooltips: tooltips.checked,
    sound: sound.checked,
  });
  void emit(SETTINGS_EVENT);
});

// Closing only hides the window so it opens instantly next time.
const win = getCurrentWindow();
win.onCloseRequested(e => {
  e.preventDefault();
  void win.hide();
});
