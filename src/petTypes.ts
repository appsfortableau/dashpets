import { PetType, Personality } from './types/pet';
import type { Theme } from './settings';

const dogSprites = {
  walk: ['walk1.png', 'walk2.png'],
  run: ['run1.png', 'run2.png'],
  sit: ['sit1.png', 'sit2.png', 'sit2.png', 'sit2.png', 'sit2.png', 'sit2.png', 'sit1.png', 'sit1.png', 'sit2.png', 'sit2.png', 'sit2.png', 'sit2.png', 'sit2.png'],
  sleep: ['sleep1.png', 'sleep2.png', 'sleep2.png', 'sleep3.png', 'sleep2.png', 'sleep2.png'],
};

const catSprites = {
  walk: ['walk1.png', 'walk2.png'],
  run: ['walk1.png', 'walk2.png'],
  sit: ['talk1.png', 'talk2.png', 'talk2.png', 'talk2.png', 'talk2.png', 'talk2.png', 'talk1.png', 'talk1.png', 'talk2.png', 'talk2.png', 'talk2.png', 'talk2.png', 'talk2.png'],
  sleep: ['sit.png', 'sit.png', 'sit.png', 'sit.png', 'sit.png', 'sit.png', 'sit.png', 'sleep1.png', 'sleep2.png', 'sleep2.png', 'sleep2.png', 'sleep2.png', 'sleep2.png', 'sleep2.png', 'sleep2.png', 'sleep2.png', 'sleep1.png'],
};

// speed: walking speed multiplier. sleepiness/playfulness/sociability: 0..1 weights for the behaviour picker.
const personalities: Record<string, Personality> = {
  dog: { speed: 1, sleepiness: 0.3, playfulness: 1, sociability: 0.9 },
  cat: { speed: 1.2, sleepiness: 0.8, playfulness: 0.45, sociability: 0.3 },
  vizzy: { speed: 0.9, sleepiness: 0.4, playfulness: 0.7, sociability: 1 },
  guineapig: { speed: 0.7, sleepiness: 0.6, playfulness: 0.3, sociability: 0.8 },
  rat: { speed: 1.4, sleepiness: 0.4, playfulness: 0.6, sociability: 0.5 },
  shark: { speed: 1.1, sleepiness: 0.1, playfulness: 0.5, sociability: 0.2 },
  fish: { speed: 1, sleepiness: 0.3, playfulness: 0.6, sociability: 1 },
  crab: { speed: 0.6, sleepiness: 0.5, playfulness: 0.4, sociability: 0.3 },
  snail: { speed: 0.25, sleepiness: 0.8, playfulness: 0.1, sociability: 0.2 },
  crayfish: { speed: 0.8, sleepiness: 0.4, playfulness: 0.5, sociability: 0.3 },
};

const defaultPersonality: Personality = { speed: 0.8, sleepiness: 0.5, playfulness: 0.5, sociability: 0.6 };

function variant(family: string, asset: string, label: string, sprites: PetType['sprites'], aspectRatio = { x: 1, y: 0.84 }): PetType {
  return { family, asset, label, canFly: false, aspectRatio, sprites, personality: personalities[family] ?? defaultPersonality };
}

// Scene animals live in their own scene(s) only. All their sprites share one pixel density,
// so the on-screen size follows the sprite size: elephants are big, chickens small.
const walkSprites = { walk: ['walk1.png', 'walk2.png'], run: ['walk1.png', 'walk2.png'], sit: ['walk1.png'], sleep: ['sleep1.png'] };
const fishSprites = { walk: ['swim1.png', 'swim2.png'], run: ['swim1.png', 'swim2.png'], sit: ['swim1.png', 'swim2.png'], sleep: ['sleep1.png'] };
function sceneAnimal(family: string, asset: string, label: string, themes: Theme[], width: number, height: number, extra: Partial<PetType> = {}): PetType {
  const sprites = asset.startsWith('fish_') ? fishSprites : walkSprites;
  return { ...variant(family, asset, label, sprites, { x: width / 130, y: height / 130 }), themes, ...extra };
}
const fish = (asset: string, label: string) => sceneAnimal('fish', asset, label, ['aquarium'], 130, 80, { canFly: true });
const floor = { floor: true };
const flies = { canFly: true };

