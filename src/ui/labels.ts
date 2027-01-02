/**
 * What to say about a game and about who plays it. The words themselves are in src/i18n.
 */

import { t } from '../i18n';
import { getCaptureLeader, getPieceReach } from '../core/GameEngine';
import { getPieceGlyph } from '../core/glyphs';
import { phoneNetwork } from '../net/phoneNetwork';
import { countPiecesLeft } from '../core/PublicView';
import type { Cheat } from '../store/gameStore';
import type { PastGame } from '../store/pastGames';
import { ALL_LEVELS, Player, computersIn, isComputer, isWatched, ownPlayer } from '../store/seats';
import { Action, FactionColor, Match, Piece } from '../core/types';

/**
 * Longest text for the hint line, counted in full-width characters. That is what a 320 dp wide
 * phone shows on one line at the largest text size used there, with some room for wide fonts.
 */
export const MAX_HINT_LENGTH = 15;

export const factionName = (color: FactionColor): string => t.sides.names[color];

/** What a piece goes by in a sentence; what is printed on it is the same in every language */
export function pieceName(piece: Piece): string {
  const glyph = getPieceGlyph(piece);
  return t.pieces[glyph] ?? glyph;
}

/** Who somebody is. Without a way to other phones, only one's own computers come from outside. */
function kindOf(seat: Player, own: number | null): 'computer' | 'rival' | 'own' | 'person' | 'you' {
  if (isComputer(seat)) return 'computer';
  if (seat === 'guest') return phoneNetwork ? 'rival' : 'own';
  return own === null ? 'person' : 'you';
}

/**
 * What to call each player. A person alone with this phone is 你; people who share it get
 * numbers, because 你 would mean whoever holds it. In a room `phones` has the number of each one's
 * phone in it, so that 對手一 is the same person in every game, wherever they sit.
 */
export function getPlayerNames(seats: Player[], phones: number[] = []): string[] {
  const own = ownPlayer(seats);
  // Counted in the order of play, starting from the person
  const order = seats
    .map((_, i) => ((own ?? 0) + i) % seats.length)
    .sort((a, b) => (phones[a] ?? 0) - (phones[b] ?? 0));
  return seats.map((seat, player) => {
    const kind = kindOf(seat, own);
    const same = order.filter(other => kindOf(seats[other], own) === kind);
    const name = t.players[kind];
    return same.length === 1 ? name : t.players.numbered(name, same.indexOf(player));
  });
}

export function getPlayerFaction(match: Match, playerIndex: number) {
  const factionId = match.playerFactionMap[playerIndex];
  return match.factions.find(f => f.id === factionId);
}

/** Player who holds a faction, or -1 while nobody does */
export function findPlayerByFaction(match: Match, factionId: string): number {
  const entry = Object.entries(match.playerFactionMap).find(([, id]) => id === factionId);
  return entry ? Number(entry[0]) : -1;
}

/** Pieces a faction still has on the board, face-down ones included */
export function countPieces(match: Match, factionId: string): number {
  return countPiecesLeft(match, factionId);
}

/** What surprises people about a piece; where it can go is marked on the board */
function noteFor({ type }: Piece, isClassic: boolean) {
  const { notes } = t.darkChess;
  if (type === 'Cannon') return notes.cannon;
  if (!isClassic) return null;
  return type === 'King' ? notes.king : type === 'Pawn' ? notes.pawn : null;
}

/** The piece that was tapped: what the marks on another side's piece mean, or a surprising rule */
export function describeSelection(match: Match, piece: Piece): string | null {
  const own = getPlayerFaction(match, match.currentPlayerIndex);
  const side = match.factions.find(f => f.id === piece.factionId)!;
  const name = pieceName(piece);
  if (own?.id !== side.id) {
    const { moves, captures } = getPieceReach(match, match.board.indexOf(piece));
    const reach = captures.length > 0 ? 'takes' : moves.length > 0 ? 'moves' : 'none';
    return t.darkChess.rivalPiece(own ? t.players.rival : factionName(side.color), name, reach);
  }
  return noteFor(piece, match.mode.id === 'classic')?.(name) ?? null;
}

