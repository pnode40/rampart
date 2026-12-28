// Put into the real page by page.mjs. It is a made-up controller that plays Blue: each time the game reads
// the controllers, it decides one move and answers with sticks and buttons, so the game's own input,
// rules, computer opponent, sound and picture all run as they do for a person. The game never loads this.
import config from '../../data/config.json';
import { useBoard } from '../../src/game/board';
import { computerIntent, newComputer } from '../../src/game/computer';
import { STEP, type Match } from '../../src/game/match';
import type {} from '../../src/hook'; // window.game
import { A, Y, buttonsFor, pad } from './pad';
import { FOES, fingerprint, type Foe } from './run';

interface Start { seed: number; foe: Foe }

let reads = 0; // the game reads the controllers once a step
/** Seconds of play since the page opened, in the game's own time: a slow computer plays slower than the clock. */
export const played = (): number => reads * STEP;
export const finalBoard = (): number => fingerprint((window.game!.state as Match).board.cells);

export function start({ seed, foe }: Start): void {
  useBoard('big');
  const mind = newComputer(0, seed), rules = { ...config, ...FOES[foe] };
  navigator.getGamepads = () => {
    reads++;
    const game = window.game!, match = game.state as Match;
    if (game.scene === 'join') return [pad(reads % 2 ? [] : [Y])]; // the top button: play against the computer
    if (game.scene === 'choose') return [pad(reads % 2 ? [] : [A])];
    if (game.scene !== 'play' || match.phase === 'over') return [pad([])];
    return [buttonsFor(computerIntent(mind, match, rules, STEP))];
  };
}

/** Plays without drawing until this phase of this round, or the end. True when it got there. */
export function skipTo(round: number, phase: Match['phase']): boolean {
  const game = window.game!;
  const there = (): boolean => { const m = game.state as Match; return game.scene === 'play' && m.round === round && m.phase === phase; };
  for (let i = 0; i < 60 * 60 * 12 && !there() && (game.state as Match).phase !== 'over'; i++) game.step(1, false);
  game.step(0);
  return there();
}
