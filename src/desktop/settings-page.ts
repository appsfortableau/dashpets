import { emit } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { SETTINGS_EVENT, loadSettings, saveSettings } from './settings';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const petSize = el<HTMLInputElement>('petSize');
const energy = el<HTMLInputElement>('energy');
const tooltips = el<HTMLInputElement>('tooltips');
const sound = el<HTMLInputElement>('sound');
const monster = el<HTMLInputElement>('monster');
const music = el<HTMLInputElement>('music');
const musicVolume = el<HTMLInputElement>('musicVolume');

const initial = loadSettings();
petSize.value = String(initial.petSize);
energy.value = String(initial.energy);
tooltips.checked = initial.tooltips;
sound.checked = initial.sound;
monster.checked = initial.monster;
music.checked = initial.music;
musicVolume.value = String(initial.musicVolume);

function show() {
  el('sizeValue').textContent = `${petSize.value}px`;
  el('energyValue').textContent = `${energy.value}x`;
  el('musicVolumeValue').textContent = `${Math.round(Number(musicVolume.value) * 100)}%`;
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
    monster: monster.checked,
    music: music.checked,
    musicVolume: Number(musicVolume.value),
  });
  void emit(SETTINGS_EVENT);
});

// Closing only hides the window so it opens instantly next time.
const win = getCurrentWindow();
win.onCloseRequested(e => {
  e.preventDefault();
  void win.hide();
});
