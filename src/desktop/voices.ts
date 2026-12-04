import type { Sound } from '@/game/effects';

// Which sound a pet makes when it speaks. Anything not listed squeaks.
const VOICES: Record<string, Sound> = {
  dog: 'bark', cat: 'meow', fish: 'blub',
  ghost: 'boo', bat: 'screech', pumpkin: 'boo',
  lion: 'roar', leopard: 'roar', polar_bear: 'roar', rhino: 'roar', buffalo: 'roar', elephant: 'roar',
  chick: 'chirp', chicken: 'chirp', seagull: 'chirp', penguin: 'chirp', flamingo: 'chirp', pterodactyl: 'screech', vizzy: 'chirp',
};

export const voiceOf = (family: string): Sound => VOICES[family] ?? 'squeak';
