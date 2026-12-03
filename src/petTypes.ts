import { PetType, Personality } from './types/pet';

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
};

function variant(family: string, asset: string, label: string, sprites: PetType['sprites'], aspectRatio = { x: 1, y: 0.84 }): PetType {
  return { family, asset, label, canFly: false, aspectRatio, sprites, personality: personalities[family] };
}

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
};

export const families: Record<string, { label: string, variants: string[] }> = {
  dog: { label: 'Dog (any colour)', variants: ['dog', 'dog_black', 'dog_beige'] },
  cat: { label: 'Cat (any colour)', variants: ['cat', 'cat_grey', 'cat_orange'] },
  vizzy: { label: 'Vizzy', variants: ['vizzy'] },
  guineapig: { label: 'Guinea pig', variants: ['guineapig'] },
  rat: { label: 'Rat', variants: ['rat'] },
  shark: { label: 'Shark', variants: ['shark'] },
};

// Families picked automatically when nothing is assigned (the land animals with full sprite sets).
const autoFamilies = ['dog', 'cat', 'vizzy'];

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
export function resolvePetType(name: string, speciesValue: string, assignment: string | undefined): string {
  if (assignment && petTypes[assignment]) return assignment;
  const picked = assignment?.startsWith(FAMILY_PREFIX) ? assignment.slice(FAMILY_PREFIX.length) : '';
  const family = families[picked] ? picked : pick(autoFamilies, speciesValue || name);
  return pick(families[family].variants, name);
}
