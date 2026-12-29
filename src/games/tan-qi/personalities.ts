/**
 * The stronger computers are not all the same: with every game each of them has another
 * personality. It shows in what they bring and in what they like to do, and it is no secret: the
 * first piece a computer lines up is its favourite, so nothing has to be kept in the state.
 */

import type { State } from './engine';
import { Team } from './places';
import { CATAPULT, ELEPHANT, GENERAL, RIDER, SIZE, SOLDIER, UNITS, ownerOf } from './units';

export interface Personality {
  id: 'bold' | 'central' | 'steady' | 'distant' | 'patient';
  /** Three characters, for its card */
  word: string;
  /** The kind it lines up first */
  favourite: number;
  /** By number of players */
  teams: Record<number, readonly Team[]>;
  /** What a master brings instead, where only a master knows what to do with it */
  masterTeams?: Record<number, readonly Team[]>;
  /** What more it is worth to push a rival off, and to keep an own piece, in pieces */
  greed: number;
  care: number;
  /** How much it dislikes being away from the middle, in pieces for being at the edge */
  home: number;
  /** How much it likes to send a 車 through the air, whatever comes of it */
  fling: number;
  /** How much it dislikes to touch a rival without throwing anybody out */
  peace: number;
  /**
   * How much it likes its 象 to throw their weight about: to push rivals around with them, and to
   * have them stand in the middle, in everybody's way
   */
  heft: number;
}

/** Circles and what stands on them, the favourite first */
const readTeam = (text: string): Team =>
  text.split(' ').map(place => {
    const word = place.slice(-1);
    return [parseInt(place, 10), UNITS.findIndex(unit => unit.word === word)];
  });

const PLAIN = { greed: 0, care: 0, home: 0, fling: 0, peace: 0, heft: 0 };

export const PERSONALITIES: readonly Personality[] = [
  // Likes to attack: riders to rush out, and nothing better than to push somebody off
  {
    id: 'bold',
    word: '愛進攻',
    favourite: RIDER,
    ...PLAIN,
    greed: 1,
    teams: {
      2: [
        '3騎 6騎 0將 1車 9車',
        '3騎 6騎 1將 2車 4車',
        '4騎 5騎 0車 6將 9車',
        '3騎 4騎 1車 2車 6將',
        '5騎 6騎 1將 3車 7車',
      ].map(readTeam),
      3: [
        '6騎 10騎 0象 1象 2車',
        '5騎 9騎 1象 2象 6卒',
        '0騎 7騎 1象 2象 9卒',
        '5騎 8騎 0象 1象 6將',
        '9騎 10騎 0車 1象 6車',
      ].map(readTeam),
    },
  },
  // Likes to hide: lines up near the middle, and goes back there
  {
    id: 'central',
    word: '躲中間',
    favourite: GENERAL,
    ...PLAIN,
    care: 0.1,
    home: 4,
    teams: {
      2: [
        '0將 1車 4騎 5騎 9車',
        '1將 0車 4騎 5車 9騎',
        '1將 0騎 2騎 4車 5車',
        '0將 1車 2騎 4車 9騎',
        '2將 0騎 1騎 4車 9車',
      ].map(readTeam),
      3: [
        '0將 9將 1象 2象 5車',
        '1將 0象 2象 4車 9車',
        '1將 9將 0象 2車 4象',
        '0將 1象 2車 4車 9卒',
        '5將 0車 1象 2象 9車',
      ].map(readTeam),
    },
  },
  // Likes weight: a 象 that walks into the middle and pushes everybody around, and none given away
  {
    id: 'steady',
    word: '穩重派',
    favourite: ELEPHANT,
    ...PLAIN,
    care: 0.5,
    heft: 1,
    teams: {
      2: [
        '11象 1將 5車 6將 9車',
        '10象 1將 2將 5騎 11車',
        '9象 1將 2將 4車 7車',
        '9象 1將 3將 5騎 7車',
        '10象 1將 3將 5騎 8車',
      ].map(readTeam),
      3: [
        '0象 1象 2將 3將 7車',
        '0象 1象 3騎 8騎 9卒',
        '0象 1象 3卒 4騎 10騎',
        '2象 4象 0車 1將 6將',
        '1象 2象 3車 5車 9騎',
      ].map(readTeam),
    },
    // For two, a 象 in front of all the others holds the middle from the start
    masterTeams: {
      2: [
        '1象 4騎 5騎 6將 7車',
        '1象 2將 4騎 7車 8車',
        '1象 2將 7車 8將 9車',
        '11象 1將 5車 6將 9車',
        '9象 1將 3將 5騎 7車',
      ].map(readTeam),
    },
  },
  // Likes to shake everybody from afar: two 車, sent flying whenever that is not foolish
  {
    id: 'distant',
    word: '愛飛車',
    favourite: CATAPULT,
    ...PLAIN,
    fling: 0.6,
    teams: {
      2: [
        '1車 9車 0將 3騎 6騎',
        '1車 9車 0騎 4騎 5將',
        '2車 4車 1將 3騎 6騎',
        '8車 9車 0騎 1將 3騎',
        '1車 2車 3騎 4騎 6將',
      ].map(readTeam),
      3: [
        '4車 9車 0象 1象 3卒',
        '3車 6車 1象 2象 9卒',
        '2車 7車 0象 1象 5騎',
        '0車 7車 1象 6卒 10騎',
        '5車 10車 0將 1象 2將',
      ].map(readTeam),
    },
  },
  // Lets the others fight: keeps away from them until somebody is there to be had
  {
    id: 'patient',
    word: '撿便宜',
    favourite: SOLDIER,
    ...PLAIN,
    care: 0.3,
    peace: 0.4,
    teams: {
      2: [
        '5卒 0騎 3車 6騎 9車',
        '9卒 0車 4騎 5車 6騎',
        '4卒 1將 3車 5騎 9車',
        '1卒 3騎 5騎 6車 10車',
        '1卒 0騎 3騎 5車 8車',
      ].map(readTeam),
      3: [
        '0卒 1象 2象 6騎 10騎',
        '3卒 0車 1象 2象 6將',
        '5卒 0象 1象 6將 9將',
        '3卒 7卒 0象 1象 10騎',
        '2卒 0將 1象 3將 4象',
      ].map(readTeam),
    },
  },
];

