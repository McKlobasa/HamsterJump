// Names and last words. Add your own lines freely.
import { HEAVEN, SNACK, SOFA, cageTop } from './rules.js';

const NAMES = ['Kevin', 'Nibbles', 'Gerald', 'Peanut', 'Sir Fluffington', 'Brenda', 'Waffles', 'Steve', 'Princess', 'Biscuit', 'Doug', 'Mochi', 'Linda', 'Pickles', 'Tofu'];
const LINES = {
  cage: ['Died in captivity.', 'Escaped nothing.', 'Gravity 1, hamster 0.', 'The sawdust did not help.', 'Survived by a half-eaten carrot.', 'Not even out of the cage.'],
  sky: ['Tasted freedom. Then floor.', 'Could not, in fact, fly.', 'Now available as a rug.', 'That is going to stain.', 'The kid will get a new one.', 'Let go. Should have held on.'],
  space: ['Nobody heard the squeak.', 'Fell for a very long time. Had regrets.', 'One small splat for hamsterkind.', 'Reached the stars. Then the sawdust.'],
  heaven: ['Got into heaven. Got thrown out.', 'Will be back up there shortly.', 'Saw the light. Missed the fruit.', 'Skipped the queue. Paid for it.'],
  snack: ['Outstared by a lemon.', 'The food won.', 'Thrown out of heaven, then this.', 'Last seen by a kiwi. The kiwi saw everything.'],
  sofa: ['To be found by the vacuum cleaner.', 'Lost with the socks.', 'Nobody ever cleans under there.'],
  again: ['Escaped once. Got cocky.', 'New cage, same floor.', 'Been to heaven. Died in a cage.', 'Bigger cage. Same size puddle.'],
  record: ['Our highest corpse yet.', 'Died doing better than the last one.', 'A new record in falling.'],
};
const BOUNCES = ['Too low to die.', 'The sawdust helped, for once.', 'Nothing broken. Nothing learned.', 'Death had other plans.', 'Walk it off.'];
const pick = list => list[Math.floor(Math.random() * list.length)];

// About one hamster in four comes from a long line of unlucky ones.
const DYNASTY = ['the 2nd', 'the 3rd', 'the 3rd', 'the 4th', 'the 5th', 'the 8th', 'the 14th'];
const chance = n => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };   // same n, same hamster
export const bounceLine = () => pick(BOUNCES);
export const nameOf = n => NAMES[n % NAMES.length] + (n && chance(n) < 0.26 ? ' ' + DYNASTY[Math.floor(chance(n * 3 + 1000) * DYNASTY.length)] : '');
export function obituary({ reach, lap }, record) {
  if (record && Math.random() < 0.5) return pick(LINES.record);
  if (lap && Math.random() < 0.6) return pick(LINES.again);
  return pick(reach < cageTop(lap) ? LINES.cage : reach < 105 ? LINES.sky : reach < HEAVEN ? LINES.space : reach < SNACK ? LINES.heaven : reach < SOFA ? LINES.snack : LINES.sofa);
}
