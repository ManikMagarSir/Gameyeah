import { ronin } from './ronin.js';
import { brute } from './brute.js';
import { shinobi } from './shinobi.js';
import { valkyrie } from './valkyrie.js';

export const characters = [ronin, brute, shinobi, valkyrie];

export function getCharacter(index) {
  return characters[index];
}