/** What just happened, for example 「電腦一俥吃包」 */
export function describeLastAction(match: Match, playerNames: string[]): string {
  const action = match.lastAction;
  if (!action) return t.play.opening;
  const piece = pieceName(action.piece);
  const what = action.captured
    ? t.darkChess.takes(piece, pieceName(action.captured))
    : action.type === 'flip'
      ? t.darkChess.flips(piece)
      : t.darkChess.moves(piece);
  return t.players.did(playerNames[action.playerIndex], what);
}

/** From here on the count stands out, and so does whoever would win on captures */
const COUNT_NEAR = 15;

export const isCountNear = (match: Match): boolean =>
  match.movesWithoutCapture !== null && match.movesWithoutCapture <= COUNT_NEAR;

/** Actions left when players are told who would win on captures */
const COUNT_WARNING = 10;

interface GameCounts {
  wins: number;
  losses: number;
  draws: number;
}

export const describeRecord = ({ wins, losses, draws }: GameCounts): string =>
  wins + losses + draws === 0 ? t.record.none : t.record.all(wins, losses, draws);

/** 「2 勝 1 敗」, and how many draws once there was one */
export const describeTally = ({ wins, losses, draws }: GameCounts): string =>
  t.record.tally(wins, losses, draws);

/** The same where there is hardly any room */
export const describeShortTally = ({ wins, losses, draws }: GameCounts): string =>
  t.record.shortTally(wins, losses, draws);

/** How a past game went: 贏, 輸 or 和 for one person, and who won when several played */
type Outcome = Pick<PastGame, 'ownColor' | 'outcome' | 'winnerColor'>;
export function describeOutcome({ ownColor, outcome, winnerColor }: Outcome): string {
  if (outcome === 'draw') return t.pastGames.draw;
  if (ownColor) return outcome === 'win' ? t.pastGames.win : t.pastGames.loss;
  return winnerColor ? t.pastGames.wonBy(factionName(winnerColor)) : t.pastGames.win;
}

function describePlayers(seats: Player[]): string[] {
  const computers = computersIn(seats);
  const { watched, withPhones, withOwnComputer } = t.pastGames;
  const withGuests = phoneNetwork ? withPhones : withOwnComputer;
  return [
    ...(isWatched(seats) ? [watched] : []),
    ...(seats.includes('guest') ? [withGuests] : seats.includes('friend') ? [t.seats.friend] : []),
    ...ALL_LEVELS.filter(level => computers.includes(level)).map(level => t.levels[level]),
  ];
}

/** The same for a game that plugs in, for example 「跳棋・普通」 */
export const describePastPlay = (gameName: string, seats: Player[]): string =>
  [gameName, ...describePlayers(seats)].join(t.marks.dot);

/** What a past game was played with, for example 「暗棋・困難・聯手」 or 「暗棋・朋友・普通」 */
export function describePastSetup({ modeId, seats, teamsUp, cheat }: PastGame): string {
  return [
    modeId === 'classic' ? t.darkChess.modes.classic : t.games.darkChess,
    ...describePlayers(seats),
    teamsUp && t.darkChess.teamedUp,
    cheat && t.darkChess.cheat,
  ]
    .filter(Boolean)
    .join(t.marks.dot);
}

/** 「今天 15:47」, 「昨天 15:47」 or 「12/20」 */
export function describeWhen(time: number, now: number): string {
  const date = new Date(time);
  const today = new Date(now);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const clock = [date.getHours(), date.getMinutes()] as const;
  if (date.toDateString() === today.toDateString()) return t.pastGames.today(...clock);
  if (date.toDateString() === yesterday.toDateString()) return t.pastGames.yesterday(...clock);
  return t.pastGames.date(date.getMonth() + 1, date.getDate());
}