export const petTypes: Record<string, PetType> = {
  dog: variant('dog', 'dog', 'Dog – brown', dogSprites),
  dog_black: variant('dog', 'dog_black', 'Dog – black', dogSprites),
  dog_beige: variant('dog', 'dog_beige', 'Dog – beige', dogSprites),
  cat: variant('cat', 'cat', 'Cat – white', catSprites),
  cat_grey: variant('cat', 'cat_grey', 'Cat – grey', catSprites),
  cat_orange: variant('cat', 'cat_orange', 'Cat – orange', catSprites),
  vizzy: variant('vizzy', 'vizzy', 'Vizzy', {
    walk: ['walk_1.png', 'walk_2.png', 'walk_3.png'],
    run: ['walk_1.png', 'walk_2.png', 'walk_3.png'],
    sit: ['standing.png', 'love_1.png', 'love_2.png', 'love_3.png', 'love_3.png', 'love_2.png', 'love_1.png', 'standing.png'],
    sleep: ['sleep_1.png', 'sleep_1.png', 'sleep_2.png', 'sleep_2.png', 'sleep_2.png', 'sleep_1.png'],
  }, { x: 0.86, y: 1 }),
  // ponytail: single-frame sprites, the procedural walk bob does the animating. Add frames to these folders and list them here.
  guineapig: variant('guineapig', 'guineapig', 'Guinea pig', {
    walk: ['walk1.png'], run: ['walk1.png'], sit: ['sit1.png'], sleep: ['sleep1.png'],
  }, { x: 0.7, y: 0.4 }),
  rat: variant('rat', 'rat', 'Rat', {
    walk: ['walk1.png'], run: ['walk1.png'], sit: ['sit1.png'], sleep: ['sleep1.png'],
  }, { x: 0.8, y: 0.55 }),
  shark: variant('shark', 'shark', 'Shark', {
    walk: ['walk1.png'], run: ['run1.png'], sit: ['walk1.png'], sleep: ['walk1.png'],
  }, { x: 1.6, y: 0.36 }),

  // Aquarium (sprites: promo/sprites/sea.py)
  fish_clown: fish('fish_clown', 'Clownfish'),
  fish_tang: fish('fish_tang', 'Blue tang'),
  fish_puffer: fish('fish_puffer', 'Pufferfish'),
  fish_gold: fish('fish_gold', 'Goldfish'),
  fish_angel: fish('fish_angel', 'Angelfish'),
  fish_neon: fish('fish_neon', 'Neon tetra'),
  crab: sceneAnimal('crab', 'crab', 'Crab', ['aquarium', 'beach'], 150, 90, floor),
  snail: sceneAnimal('snail', 'snail', 'Snail', ['aquarium'], 130, 80, floor),
  crayfish: sceneAnimal('crayfish', 'crayfish', 'Crayfish', ['aquarium'], 160, 80, floor),

  // Safari, Farm, Winter, Beach, Prehistoric (sprites: promo/sprites/animals.py)
  lion: sceneAnimal('lion', 'lion', 'Lion', ['safari'], 160, 100),
  leopard: sceneAnimal('leopard', 'leopard', 'Leopard', ['safari'], 160, 100),
  elephant: sceneAnimal('elephant', 'elephant', 'Elephant', ['safari'], 190, 130),
  rhino: sceneAnimal('rhino', 'rhino', 'Rhino', ['safari'], 170, 110),
  buffalo: sceneAnimal('buffalo', 'buffalo', 'Buffalo', ['safari'], 170, 110),
  cow: sceneAnimal('cow', 'cow', 'Cow', ['farm'], 170, 110),
  pig: sceneAnimal('pig', 'pig', 'Pig', ['farm'], 145, 85),
  sheep: sceneAnimal('sheep', 'sheep', 'Sheep', ['farm'], 145, 95),
  horse: sceneAnimal('horse', 'horse', 'Horse', ['farm'], 170, 130),
  chicken: sceneAnimal('chicken', 'chicken', 'Chicken', ['farm'], 90, 90),
  penguin: sceneAnimal('penguin', 'penguin', 'Penguin', ['winter'], 95, 110),
  seal: sceneAnimal('seal', 'seal', 'Seal', ['winter'], 160, 75),
  arctic_fox: sceneAnimal('arctic_fox', 'arctic_fox', 'Arctic fox', ['winter'], 160, 85),
  polar_bear: sceneAnimal('polar_bear', 'polar_bear', 'Polar bear', ['winter'], 165, 100),
  turtle: sceneAnimal('turtle', 'turtle', 'Turtle', ['beach'], 140, 70),
  seagull: sceneAnimal('seagull', 'seagull', 'Seagull', ['beach'], 125, 85, flies),
  flamingo: sceneAnimal('flamingo', 'flamingo', 'Flamingo', ['beach'], 95, 150),
  triceratops: sceneAnimal('triceratops', 'triceratops', 'Triceratops', ['prehistoric'], 180, 105),
  stegosaurus: sceneAnimal('stegosaurus', 'stegosaurus', 'Stegosaurus', ['prehistoric'], 160, 95),
  brontosaurus: sceneAnimal('brontosaurus', 'brontosaurus', 'Brontosaurus', ['prehistoric'], 180, 125),
  pterodactyl: sceneAnimal('pterodactyl', 'pterodactyl', 'Pterodactyl', ['prehistoric'], 150, 90, flies),
};

