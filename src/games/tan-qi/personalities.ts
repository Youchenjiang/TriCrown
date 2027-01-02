/**
 * The stronger computers are not all the same: each is an animal, and with every game it takes to
 * one of the ways to play that go with that animal. It shows in what they bring and in what they
 * like to do. The first piece a computer lines up is the favourite of its way, so nothing has to
 * be kept in the state.
 */

import { State, playerCountOf } from './engine';
import type { Animal } from '../types';
import { Team } from './places';
import { CATAPULT, ELEPHANT, GENERAL, RIDER, SIZE, SOLDIER, UNITS, ownerOf } from './units';

/** What one likes, apart from what is wise; all in pieces */
export interface Liking {
  /** What more it is worth to push a rival off, and to keep an own piece */
  greed: number;
  care: number;
  /** How much it dislikes being away from the middle, for being at the edge */
  home: number;
  /** How much it likes to send a 車 through the air, whatever comes of it */
  fling: number;
  /** And how much more while somebody has more pieces than it */
  lead: number;
  /** How much it dislikes to touch a rival without throwing anybody out */
  peace: number;
  /**
   * How much it likes its 象 to throw their weight about: to push rivals around with them, and to
   * have them stand in the middle, in everybody's way
   */
  heft: number;
  /** How much it likes its pieces to be away from rivals, for 1000 steps; below 0, near them */
  gap: number;
  /** How much it likes that pieces are gone once everybody has answered, whosoever they are */
  haste: number;
}

/** A liking and what goes with it */
export interface Way extends Liking {
  teams: readonly Team[];
}

export interface Personality {
  id: 'bold' | 'central' | 'steady' | 'distant' | 'patient';
  /** Three characters, for whoever reads this: the app shows an animal instead */
  word: string;
  /** The kind it lines up first */
  favourite: number;
  /**
   * By number of players, for whom other things are wise. The master can tell much better what a
   * liking costs it, so it can have more of it.
   */
  master: Record<number, Way>;
  hard: Record<number, Way>;
}

/** Circles and what stands on them, the favourite first */
const readTeam = (text: string): Team =>
  text.split(' ').map(place => {
    const word = place.slice(-1);
    return [parseInt(place, 10), UNITS.findIndex(unit => unit.word === word)];
  });

const PLAIN: Liking = {
  greed: 0,
  care: 0,
  home: 0,
  fling: 0,
  lead: 0,
  peace: 0,
  heft: 0,
  gap: 0,
  haste: 0,
};

