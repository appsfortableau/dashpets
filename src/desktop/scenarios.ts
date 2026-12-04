import { families } from '@/petTypes';
import type { Theme } from '@/settings';

// A scenario swaps the whole cast and picks the scene whose behaviour applies (fish swim, crabs stay
// on the floor). The scenery itself is never drawn on the desktop.
export type Scenario = {
  id: string,
  label: string,
  theme: Theme,
  // Family or pet type keys. Gets the current cast so a scenario can keep part of it.
  pets: (current: string[]) => string[],
};

const times = (key: string, count: number) => Array<string>(count).fill(key);
const fixed = (theme: Theme, label: string, pets: string[]): Scenario => ({ id: theme, label, theme, pets: () => pets });

export const scenarios: Scenario[] = [
  { id: 'single', label: 'Single pet', theme: 'plain', pets: current => [current[0] ?? 'dog'] },
  { id: 'classic', label: 'Dogs, cats & Vizzy', theme: 'plain', pets: () => ['dog', 'dog', 'cat', 'cat', 'vizzy'] },
  { id: 'vizzy', label: 'Only Vizzy', theme: 'plain', pets: () => times('vizzy', 3) },
  fixed('aquarium', 'Aquarium', [...times('fish', 5), 'crab', 'snail', 'crayfish']),
  fixed('safari', 'Safari', ['lion', 'leopard', 'elephant', 'rhino', 'buffalo']),
  fixed('farm', 'Farm', ['cow', 'pig', 'sheep', 'horse', ...times('chicken', 2)]),
  fixed('winter', 'Winter', [...times('penguin', 2), 'seal', 'arctic_fox', 'polar_bear']),
  fixed('beach', 'Beach', ['crab', 'crab', 'turtle', ...times('seagull', 2), 'flamingo']),
  fixed('prehistoric', 'Prehistoric', ['vizzy', 'triceratops', 'stegosaurus', 'brontosaurus', 'pterodactyl']),
  fixed('halloween', 'Halloween', ['ghost', 'ghost', 'bat', 'bat', 'pumpkin', 'pumpkin', 'dog_black']),
  fixed('christmas', 'Christmas', ['reindeer', 'reindeer', 'snowman', 'snowman', 'penguin']),
  fixed('easter', 'Easter', ['bunny', 'bunny', 'chick', 'chick', 'chick', 'sheep']),
];

// A family key becomes a random colour variant; anything else is already a pet type key.
export function resolveTypeKey(key: string): string {
  const variants = families[key]?.variants;
  return variants ? variants[Math.floor(Math.random() * variants.length)] : key;
}