/** Said only while flipping is all there is to do */
export function describeOnlyChoice(match: Match): string | null {
  const faction = getPlayerFaction(match, match.currentPlayerIndex);
  return faction && match.board.some(p => p?.isRevealed && p.factionId === faction.id)
    ? null
    : t.darkChess.flipOne;
}

/** What was picked in cheat mode, for example 「你是綠方，第二個走」 */
export function describeCheat(
  { color, order, peeks, computerPeeks }: Cheat,
  seats: Player[]
): string {
  const [name] = getPlayerNames(seats);
  const isAlone = ownPlayer(seats) === 0;
  const words = t.darkChess;
  const people = isAlone ? 'you' : 'people';
  const who =
    peeks && computerPeeks ? (`${people}AndComputer` as const) : peeks ? people : 'computer';
  return [
    color && t.players.is(name, factionName(color)),
    // Whose turn that is was said already, or is plain
    isAlone || color ? words.playsAt(order) : words.namePlaysAt(name, order),
    (peeks || computerPeeks) && words.peeks[who],
  ]
    .filter(Boolean)
    .join(t.marks.comma);
}

/** Something the last action changed that players could miss, or null */
export function describeEvent(
  match: Match,
  before: Match | undefined,
  seats: Player[],
  names: string[]
): string | null {
  const action = match.lastAction;
  if (!action || match.status === 'ended') return null;
  const nameSide = (factionId: string) =>
    factionName(match.factions.find(f => f.id === factionId)!.color);

  if (action.eliminatedFactionIds.length > 0) {
    return action.eliminatedFactionIds
      .map(id => t.players.isOut(names[findPlayerByFaction(match, id)]))
      .join(t.marks.comma);
  }

  if (action.type === 'flip' && match.playerFactionMap[action.playerIndex] === null) {
    return t.darkChess.sideTaken(nameSide(action.piece.factionId), names[action.playerIndex]);
  }

  if (match.movesWithoutCapture === COUNT_WARNING) {
    if (!match.mode.ruleSet.mostCapturesWin) return t.darkChess.drawSoon(COUNT_WARNING);
    const leader = getCaptureLeader(match);
    const name = leader ? names[findPlayerByFaction(match, leader)] : null;
    return t.darkChess.countSoon(COUNT_WARNING, name);
  }

  const newSides = Object.entries(match.playerFactionMap)
    .filter(([player, id]) => id && !isComputer(seats[Number(player)]))
    .filter(([player]) => before && before.playerFactionMap[Number(player)] === null)
    .map(([player, id]) => t.players.is(names[Number(player)], nameSide(id!)));
  return newSides.length > 0 ? newSides.join(t.marks.comma) : null;
}

/** What the others did since this player last played, oldest first */
export function listOthersActions(match: Match, history: Match[], playerNames: string[]): string[] {
  const actions: string[] = [];
  const recent = [...history, match].slice(-(match.mode.playerCount - 1)).reverse();
  for (const state of recent) {
    if (!state.lastAction || state.lastAction.playerIndex === match.currentPlayerIndex) break;
    actions.unshift(describeLastAction(state, playerNames));
  }
  return actions;
}

export function describeSuggestion(match: Match, action: Action): string {
  if (action.type === 'flip') return t.darkChess.suggestFlip;
  const piece = pieceName(match.board[action.fromIndex]!);
  const target = match.board[action.toIndex];
  return target ? t.darkChess.takes(piece, pieceName(target)) : t.darkChess.suggestMove(piece);
}

/** Why a game ended */
export const describeEndReason = ({ endReason, mode }: Match): string =>
  (endReason ?? 'draw') === 'draw' && !mode.ruleSet.mostCapturesWin
    ? t.darkChess.drawReason
    : t.darkChess.endReasons[endReason ?? 'draw'];

/** What the count above the board leads to */
export const describeCount = ({ mode }: Match): string =>
  mode.ruleSet.mostCapturesWin ? t.darkChess.endReasons['most-captures'] : t.darkChess.drawReason;

/** The rules say in English why something cannot be played */
export const errorMessage = (error: string): string =>
  t.darkChess.errors[error] ?? t.darkChess.otherError;
