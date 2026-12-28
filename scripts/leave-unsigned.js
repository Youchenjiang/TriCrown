/**
 * Run after "expo prebuild". Takes the test key out of the release build, so that Gradle makes an
 * unsigned file that no phone installs. Only scripts/sign-android.sh, with the owner's key, makes
 * it installable, and nothing can fall back to the test key without anybody noticing.
 */

const fs = require('fs');
const path = require('path');

const TEST_KEY = /^[ \t]*signingConfig[ =]+signingConfigs\.debug[ \t]*\n/m;

/** From the brace that opens a block to the one that closes it */
function blockAfter(text, opening, from = 0) {
  const found = opening.exec(text.slice(from));
  if (!found) throw new Error(`No ${opening} in build.gradle`);
  const start = from + found.index + found[0].length;
  let depth = 1;
  let end = start;
  while (depth > 0 && end < text.length) {
    if (text[end] === '{') depth += 1;
    if (text[end] === '}') depth -= 1;
    end += 1;
  }
  return { start, end };
}

function leaveUnsigned(gradle) {
  const types = blockAfter(gradle, /\bbuildTypes\s*\{/);
  const release = blockAfter(gradle, /\brelease\s*\{/, types.start);
  const before = gradle.slice(release.start, release.end);
  const after = before.replace(TEST_KEY, '');
  if (release.end > types.end || after === before || after.includes('signingConfig')) {
    throw new Error('build.gradle names the key of a release in a way this script does not know');
  }
  return gradle.slice(0, release.start) + after + gradle.slice(release.end);
}

module.exports = { leaveUnsigned };

if (require.main === module) {
  const file = path.join(__dirname, '..', 'android', 'app', 'build.gradle');
  fs.writeFileSync(file, leaveUnsigned(fs.readFileSync(file, 'utf8')));
}
