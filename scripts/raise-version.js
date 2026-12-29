/**
 * Raises the version everywhere at once, with what is new in it for the people who play:
 *
 *   node scripts/raise-version.js last
 *
 *   first   the whole app changes; only when its owner says so
 *   middle  one more game, or one more way to play, or phones that play together all have to update
 *   last    everything else: what is there already gets better, looks, colours, controls, how strong
 *           the computers are, and fixes
 *   1.8.1   exactly this one, to go back behind a number that only the web version ever had
 *
 * The rule is in docs/DEVELOPMENT.md. A number that has been published is never used again:
 * the ones in CHANGELOG.md are passed over.
 *
 * What is new is the list at the top of "Unreleased" in CHANGELOG.md, one to four lines. It is
 * shown in the settings and on the release page.
 */

const fs = require('fs');
const path = require('path');

const PLACES = ['first', 'middle', 'last'];
const MAX_LINE = 30;

const EXACT = /^\d+\.\d+\.\d+$/;

/** `used` says whether a number has been published before */
function raise(version, place, used = () => false) {
  if (EXACT.test(place)) {
    if (used(place)) throw new Error(`${place} has been published before`);
    return place;
  }
  const parts = version.split('.').map(Number);
  const index = PLACES.indexOf(place);
  if (index < 0) throw new Error(`Say which number: ${PLACES.join(', ')}, or 1.2.3`);
  const raised = parts.map((part, i) => (i < index ? part : i === index ? part + 1 : 0));
  // Two digits each in Android's own number
  if (raised.slice(1).some(part => part > 99)) throw new Error(`No room for ${raised.join('.')}`);
  const next = raised.join('.');
  return used(next) ? raise(next, place, used) : next;
}

/** The list right under a heading, without what comes after it */
function listUnder(changelog, heading) {
  const [, after] = changelog.split(heading);
  const list = [];
  for (const line of after.trimStart().split('\n')) {
    if (!line.startsWith('- ')) break;
    list.push(line.slice(2).trim());
  }
  return list;
}

function raiseVersion(root, place, today) {
  const file = name => path.join(root, name);
  const read = name => JSON.parse(fs.readFileSync(file(name), 'utf8'));
  const write = (name, data) => fs.writeFileSync(file(name), `${JSON.stringify(data, null, 2)}\n`);

  const changelog = fs.readFileSync(file('CHANGELOG.md'), 'utf8');
  const isUsed = number => changelog.includes(`\n## ${number} - `);
  const version = raise(read('version.json').version, place, isUsed);
  const heading = '## Unreleased\n';
  if (!changelog.includes(heading)) throw new Error('No "Unreleased" part in CHANGELOG.md');
  const news = listUnder(changelog, heading);
  if (news.length < 1 || news.length > 4) throw new Error('Say what is new in one to four lines');
  const long = news.find(line => [...line].length > MAX_LINE);
  if (long) throw new Error(`Longer than ${MAX_LINE} characters: ${long}`);

  write('version.json', { version, news });
  write('package.json', { ...read('package.json'), version });
  const lock = read('package-lock.json');
  lock.packages[''].version = version;
  write('package-lock.json', { ...lock, version });
  fs.writeFileSync(
    file('CHANGELOG.md'),
    changelog.replace(heading, () => `${heading}\n## ${version} - ${today}\n`)
  );
  return version;
}

module.exports = { raise, raiseVersion };

if (require.main === module) {
  const today = new Date().toISOString().slice(0, 10);
  console.log(raiseVersion(path.join(__dirname, '..'), process.argv[2], today));
}