export const PERSONALITIES: readonly Personality[] = [
  // Rushes out from the first shot with both riders, goes close to everybody, and trades one for
  // one, so that it is over before the ground gets small
  {
    id: 'bold',
    word: '愛進攻',
    favourite: RIDER,
    master: {
      2: {
        ...PLAIN,
        gap: -10,
        haste: 1.5,
        greed: 2,
        teams: [
          '0騎 9騎 1將 2將 4車',
          '0騎 5騎 1將 2將 10車',
          '4騎 9騎 1將 2將 3車',
          '2騎 4騎 1將 3將 5車',
          '4騎 7騎 0將 1將 5車',
        ].map(readTeam),
      },
      3: {
        ...PLAIN,
        gap: -6,
        greed: 2,
        teams: [
          '9騎 10騎 0車 1象 6車',
          '2騎 5騎 1象 8將 9將',
          '5騎 7騎 0象 1象 11車',
          '5騎 8騎 0象 1象 6將',
          '6騎 10騎 0象 1象 2車',
        ].map(readTeam),
      },
    },
    hard: {
      2: {
        ...PLAIN,
        gap: -2.5,
        haste: 0.2,
        greed: 0.3,
        teams: [
          '0騎 9騎 1將 2將 4車',
          '0騎 5騎 1將 2將 10車',
          '4騎 9騎 1將 2將 3車',
          '2騎 4騎 1將 3將 5車',
          '4騎 7騎 0將 1將 5車',
        ].map(readTeam),
      },
      3: {
        ...PLAIN,
        gap: -1.5,
        greed: 0.5,
        teams: [
          '9騎 10騎 0車 1象 6車',
          '2騎 5騎 1象 8將 9將',
          '5騎 7騎 0象 1象 11車',
          '5騎 8騎 0象 1象 6將',
          '6騎 10騎 0象 1象 2車',
        ].map(readTeam),
      },
    },
  },
  // Has the middle from the start and goes back there, until the ground shrinks around the others
  {
    id: 'central',
    word: '躲中間',
    favourite: GENERAL,
    master: {
      2: {
        ...PLAIN,
        home: 12,
        teams: [
          '0將 1將 2車 3車 9騎',
          '0將 1將 7車 9騎 10車',
          '1將 2將 0車 5騎 10車',
          '0將 2將 1騎 4車 9車',
          '1將 2將 0車 9騎 11車',
        ].map(readTeam),
      },
      3: {
        ...PLAIN,
        home: 14,
        teams: [
          '0將 9將 1象 2象 5車',
          '1將 0象 2象 4車 9車',
          '1將 9將 0象 2車 4象',
          '0將 1象 2車 4車 9卒',
          '5將 0車 1象 2象 9車',
        ].map(readTeam),
      },
    },
    hard: {
      2: {
        ...PLAIN,
        home: 8,
        teams: [
          '0將 1將 2車 3車 9騎',
          '0將 1將 7車 9騎 10車',
          '1將 2將 0車 5騎 10車',
          '0將 2將 1騎 4車 9車',
          '1將 2將 0車 9騎 11車',
        ].map(readTeam),
      },
      3: {
        ...PLAIN,
        home: 6,
        teams: [
          '0將 9將 1象 2象 5車',
          '1將 0象 2象 4車 9車',
          '1將 9將 0象 2車 4象',
          '0將 1象 2車 4車 9卒',
          '5將 0車 1象 2象 9車',
        ].map(readTeam),
      },
    },
  },
  // Likes weight: a 象 that walks into the middle and pushes everybody to the edge, and none
  // of its own given away
  {
    id: 'steady',
    word: '穩重派',
    favourite: ELEPHANT,
    master: {
      2: {
        ...PLAIN,
        heft: 0.7,
        teams: [
          '2象 0騎 1騎 4車 6車',
          '2象 0車 1騎 7騎 11車',
          '2象 1騎 5車 7車 9騎',
          '2象 0騎 1騎 4車 11車',
          '0象 1騎 6車 7車 9騎',
        ].map(readTeam),
      },
      3: {
        ...PLAIN,
        heft: 0.7,
        teams: [
          '0象 1象 2將 3將 7車',
          '0象 1象 3騎 8騎 9卒',
          '0象 1象 3卒 4騎 10騎',
          '2象 4象 0車 1將 6將',
          '1象 2象 3車 5車 9騎',
        ].map(readTeam),
      },
    },
    hard: {
      2: {
        ...PLAIN,
        heft: 0.2,
        teams: [
          '11象 1將 5車 6將 9車',
          '9象 1將 2將 4車 6車',
          '10象 1將 3將 5騎 8車',
          '2象 0騎 1騎 4車 11車',
          '11象 0騎 1將 2將 4車',
        ].map(readTeam),
      },
      3: {
        ...PLAIN,
        heft: 0.18,
        teams: [
          '0象 1象 2將 3將 7車',
          '0象 1象 3騎 8騎 9卒',
          '0象 1象 3卒 4騎 10騎',
          '2象 4象 0車 1將 6將',
          '1象 2象 3車 5車 9騎',
        ].map(readTeam),
      },
    },
  },
  // Turns a game around from the air: two 車, and the more of them in flight while somebody has
  // more pieces than it
  {
    id: 'distant',
    word: '愛飛車',
    favourite: CATAPULT,
    master: {
      2: {
        ...PLAIN,
        fling: 0.5,
        lead: 3,
        teams: [
          '2車 7車 0將 1騎 6騎',
          '6車 8車 0騎 1將 5將',
          '3車 7車 1將 2卒 6將',
          '1車 4車 2騎 3將 8將',
          '6車 11車 0將 2將 9卒',
        ].map(readTeam),
      },
      3: {
        ...PLAIN,
        fling: 0.5,
        lead: 3,
        teams: [
          '4車 9車 0象 1象 3卒',
          '3車 6車 1象 2象 9卒',
          '2車 7車 0象 1象 5騎',
          '0車 7車 1象 6卒 10騎',
          '5車 10車 0將 1象 2將',
        ].map(readTeam),
      },
    },
    hard: {
      2: {
        ...PLAIN,
        fling: 0.3,
        lead: 1.2,
        teams: [
          '1車 9車 0將 3騎 6騎',
          '1車 9車 0騎 4騎 5將',
          '2車 4車 1將 3騎 6騎',
          '8車 9車 0騎 1將 3騎',
          '1車 2車 3騎 4騎 6將',
        ].map(readTeam),
      },
      3: {
        ...PLAIN,
        fling: 0.05,
        lead: 0.4,
        teams: [
          '2車 9車 0象 1象 8騎',
          '0車 2車 1象 5騎 9騎',
          '3車 6車 1象 2象 9卒',
          '4車 6車 0象 1象 2騎',
          '2車 7車 0象 1象 5騎',
        ].map(readTeam),
      },
    },
  },
  // Lays traps: keeps away from everybody, a small 卒 in front, and throws out whoever comes for it
  {
    id: 'patient',
    word: '撿便宜',
    favourite: SOLDIER,
    master: {
      2: {
        ...PLAIN,
        gap: 4,
        teams: [
          '0卒 2卒 3車 6車 9騎',
          '2卒 3卒 0騎 6車 9騎',
          '0卒 1將 2將 4車 9騎',
          '1卒 0騎 2騎 4車 6車',
        ].map(readTeam),
      },
      3: {
        ...PLAIN,
        gap: 3,
        teams: [
          '0卒 1象 2象 6騎 10騎',
          '3卒 0車 1象 2象 6將',
          '5卒 0象 1象 6將 9將',
          '3卒 7卒 0象 1象 10騎',
          '2卒 0將 1象 3將 4象',
        ].map(readTeam),
      },
    },
    hard: {
      2: {
        ...PLAIN,
        gap: 0.8,
        teams: [
          '0卒 1將 2將 4車 9騎',
          '5卒 0將 1將 6車 9騎',
          '5卒 0騎 3車 6騎 9車',
          '9卒 0車 4騎 5車 6騎',
          '4卒 1將 3車 5騎 9車',
          '1卒 3騎 5騎 6車 10車',
        ].map(readTeam),
      },
      3: {
        ...PLAIN,
        gap: 0.5,
        teams: [
          '0卒 1象 2象 6騎 10騎',
          '3卒 0車 1象 2象 6將',
          '5卒 0象 1象 6將 9將',
          '3卒 7卒 0象 1象 10騎',
          '2卒 0將 1象 3將 4象',
        ].map(readTeam),
      },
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
/** Farther from every rival than this is as good as any farther */
const FAR = 900;

const countOf = ({ spots }: State, player: number): number =>
  spots.filter((spot, piece) => spot && ownerOf(piece) === player).length;
/** Whether somebody has more pieces left */
const isBehind = (state: State, player: number): boolean => {
  const own = countOf(state, player);
  return Array.from({ length: playerCountOf(state) }).some((_, i) => countOf(state, i) > own);
};
/** How far its pieces are from the nearest rival, on average, for 1000 steps */
function gapOf({ spots }: State, player: number): number {
  const there = spots.flatMap((spot, piece) => (spot ? [{ spot, owner: ownerOf(piece) }] : []));
  const rivals = there.filter(({ owner }) => owner !== player);
  const own = there.filter(({ owner }) => owner === player);
  if (own.length === 0 || rivals.length === 0) return 0;
  const gaps = own.map(({ spot: [x, y] }) =>
    Math.min(FAR, ...rivals.map(({ spot: [rx, ry] }) => Math.sqrt((x - rx) ** 2 + (y - ry) ** 2)))
  );
  return gaps.reduce((sum, gap) => sum + gap, 0) / own.length / 1000;
}

/** What it likes about where everybody's answers lead */
export const likingAfterwards = ({ haste }: Liking, before: State, now: State): number =>
  haste && haste * before.spots.filter((spot, piece) => spot && !now.spots[piece]).length;

/** What it likes about a position that came of its shot, in pieces, apart from what is wise */
export function likingOf(
  { greed, care, home, fling, lead, peace, heft, gap }: Liking,
  before: State,
  after: State,
  player: number
): number {
  const shot = after.last && after.kinds[after.last.piece];
  let liking = shot === CATAPULT ? fling + (lead && isBehind(before, player) ? lead : 0) : 0;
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
  if (shot === ELEPHANT && (hasTouched || hasKnockedOut)) liking += heft;
  if (heavy > 0) liking -= (heft * STANCE * heavyAway) / heavy;
  if (gap !== 0) liking += gap * gapOf(after, player);
  return liking - (own > 0 ? (home * away) / own : 0);
}

const goBy = (...ids: Personality['id'][]): Personality[] =>
  ids.map(id => PERSONALITIES.find(personality => personality.id === id)!);

/** The ways to play that go with each animal. Each of them is about as likely to win. */
export const WAYS: Record<Animal, readonly Personality[]> = {
  // Always the first to attack, whatever that costs
  tiger: goBy('bold', 'distant'),
  // Busy too, but takes no risks
  fox: goBy('steady', 'patient'),
  // Waits, and then all at once
  croc: goBy('patient', 'distant'),
  // In no hurry, and hard to get at
  turtle: goBy('central', 'steady'),
};
