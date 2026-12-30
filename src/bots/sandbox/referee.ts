/**
 * The worker that holds the game and the app's computers, and asks the program for its moves
 */

import { getLanguage, setLanguage } from '../../i18n';
import { takeLearned } from '../../games/learning';
import { findOpenGame } from '../games';
import type { OpenGame } from '../openGame';
import type { OpenTurn } from '../format';
import { Foul, Referee } from '../referee';
import { toStyle } from '../character';
import { Challenger, Computer, playTable, seatOf } from '../series';
import { Asker, Failure, createAsker } from './asking';
import { ANSWER_LIMIT_MS, START_LIMIT_MS } from './limits';
import { hasProgram } from './messages';
import type { FromReferee, Mistake, Move, ToProgram, ToReferee } from './messages';

const scope = globalThis as unknown as {
  onmessage: (event: MessageEvent<ToReferee>) => void;
  postMessage(message: FromReferee): void;
};

/** Whoever looks on needs no more than this; every move by itself would be thousands of messages */
const TELL_EVERY_MS = 300;

/** Of the game being played, one for every seat a program has */
let askers: Asker[] = [];
let mistake: Mistake = { message: '', line: null, turn: null };

/** A program in its worker, at one seat of one game */
function createProgramPlayer(asker: Asker, game: OpenGame, board: string | undefined): Challenger {
  let number = 0;
  const ask = async (message: ToProgram, turn: OpenTurn | null, limitMs: number) => {
    try {
      const answer = await asker.ask(message, limitMs);
      // An answer that is against the rules turns up only after it has been taken in
      mistake = { message: '', line: null, turn };
      return answer;
    } catch (error) {
      const failure = error as Failure;
      mistake = { ...failure, turn };
      throw new Foul(failure.message);
    }
  };
  return {
    begin: async (_, players) => {
      const map = game.map(players);
      const table = { gameId: game.id, board, players, map, language: getLanguage() };
      await ask({ type: 'begin', ...table }, null, START_LIMIT_MS);
    },
    answer(turn, view) {
      number++;
      const shown = game.canLookAhead ? view : null;
      return ask({ type: 'turn', number, turn, view: shown }, turn, ANSWER_LIMIT_MS);
    },
  };
}

scope.onmessage = async ({ data }) => {
  if (data.type === 'broken') {
    askers.forEach(asker => asker.breakOff(data));
    return;
  }

  const { request, gameNumber, ports } = data;
  setLanguage(request.language);
  const { board, sitters, learned } = request;
  if (learned) takeLearned(learned.gameId, learned.all);
  const game = findOpenGame(request.gameId, board)!;
  const random = Math.random;
  askers = ports.map(createAsker);
  const waiting = [...askers];
  const seated: (Challenger | Computer)[] = [];
  sitters.forEach((sitter, place) => {
    seated[seatOf(gameNumber, sitters.length, place)] =
      typeof sitter === 'string'
        ? { level: sitter }
        : hasProgram(sitter)
          ? createProgramPlayer(waiting.shift()!, game, board)
          : { level: sitter.habits.level, style: toStyle(game.id, sitter.habits.character) };
  });

  let untold: Move[] = [];
  let toldAt = Date.now();
  const tellMoves = () => {
    if (untold.length > 0) scope.postMessage({ type: 'moves', gameNumber, moves: untold });
    untold = [];
    toldAt = Date.now();
  };
  const onStep = ({ last, state }: Referee) => {
    if (!last) {
      scope.postMessage({ type: 'begin', gameNumber, start: state });
      return;
    }
    untold.push(last);
    if (Date.now() - toldAt >= TELL_EVERY_MS) tellMoves();
  };

  const report = await playTable(seated, {
    game,
    random,
    onStep,
  });
  tellMoves();
  scope.postMessage({
    type: 'game',
    gameNumber,
    report,
    mistake: report.foul === null ? null : { ...mistake, message: report.reason },
  });
};