export const SCENE_LABELS: Partial<Record<Theme, string>> = { aquarium: 'Aquarium', safari: 'Safari', farm: 'Farm', winter: 'Winter', beach: 'Beach', prehistoric: 'Prehistoric' };

export const families: Record<string, { label: string, variants: string[] }> = {
  dog: { label: 'Dog (any colour)', variants: ['dog', 'dog_black', 'dog_beige'] },
  cat: { label: 'Cat (any colour)', variants: ['cat', 'cat_grey', 'cat_orange'] },
  vizzy: { label: 'Vizzy', variants: ['vizzy'] },
  guineapig: { label: 'Guinea pig', variants: ['guineapig'] },
  rat: { label: 'Rat', variants: ['rat'] },
  shark: { label: 'Shark', variants: ['shark'] },
  fish: { label: 'Fish', variants: ['fish_clown', 'fish_tang', 'fish_puffer', 'fish_gold', 'fish_angel', 'fish_neon'] },
};
// Every other scene animal is its own family, labelled with the scene(s) it lives in.
for (const [key, type] of Object.entries(petTypes)) {
  if (type.themes && !families[type.family]) families[type.family] = { label: type.label, variants: [key] };
}
for (const family of Object.values(families)) {
  const themes = petTypes[family.variants[0]].themes;
  if (themes) family.label += ` (${themes.map(t => SCENE_LABELS[t]).join(', ')} only)`;
}

// Families picked automatically when nothing is assigned. Scenes with their own animals use those
// (Vizzy wanders the prehistoric world too); every other scene gets the classic dogs, cats and Vizzy.
const autoFamilies = ['dog', 'cat', 'vizzy'];
const sceneFamilies: Partial<Record<Theme, string[]>> = {
  aquarium: ['fish', 'fish', 'fish', 'crab', 'snail', 'crayfish'],
  safari: ['lion', 'leopard', 'elephant', 'rhino', 'buffalo'],
  farm: ['cow', 'pig', 'sheep', 'horse', 'chicken'],
  winter: ['penguin', 'penguin', 'seal', 'arctic_fox', 'polar_bear'],
  beach: ['crab', 'crab', 'turtle', 'seagull', 'flamingo'],
  prehistoric: ['vizzy', 'triceratops', 'stegosaurus', 'brontosaurus', 'pterodactyl'],
};

// The animals a scene shows when nothing is assigned, one per family, for the settings preview.
export const sceneAnimals = (theme: Theme) => [...new Set(sceneFamilies[theme] ?? autoFamilies)];

const EGG_FRAMES = Array.from({ length: 12 }, (_, i) => `egg_${i}.png`);
export const Egg: PetType = {
  family: 'egg',
  asset: 'egg',
  label: 'Egg',
  canFly: false,
  aspectRatio: { x: 0.5, y: 0.5 },
  sprites: { walk: EGG_FRAMES, run: EGG_FRAMES, sleep: EGG_FRAMES, sit: EGG_FRAMES },
  personality: { speed: 0, sleepiness: 0, playfulness: 0, sociability: 0 },
};

// Family assignments are stored as 'any:dog' so they can't clash with the 'dog' variant key.
export const FAMILY_PREFIX = 'any:';

const pick = <T>(list: T[], seed: string): T => list[Math.abs(seed.hashCode()) % list.length];

/**
 * Which pet type a data point becomes.
 * - speciesValue: value of the field on the "Species" encoding ('' when unused)
 * - assignment: what the user picked for that value: 'any:<family>', a variant key, or undefined (auto)
 * Same species value → same family; the colour variant is picked per pet name.
 */
export function resolvePetType(name: string, speciesValue: string, assignment: string | undefined, theme?: Theme): string {
  // Scene animals only live in their own scene; elsewhere their assignment falls back to automatic.
  const allowed = (key: string) => !petTypes[key].themes || petTypes[key].themes!.includes(theme!);
  if (assignment && petTypes[assignment] && allowed(assignment)) return assignment;
  const picked = assignment?.startsWith(FAMILY_PREFIX) ? assignment.slice(FAMILY_PREFIX.length) : '';
  const family = families[picked] && allowed(families[picked].variants[0]) ? picked : pick((theme && sceneFamilies[theme]) || autoFamilies, speciesValue || name);
  return pick(families[family].variants, name);
}
