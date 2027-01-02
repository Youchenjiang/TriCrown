/**
 * 彈棋 - Pull a piece back, let go, and knock the others off the sand; for three or for two
 */

import { t } from '../../i18n';
import type { GameDefinition } from '../types';
import { Board } from './Board';
import { chooseAction } from './computer';
import { Emblem } from './Emblem';
import {
  Action,
  LastShot,
  State,
  countPieces,
  engine,
  groundOf,
  isLiningUp,
  isPreparing,
  playerCountOf,
} from './engine';
import { showingOf } from './film';
import { personalityOf } from './personalities';
import { Shot, simulate } from './physics';
import { rules } from './ruleCards';
import { sidesOf } from './sides';
import { ownerOf } from './units';

const shotOf = (before: State, action: Shot): LastShot => ({
  ...action,
  spots: before.spots,
  ...groundOf(before),
});

const game: GameDefinition<State, Action> = {
  id: 'tan-qi',
  get name() {
    return t.games.tanQi;
  },
  playerCounts: [3, 2],
  // 2: everybody chooses which pieces to bring
  version: 2,
  // 3: the soldiers are smaller
  rulesVersion: 3,
  hasSecrets: false,
  turns: true,

  engine,
  chooseAction,
  hasMaster: true,
  // What everybody brings is a secret until all are ready
  describeComputer(state, player, level) {
    const isStrong = level === 'hard' || level === 'master';
    const personality = isStrong && !isPreparing(state) ? personalityOf(state, player) : null;
    return personality && t.tanQi.personalities[personality.id];
  },

  describePlayer: (state, player) => ({
    color: sidesOf(playerCountOf(state))[player],
    text: t.play.left(countPieces(state, player)),
  }),
  describeAction(before, player, action) {
    if (isLiningUp(action)) return { text: t.tanQi.ready, sound: 'flip' };
    const { spots, events } = simulate(before.spots, before.kinds, action, shotOf(before, action));
    const fallen = spots.flatMap((spot, piece) => (!spot && before.spots[piece] ? [piece] : []));
    const rivals = fallen.filter(piece => ownerOf(piece) !== player);
    if (rivals.length > 0) return { text: t.tanQi.knockedOff(rivals.length), sound: 'capture' };
    if (fallen.length > 0) return { text: t.tanQi.fellOff, sound: 'capture' };
    const hasHit = events.some(({ kind }) => kind === 'knock');
    const { word } = t.tanQi.units[before.kinds[action.piece]];
    return { text: hasHit ? t.tanQi.hit(word) : t.tanQi.missed(word), sound: 'move' };
  },
  showingOf: (before, _, action, isByHand) =>
    isLiningUp(action)
      ? { ms: 0, sounds: [{ at: 0, sound: 'move' }] }
      : showingOf(shotOf(before, action), before.kinds, isByHand),

  Emblem,
  Board,
  rules,
};
export default game;
