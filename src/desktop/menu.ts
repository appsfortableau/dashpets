import { CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu } from '@tauri-apps/api/menu';
import { SCENE_LABELS, families, petTypes } from '@/petTypes';
import { scenarios } from './scenarios';

export type MenuActions = {
  add: (family: string) => void,
  remove?: { label: string, run: () => void },
  scenario: (id: string) => void,
  following: boolean,
  toggleFollow: () => void,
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
    items: await Promise.all(scenarios.map(s => MenuItem.new({ text: s.label, action: () => a.scenario(s.id) }))),
  });

  return Menu.new({
    items: [
      add,
      ...(a.remove ? [await MenuItem.new({ text: `Remove ${a.remove.label}`, action: a.remove.run })] : []),
      scenarioMenu,
      await separator(),
      await CheckMenuItem.new({ text: 'Follow cursor', checked: a.following, action: a.toggleFollow }),
      await CheckMenuItem.new({ text: 'Paused', checked: a.paused, action: a.togglePause }),
      await separator(),
      await MenuItem.new({ text: 'Settings…', action: a.openSettings }),
      await MenuItem.new({ text: 'Quit DashPets', action: a.quit }),
    ],
  });
}
