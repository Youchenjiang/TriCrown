/**
 * Writes public/sandbox.html: the page in which a pasted program plays. The web version opens it
 * in a frame that the browser treats as a stranger (src/bots/sandbox/host.ts).
 *
 * It is a page of its own because it may run what somebody typed, which the app's page may not,
 * and because only those who need it load it. Everything it runs is inside: the rules, the
 * computers and src/bots, put together with nothing but TypeScript. `npm run web` and
 * `npm run build:web` make it anew each time, so it is not kept in the repository.
 */

const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const ROOT = path.join(__dirname, '..');
const FOLDER = path.join(ROOT, 'src/bots/sandbox');
const TARGET = path.join(ROOT, 'public/sandbox.html');

const OPTIONS = {
  module: ts.ModuleKind.CommonJS,
  target: ts.ScriptTarget.ES2020,
  removeComments: true,
};

/** No connection at all; workers that are started in there inherit it */
const POLICY = [
  "default-src 'none'",
  "script-src 'unsafe-inline' blob:",
  'worker-src blob:',
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function resolve(from, name) {
  if (!name.startsWith('.')) throw new Error(`${from} needs ${name}, which cannot go in here`);
  const base = path.resolve(path.dirname(from), name);
  const found = ['.web.ts', '.ts', '/index.ts']
    .map(end => base + end)
    .find(file => fs.existsSync(file));
  if (!found) throw new Error(`${from} needs ${name}, which is not there or is a screen`);
  return found;
}

/**
 * What browsers fetch later, by its ending (src/games/learning.ts). Nothing can be fetched in here;
 * whoever starts a series hands it over.
 */
const LATER = /\brequire\("[^"]+\.ts"\)/g;

/** One script out of a file and everything it imports; types leave no trace */
function bundle(entry) {
  const numbers = new Map();
  const modules = [];
  const add = file => {
    if (numbers.has(file)) return numbers.get(file);
    const number = numbers.size;
    numbers.set(file, number);
    const source = fs.readFileSync(file, 'utf8');
    const { outputText } = ts.transpileModule(source, { compilerOptions: OPTIONS });
    modules[number] = outputText
      .replace(LATER, 'undefined')
      .replace(/\brequire\("([^"]+)"\)/g, (_, name) => `require(${add(resolve(file, name))})`);
    return number;
  };
  add(path.join(FOLDER, entry));
  const list = modules.map(text => `(exports,require)=>{${text}}`).join(',\n');
  return (
    `(()=>{"use strict";const modules=[${list}],known=[];` +
    'const require=n=>{if(!known[n]){known[n]={};modules[n](known[n],require)}return known[n]};' +
    'require(0)})();'
  );
}

/** Text for inside a script tag: a closing tag in it must not close anything */
const toScriptText = text => JSON.stringify(text).replace(/</g, '\\u003c');

function build() {
  const parts = {
    program: bundle('program.ts'),
    referee: bundle('referee.ts'),
    frame: bundle('frame.ts'),
  };
  const html = [
    '<!doctype html>',
    '<meta charset="utf-8" />',
    `<meta http-equiv="Content-Security-Policy" content="${POLICY}" />`,
    '<meta name="robots" content="noindex" />',
    `<script>const __PROGRAM__ = ${toScriptText(parts.program)};`,
    `const __REFEREE__ = ${toScriptText(parts.referee)};</script>`,
    `<script>${parts.frame.replace(/<\/script/gi, '<\\/script')}</script>`,
    '',
  ].join('\n');
  return { parts, html };
}

module.exports = { build };

if (require.main === module) fs.writeFileSync(TARGET, build().html);
