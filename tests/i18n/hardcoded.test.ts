/**
 * Whatever people read belongs in src/i18n, where it can be translated. This goes through the
 * code of the app and finds every Chinese text that stands anywhere else.
 */

import { readFileSync, readdirSync } from 'fs';
import { join, relative } from 'path';
import ts from 'typescript';
import { CHINESE } from '../helpers/translation';

const ROOT = join(__dirname, '../..');

/** Characters that are printed on pieces, which is the same in every language */
const PIECES = /^[帥仕相俥傌炮兵將士象馬車包卒王砲]+$/;

/** What may stay where it is, and why */
const ALLOWED: Record<string, { why: string; texts: RegExp }> = {
  'src/core/GameModes.ts': {
    why: 'names of sides nobody sees, but part of every saved and sent game',
    texts: /^(紅方|黑方|將軍軍|紅方輔臣|黑方輔臣)$/,
  },
  'src/games/three-luzhanqi/engine.ts': {
    why: 'part of every saved and sent game; what is shown is looked up from it',
    texts: /^(其他軍隊都倒了|奪下對手的軍旗|對手沒有棋能走|太久沒交戰，(吃最多的贏|沒有人領先))$/,
  },
  'src/games/three-xiangqi/engine.ts': {
    why: 'part of every saved and sent game; what is shown is looked up from it',
    texts: /^(將死對手|對手無路可走|同樣的局面出現三次|太久沒吃子)$/,
  },
  'src/games/three-luzhanqi/pieces.ts': {
    why: 'printed on the pieces',
    texts: /^([司軍師旅團營連排][令長]|工兵|炸彈|地雷|軍旗)$/,
  },
  'src/games/three-luzhanqi/ArmyPiece.tsx': { why: 'on the back of pieces', texts: /^[綠紅黑]$/ },
  'src/games/tan-qi/units.ts': { why: 'how teams are written', texts: /^騎$/ },
  'src/games/tan-qi/personalities.ts': {
    why: 'teams, and names for whoever reads the code; the ones people see go by the id',
    texts: /^(\d+[將騎象車卒] ?){5}$|^(愛進攻|躲中間|穩重派|愛飛車|撿便宜)$/,
  },
  'src/bots/openGame.ts': { why: 'spaces in a drawing', texts: /^　$/ },
  'src/bots/games/armyChess.ts': { why: 'part of a drawing', texts: /^？$/ },
  'src/bots/games/checkers.ts': { why: 'part of a drawing', texts: /^．$/ },
  'src/bots/games/darkChess.ts': { why: 'part of a drawing', texts: /^[．？]+$/ },
  'src/bots/games/reversi.ts': { why: 'part of a drawing', texts: /^．$/ },
  'src/bots/games/xiangqi.ts': { why: 'part of a drawing', texts: /^(．．|[ａ-ｉ　 ]+)$/ },
  'src/i18n/languages.ts': { why: 'what a language calls itself', texts: /^繁體中文$/ },
};
/** The languages themselves, and the program for computers, which is not in the app */
const LEFT_OUT = /^src\/(i18n\/[^/]+|bots\/node)\//;

function filesIn(folder: string): string[] {
  return readdirSync(join(ROOT, folder), { withFileTypes: true }).flatMap(entry => {
    const path = `${folder}/${entry.name}`;
    return entry.isDirectory() ? filesIn(path) : /\.tsx?$/.test(path) ? [path] : [];
  });
}

const parse = (path: string, source: string) =>
  ts.createSourceFile(path, source, ts.ScriptTarget.ES2020, true, ts.ScriptKind.TSX);
const lineOf = (node: ts.Node) =>
  node.getSourceFile().getLineAndCharacterOfPosition(node.getStart()).line + 1;

/** Words that are read while the app loads, which would stay in the language of that moment */
function findFrozen(path: string, source: string): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isFunctionLike(node) || ts.isTypeNode(node)) return;
    if (ts.isPropertyAccessExpression(node) && node.expression.getText() === 't') {
      found.push(`${path}:${lineOf(node)} ${node.getText()}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(parse(path, source));
  return found;
}

/** Every piece of text in a file that is not a comment, with its line */
function textsIn(path: string, source: string): { text: string; line: number }[] {
  const texts: { text: string; line: number }[] = [];
  const visit = (node: ts.Node) => {
    // Names of keys, such as { 帥: 1 }, count too; template texts come in parts
    if (
      ts.isStringLiteralLike(node) ||
      ts.isJsxText(node) ||
      ts.isIdentifier(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddleOrTemplateTail(node) ||
      ts.isRegularExpressionLiteral(node)
    ) {
      const line = lineOf(node);
      texts.push({ text: ts.isJsxText(node) ? node.text.trim() : node.text, line });
    }
    ts.forEachChild(node, visit);
  };
  visit(parse(path, source));
  return texts;
}

const findHardCoded = (path: string, source: string) =>
  textsIn(path, source)
    .filter(({ text }) => CHINESE.test(text) && !PIECES.test(text))
    .filter(({ text }) => !ALLOWED[path]?.texts.test(text))
    .map(({ text, line }) => `${path}:${line} ${text}`);

it('should find Chinese however it is written, and leave comments and pieces alone', () => {
  const source = `
    // 註解
    /** 說明 */
    const a = '開始';
    const b = \`再 \${n} 步\`;
    const c = <Text label="關閉">再玩{' '}一局</Text>;
    const d = /^電腦/;
    const e = parts.join('，');
    const f = <Disc glyph="俥" />;
    const g = { 紅: 1 };
  `;
  expect(findHardCoded('x.tsx', source).map(found => found.replace('x.tsx:', ''))).toEqual([
    '4 開始',
    '5 再 ',
    '5  步',
    '6 關閉',
    '6 再玩',
    '6 一局',
    '7 /^電腦/',
    '8 ，',
    '10 紅',
  ]);
});

const FILES = ['App.tsx', 'App.web.tsx', ...filesIn('src')].filter(path => !LEFT_OUT.test(path));

it('should find no Chinese in the app outside of the words of its languages', () => {
  expect(FILES.length).toBeGreaterThan(150);
  const found = FILES.flatMap(path => findHardCoded(path, readFileSync(join(ROOT, path), 'utf8')));
  // Move these to src/i18n/zhHant and read them with t: docs/TRANSLATING.md
  expect(found).toEqual([]);
});

it('should read every word when it is shown, not while the app loads', () => {
  const source = `
    const LABELS = { on: t.common.on };
    const label = () => t.common.on;
    const words = { get off() { return t.common.off; } };
    type Key = keyof typeof t.common;
  `;
  expect(findFrozen('x.ts', source)).toEqual(['x.ts:2 t.common']);
  const all = FILES.flatMap(path => findFrozen(path, readFileSync(join(ROOT, path), 'utf8')));
  expect(all).toEqual([]);
});

it('should not allow for files that are gone', () => {
  const known = FILES.map(path => relative('.', path));
  expect(Object.keys(ALLOWED).filter(path => !known.includes(path))).toEqual([]);
});