/**
 * Of a computer, by what it brought; null in games from before there were any, and when it took
 * over from somebody who brought something else
 */
export function personalityOf({ kinds, soldier }: State, player: number): Personality | null {
  if (soldier === undefined) return null;
  return PERSONALITIES.find(({ favourite }) => favourite === kinds[player * SIZE]) ?? null;
}

/** With so few left on the sand one shot decides, and nobody can afford to do as they like */
const FEW_PIECES = 5;
export const isLate = ({ spots }: State): boolean => spots.filter(Boolean).length <= FEW_PIECES;

/** For whoever likes weight, a 象 at the edge is as bad as this many shots that push are good */
const STANCE = 4;

/** What it likes about a position that came of its shot, in pieces, apart from what is wise */
export function likingOf(
  { greed, care, home, fling, peace, heft }: Personality,
  before: State,
  after: State,
  player: number,
  /** The part of its liking for weight that it goes by */
  part = 1
): number {
  const shot = after.last && after.kinds[after.last.piece];
  let liking = shot === CATAPULT ? fling : 0;
  let away = 0;
  let own = 0;
  let heavyAway = 0;
  let heavy = 0;
  let hasTouched = false;
  let hasKnockedOut = false;
  after.spots.forEach((spot, piece) => {
    const isOwn = ownerOf(piece) === player;
    const was = before.spots[piece];
    if (!spot) {
      if (was) liking += isOwn ? -care : greed;
      if (was && !isOwn) hasKnockedOut = true;
    } else if (isOwn) {
      const far = Math.sqrt(spot[0] * spot[0] + spot[1] * spot[1]) / after.radius;
      away += far;
      own += 1;
      if (after.kinds[piece] === ELEPHANT) {
        heavyAway += far;
        heavy += 1;
      }
    } else if (was && (was[0] !== spot[0] || was[1] !== spot[1])) {
      hasTouched = true;
    }
  });
  if (hasTouched && !hasKnockedOut) liking -= peace;
  if (shot === ELEPHANT && (hasTouched || hasKnockedOut)) liking += heft * part;
  if (heavy > 0) liking -= (heft * part * STANCE * heavyAway) / heavy;
  return liking - (own > 0 ? (home * away) / own : 0);
}
