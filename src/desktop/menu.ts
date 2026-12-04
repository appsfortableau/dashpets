import { CheckMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu } from '@tauri-apps/api/menu';
import { families } from '@/petTypes';

export type MenuActions = {
  add: (family: string) => void,
  remove?: { label: string, run: () => void },
  following: boolean,
  toggleFollow: () => void,
  paused: boolean,
  togglePause: () => void,
  openSettings: () => void,
  quit: () => void,
}

// Used for both the right-click menu on a pet and the tray menu.
export async function buildMenu(a: MenuActions): Promise<Menu> {
  const separator = () => PredefinedMenuItem.new({ item: 'Separator' });
  const add = await Submenu.new({
    text: 'Add pet',
    items: await Promise.all(Object.entries(families).map(([key, f]) => MenuItem.new({ text: f.label, action: () => a.add(key) }))),
  });
  return Menu.new({
    items: [
      add,
      ...(a.remove ? [await MenuItem.new({ text: `Remove ${a.remove.label}`, action: a.remove.run })] : []),
      await separator(),
      await CheckMenuItem.new({ text: 'Follow cursor', checked: a.following, action: a.toggleFollow }),
      await CheckMenuItem.new({ text: 'Paused', checked: a.paused, action: a.togglePause }),
      await separator(),
      await MenuItem.new({ text: 'Settings…', action: a.openSettings }),
      await MenuItem.new({ text: 'Quit DashPets', action: a.quit }),
    ],
  });
}
