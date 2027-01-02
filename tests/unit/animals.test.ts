import { findGame } from '../../src/games';
import { ANIMALS, charactersFor, drawAnimals } from '../../src/store/animals';
import { useBoardGames } from '../../src/store/boardGames';
import { playToText, showPlayTo, textToPlay } from '../../src/store/play';
import type { Player, Seat } from '../../src/store/seats';

const ID = 'tan-qi';
const game = findGame(ID)!;
const store = () => useBoardGames.getState();
const playNow = () => store().plays[ID];
const animalsOf = (play = playNow()) => play.characters!.map(one => one?.animal ?? null);
const sit = (...others: Seat[]) => {
  useBoardGames.setState({ others: { [ID]: others }, owns: {}, plays: {}, apart: null });
  store().sitDown(ID);
};
const lineUp = () => store().act(ID, 0, game.engine.legalActions(playNow().state, 0)[0]);

describe('The animals at a table', () => {
  it('should be different ones, and leave the known ones where they are', () => {
    for (let i = 0; i < 50; i++) {
      const drawn = drawAnimals([null, 'fox', undefined]);
      expect(drawn[1]).toBe('fox');
      expect(new Set(drawn).size).toBe(3);
      drawn.forEach(animal => expect(ANIMALS).toContain(animal));
    }
  });

  it('should only be the strong computers', () => {
    const seats: Player[] = ['you', 'easy', 'normal', 'hard', 'master'];
    const drawn = charactersFor(seats, ['tiger', 'fox', 'croc', 'turtle', 'tiger']);
    const nobody = undefined;
    expect(drawn.map(one => one?.animal)).toEqual([nobody, nobody, nobody, 'turtle', 'tiger']);
  });

  it('should stay the same from game to game, in another mood', () => {
    sit('hard', 'master');
    store().start(ID);
    const first = playNow();
    expect(animalsOf()).toEqual([null, ...store().animals[ID].slice(1)]);
    const moods = Array.from({ length: 5 }, () => {
      store().rematch(ID);
      expect(animalsOf()).toEqual(animalsOf(first));
      return playNow().characters![1]!.mood;
    });
    expect(new Set(moods).size).toBe(5);
  });

  it('should be others at another table now and then', () => {
    const seen = Array.from({ length: 60 }, () => {
      sit('master', 'empty');
      store().start(ID);
      expect(animalsOf()).toHaveLength(2);
      return animalsOf()[1];
    });
    expect(new Set(seen).size).toBe(4);
  });

  it('should be found again by whoever comes back to an unfinished game', () => {
    sit('empty', 'hard');
    store().start(ID);
    lineUp();
    const [, animal] = animalsOf();
    for (let i = 0; i < 10; i++) {
      store().sitDown(ID);
      expect(store().animals[ID][2]).toBe(animal);
    }
  });

  it('should be kept with the game, on this phone and on others', () => {
    sit('master', 'hard');
    store().start(ID);
    const text = playToText(game, playNow());
    expect(textToPlay(game, text, 1)!.characters).toEqual(playNow().characters);
    expect(showPlayTo(game, playNow(), 0).characters).toEqual(playNow().characters);
    // From before there were any, or from somebody who has others
    const { characters, ...old } = JSON.parse(text);
    expect(characters).toHaveLength(3);
    expect(textToPlay(game, JSON.stringify(old), 1)!.characters).toBeUndefined();
    const odd = { ...old, characters: [null, { animal: 'cat', mood: 1 }, 'fox'] };
    expect(textToPlay(game, JSON.stringify(odd), 1)!.characters).toEqual([null, null, null]);
  });

  it('should not change their minds after an undo', () => {
    sit('master', 'empty');
    store().start(ID);
    const { characters } = playNow();
    lineUp();
    store().undo(ID);
    expect(playNow().steps).toHaveLength(0);
    expect(playNow().characters).toEqual(characters);
  });

  it('should be the same one in every game with another phone', () => {
    sit('guest', 'master');
    const animal = store().animals[ID][2];
    const orders: Player[][] = [
      ['you', 'guest', 'master'],
      ['master', 'you', 'guest'],
      ['guest', 'master', 'you'],
    ];
    orders.forEach(seats => {
      store().startApart(ID, seats);
      expect(animalsOf(store().apart!.play)).toEqual(
        seats.map(seat => (seat === 'master' ? animal : null))
      );
    });
    store().endApart();
  });

  it('should not be in the other games', () => {
    useBoardGames.setState({ others: { 'three-checkers': ['hard', 'master'] } });
    store().sitDown('three-checkers');
    store().start('three-checkers');
    expect(store().animals['three-checkers']).toBeUndefined();
    expect(store().plays['three-checkers'].characters).toBeUndefined();
  });
});
