import { CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu } from '@tauri-apps/api/menu';
import { SCENE_LABELS, families, petTypes } from '@/petTypes';
import { scenarios } from './scenarios';
import { tracks } from './music';

export type CompanionMenu = {
  status: string,
  sleeping: boolean,
  sick: boolean,
  messes: number,
  feed: () => void,
  play: () => void,
  clean: () => void,
  medicine: () => void,
  toggleSleep: () => void,
}

// The little menu that opens when you click a pet that just offered help.
export async function buildOfferMenu(o: { app: string, chat: () => void, chatReady: boolean, mute: () => void }): Promise<Menu> {
  return Menu.new({
    items: [
      await MenuItem.new({ text: o.chatReady ? '💬 Yes, let\'s chat about it' : '💬 Yes (set up AI chat in Settings first)', action: o.chat }),
      await MenuItem.new({ text: 'Not now' }),
      await MenuItem.new({ text: `🔇 Stop tips for ${o.app}`, action: o.mute }),
    ],
  });
}

export type MenuActions = {
  clippy: boolean,
  toggleClippy: () => void,
  companion?: CompanionMenu,
  companionMode: boolean,
  toggleCompanionMode: () => void,
  chat?: { label: string, enabled: boolean, run: () => void },
  treat: () => void,
  ball: () => void,
  add: (family: string) => void,
  remove?: { label: string, run: () => void },
  scenario: (id: string) => void,
  playing: boolean,
  play?: { label: string, run: () => void },
  stopPlay?: () => void,
  following: boolean,
  toggleFollow: () => void,
  music: boolean,
  track: string,
  setTrack: (id: string) => void,
  toggleMusic: () => void,
  decor: boolean,
  toggleDecor: () => void,
  monster: boolean,
  toggleMonster: () => void,
  paused: boolean,
  togglePause: () => void,
  openSettings: () => void,
  quit: () => void,
}

// "Dog (any colour)", but a single-variant animal shows its plain name instead of "(Safari only)".
const familyLabel = (key: string) => families[key].variants.length > 1 ? families[key].label : petTypes[families[key].variants[0]].label;

// Used for both the right-click menu on a pet and the tray menu.
export async function buildMenu(a: MenuActions): Promise<Menu> {
  const separator = () => PredefinedMenuItem.new({ item: 'Separator' });
  const addItem = (key: string) => MenuItem.new({ text: familyLabel(key), action: () => a.add(key) });
  const familyKeys = Object.keys(families);
  const themesOf = (key: string) => petTypes[families[key].variants[0]].themes;

  const everyday = familyKeys.filter(k => !themesOf(k));
  const scenes = await Promise.all(Object.entries(SCENE_LABELS).map(async ([theme, label]) =>
    Submenu.new({ text: label, items: await Promise.all(familyKeys.filter(k => themesOf(k)?.includes(theme as never)).map(addItem)) })));
  const add = await Submenu.new({ text: 'Add pet', items: [...await Promise.all(everyday.map(addItem)), await separator(), ...scenes] });

  const scenarioMenu = await Submenu.new({
    text: 'Scenarios',
    items: [
      ...await Promise.all(scenarios.map(s => MenuItem.new({ text: s.label, action: () => a.scenario(s.id) }))),
      await MenuItem.new({ text: '📅 Seasonal (by today\'s date)', action: () => a.scenario('seasonal') }),
      await separator(),
      await CheckMenuItem.new({ text: 'Background decorations', checked: a.decor, action: a.toggleDecor }),
    ],
  });

  const musicMenu = await Submenu.new({
    text: '8-bit music 🎵',
    items: [
      await CheckMenuItem.new({ text: 'Music on', checked: a.music, action: a.toggleMusic }),
      await separator(),
      ...await Promise.all(tracks.map(t => CheckMenuItem.new({ text: t.label, checked: t.id === a.track, action: () => a.setTrack(t.id) }))),
    ],
  });

  const c = a.companion;
  const care = c ? [
    await MenuItem.new({ text: c.status, enabled: false }),
    await MenuItem.new({ text: '🍖 Feed', action: c.feed }),
    await MenuItem.new({ text: '🎾 Play', action: c.play }),
    await MenuItem.new({ text: c.messes > 0 ? `🧼 Clean up (${c.messes})` : '🧼 Clean up', action: c.clean }),
    ...(c.sick ? [await MenuItem.new({ text: '💊 Medicine', action: c.medicine })] : []),
    await MenuItem.new({ text: c.sleeping ? '☀️ Wake up' : '💤 Sleep', action: c.toggleSleep }),
    await separator(),
  ] : [];

  return Menu.new({
    items: [
      ...care,
      add,
      ...(a.remove ? [await MenuItem.new({ text: `Remove ${a.remove.label}`, action: a.remove.run })] : []),
      ...(a.play ? [await MenuItem.new({ text: `🎮 Play as ${a.play.label}`, action: a.play.run })] : []),
      ...(a.stopPlay ? [await MenuItem.new({ text: '🎮 Stop playing (Esc)', action: a.stopPlay })] : []),
      ...(a.chat ? [await MenuItem.new({ text: a.chat.enabled ? `💬 Chat with ${a.chat.label}` : '💬 Chat (set up AI in Settings…)', action: a.chat.run })] : []),
      await MenuItem.new({ text: '🍖 Drop a treat', action: a.treat }),
      await MenuItem.new({ text: '🎾 Throw a ball', action: a.ball }),
      scenarioMenu,
      await separator(),
      await CheckMenuItem.new({ text: 'Follow cursor', checked: a.following, action: a.toggleFollow }),
      musicMenu,
      await CheckMenuItem.new({ text: 'Discode mode ⚡', checked: a.monster, action: a.toggleMonster }),
      await CheckMenuItem.new({ text: '💡 Helpful tips', checked: a.clippy, action: a.toggleClippy }),
      await CheckMenuItem.new({ text: '🐣 Companion mode', checked: a.companionMode, action: a.toggleCompanionMode }),
      await CheckMenuItem.new({ text: 'Paused', checked: a.paused, action: a.togglePause }),
      await separator(),
      await MenuItem.new({ text: 'Settings…', action: a.openSettings }),
      await MenuItem.new({ text: 'Quit DashPets', action: a.quit }),
    ],
  });
}
