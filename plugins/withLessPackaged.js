/**
 * Config plugin: leaves out what packages bring along and the game never uses
 *
 * - Java code that nothing calls, and the pictures and texts that only such code shows (R8).
 * - Tables of Bouncy Castle and Commons Codec for encryption and for names that sound alike.
 * - Decoders for GIF and WebP, because every picture of the game is a PNG or a JPEG.
 *
 * A package that is only reached by name can lose something it needs, and that shows in a release
 * alone. So try the finished install file after adding or raising a package. What R8 has to keep
 * goes into KEEP.
 *
 * R8 does not join and shorten code here, as proguard-android-optimize.txt would have it. That
 * saves another 0.8 MB, but the app then closes on Android 6 as soon as it shows a picture.
 */

const fs = require('fs');
const path = require('path');
const { withDangerousMod, withGradleProperties } = require('expo/config-plugins');

const PROPERTIES = {
  'android.enableProguardInReleaseBuilds': 'true',
  'android.enableShrinkResourcesInReleaseBuilds': 'true',
  'android.packagingOptions.excludes':
    '/org/bouncycastle/**,/org/apache/commons/codec/language/**',
  'expo.gif.enabled': 'false',
  'expo.webp.enabled': 'false',
};

/** Rules for R8 beyond those that the packages bring themselves */
const KEEP = `
# From plugins/withLessPackaged.js
# Names stay as they are, so that a report of a crash can be read
-dontobfuscate
`;

/** What gradle.properties says, with these values in place of the old ones */
function setAll(properties, values) {
  const others = properties.filter(({ type, key }) => type !== 'property' || !(key in values));
  const own = Object.entries(values).map(([key, value]) => ({ type: 'property', key, value }));
  return [...others, ...own];
}

/** Without these names in it, build.gradle would not take any notice of the properties */
function checkNames(gradle) {
  for (const name of Object.keys(PROPERTIES)) {
    if (!gradle.includes(name.replace(/\.excludes$/, '.$prop'))) {
      throw new Error(`build.gradle does not know ${name}`);
    }
  }
}

const withRules = config =>
  withDangerousMod(config, [
    'android',
    mod => {
      const app = path.join(mod.modRequest.platformProjectRoot, 'app');
      checkNames(fs.readFileSync(path.join(app, 'build.gradle'), 'utf8'));
      fs.appendFileSync(path.join(app, 'proguard-rules.pro'), KEEP);
      return mod;
    },
  ]);

module.exports = config =>
  withGradleProperties(withRules(config), mod => {
    mod.modResults = setAll(mod.modResults, PROPERTIES);
    return mod;
  });
Object.assign(module.exports, { checkNames, setAll });
