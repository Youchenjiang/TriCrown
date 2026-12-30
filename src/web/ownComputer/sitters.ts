/**
 * Who sits at the table: somebody's own computer, or one of the app's
 */

import { t } from '../../i18n';
import type { Sitter as Playing } from '../../bots/sandbox/messages';
import { hasProgram } from '../../bots/sandbox/messages';
import type { OwnComputer, Sitter } from '../../store/ownComputer';
import { ALL_LEVELS, Player } from '../../store/seats';

/**
 * Everybody the list offers. It has the master too, which only some of the games can seat here:
 * the others stop when it is chosen.
 */
export const SITTERS = ['own', ...ALL_LEVELS] as Sitter[];
export const nameSitter = (sitter: Sitter): string =>
  sitter === 'own' ? t.players.own : t.levels[sitter];

/** 自訂一, 自訂二, 普通: a number only where there are several of a kind */
export function nameSitters(sitters: Sitter[]): string[] {
  return sitters.map((sitter, place) => {
    const isAlone = sitters.filter(other => other === sitter).length === 1;
    const before = sitters.slice(0, place).filter(other => other === sitter).length;
    const name = nameSitter(sitter);
    return isAlone ? name : t.players.numbered(name, before);
  });
}

/** With what each of one's own plays this game by */
export const toPlaying = (sitters: Sitter[], owns: OwnComputer[], gameId: string): Playing[] =>
  sitters.map((sitter, place) => {
    if (sitter !== 'own') return sitter;
    const { isProgram, code, brain, characters } = owns[place];
    return isProgram ? { code } : { habits: { level: brain, character: characters[gameId] ?? {} } };
  });

/** The first place with a program that is empty, or -1 */
export const findMissing = (sitters: Playing[]): number =>
  sitters.findIndex(sitter => hasProgram(sitter) && sitter.code.trim() === '');

/** As the rest of the app knows them: whoever is none of its computers comes from outside */
export const toPlayers = (sitters: Sitter[]): Player[] =>
  sitters.map(sitter => (sitter === 'own' ? 'guest' : sitter));
