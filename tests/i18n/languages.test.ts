/**
 * One language or many: the right one is picked, and nothing is left out of any
 */

import latest from '../../version.json';
import { findOpenGame } from '../../src/bots/games';
import { EXAMPLES, findExample } from '../../src/bots/examples';
import { findGame } from '../../src/games';
import { PERSONALITIES } from '../../src/games/tan-qi/personalities';
import { UNITS } from '../../src/games/tan-qi/units';
import {
  FIRST_LANGUAGE,
  LANGUAGES,
  getLanguage,
  pickLanguage,
  setLanguage,
  t,
} from '../../src/i18n';
import type { Translation } from '../../src/i18n';
import { zhHant } from '../../src/i18n/zhHant';
import { DISGUISED, findGaps } from '../helpers/translation';

/** Another language for as long as a test takes */
function add(tag: string, words: Translation): void {
  LANGUAGES[tag] = { name: tag, words };
}
afterEach(() => {
  delete LANGUAGES.xx;
  setLanguage(FIRST_LANGUAGE);
});

it('should have every word of every language, and what is new in this version', () => {
  const { news, newsIn } = latest as { news: string[]; newsIn?: Record<string, string[]> };
  const others = Object.entries(LANGUAGES).filter(([tag]) => tag !== FIRST_LANGUAGE);
  const gaps = others.flatMap(([tag, { words }]) => [
    ...findGaps(words).map(gap => `${tag}: ${gap}`),
    ...(newsIn?.[tag]?.length === news.length ? [] : [`${tag}: newsIn of version.json`]),
  ]);
  expect(gaps).toEqual([]);
});

it('should notice a word that is missing, unknown or something else', () => {
  expect(findGaps(DISGUISED)).toEqual([]);
  const { home, ...others } = DISGUISED;
  expect(findGaps(others)).toEqual(['home is missing']);
  expect(findGaps({ ...DISGUISED, home: { ...home, join: '' } })).toEqual(['home.join is missing']);
  const odd = { ...home, goOnWith: 'Go on', leave: 'Leave' } as unknown as typeof home;
  expect(findGaps({ ...DISGUISED, home: odd })).toEqual([
    'home.goOnWith is a string',
    'home.leave is not known',
  ]);
});

it('should show what a language lacks in the first one, down to a single word', () => {
  add('xx', { home: { join: 'Join' }, darkChess: { rules: { turn: { line: 'Turn or move' } } } });
  setLanguage('xx');
  expect(t.home.join).toBe('Join');
  expect(t.home.settings).toBe(zhHant.home.settings);
  expect(t.darkChess.rules.turn).toEqual({
    line: 'Turn or move',
    spoken: zhHant.darkChess.rules.turn.spoken,
  });
  expect(t.room).toEqual(zhHant.room);

  setLanguage('not-there');
  expect(getLanguage()).toBe(FIRST_LANGUAGE);
  expect(t.home.join).toBe(zhHant.home.join);
});

describe('pickLanguage', () => {
  const both = ['zh-Hant', 'en'];
  it.each([
    [['en-GB', 'zh-TW'], both, 'en'],
    [['fr-FR', 'en-US'], both, 'en'],
    [['zh_TW_#Hant'], both, 'zh-Hant'], // As Android says it
    [['zh-HK'], both, 'zh-Hant'],
    [['zh-TW-u-nu-hanidec'], both, 'zh-Hant'],
    // Better the other way of writing than another language
    [['zh-CN', 'en'], both, 'zh-Hant'],
    [['zh-CN'], ['zh-Hant', 'zh-Hans'], 'zh-Hans'],
    [['zh-Hans-HK'], ['zh-Hant', 'zh-Hans'], 'zh-Hans'],
    [['zh'], ['zh-Hant', 'zh-Hans'], 'zh-Hant'],
    [['pt-BR'], ['zh-Hant', 'pt-PT', 'pt-BR'], 'pt-BR'],
    [['pt-AO'], ['zh-Hant', 'pt-PT', 'pt-BR'], 'pt-PT'],
    [['fr'], both, 'zh-Hant'],
    [[], both, 'zh-Hant'],
  ])('should find for %j among %j', (wanted, known, picked) => {
    expect(pickLanguage(wanted, known)).toBe(picked);
  });
});

describe('What is saved and sent', () => {
  // The app of before wrote these, and phones that are not updated still read them
  it.each([
    ['three-luzhanqi', 'end', '奪下對手的軍旗', 'armyChess.endReasons.flag'],
    ['three-luzhanqi', 'end', '太久沒交戰，沒有人領先', 'armyChess.endReasons.level'],
    ['three-xiangqi', 'result', '將死對手', 'xiangqi.endReasons.checkmate'],
    ['three-xiangqi', 'result', '太久沒吃子', 'xiangqi.endReasons.quiet'],
  ])('should be read in the language of the app: %s, %s %s', (id, key, stored, path) => {
    const { engine } = findGame(id)!;
    const state = {
      ...(engine.start(2, Math.random) as object),
      [key]: { winner: 0, reason: stored },
    };
    expect(engine.result(state)).toEqual({ winner: 0, reason: stored });
    add('xx', DISGUISED);
    setLanguage('xx');
    expect(engine.result(state)).toEqual({ winner: 0, reason: `<${path}>` });
    // Something only a newer version knows
    const unknown = { winner: 1, reason: '?!' };
    expect(engine.result({ ...state, [key]: unknown })).toEqual(unknown);
  });

  it.each(['three-luzhanqi', 'three-xiangqi', 'three-checkers', 'three-reversi', 'tan-qi'])(
    'should be the same in every language: %s',
    id => {
      const game = findOpenGame(id)!;
      const play = () => {
        let state = game.start(2, () => 0.3);
        for (let i = 0; i < 60 && game.playersToAct(state).length > 0; i++) {
          const [player] = game.playersToAct(state);
          const actions = game.legalActions(state, player);
          state = game.apply(state, player, actions[(i * 7) % actions.length]);
        }
        return JSON.stringify(state);
      };
      const inChinese = play();
      add('xx', DISGUISED);
      setLanguage('xx');
      expect(play()).toBe(inChinese);
    }
  );

  it('should know an example again that was kept in another language', () => {
    const { code } = EXAMPLES[0];
    add('xx', DISGUISED);
    setLanguage('xx');
    expect(EXAMPLES[0].code).not.toBe(code);
    expect(findExample(code)?.id).toBe('random');
    expect(findExample(EXAMPLES[2].code)?.id).toBe('ahead');
    expect(findExample('function play() {}')).toBeUndefined();
  });
});

it('should keep the names in the lists of 彈棋 and on the screen together', () => {
  expect(PERSONALITIES.map(({ word }) => word)).toEqual(
    PERSONALITIES.map(({ id }) => zhHant.tanQi.personalities[id])
  );
  expect(UNITS.map(({ word }) => word)).toEqual(zhHant.tanQi.units.map(({ word }) => word));
});
