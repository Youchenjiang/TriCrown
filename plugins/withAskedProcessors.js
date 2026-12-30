/**
 * Config plugin: only the kinds of phone that the build asks for
 *
 * -PreactNativeArchitectures decides for what the build translates native code. With the
 * architecture that Expo SDK 51 uses, React Native does not apply it to what packages bring ready
 * made, so half of the install file was code for x86, and not even all that x86 needs to start.
 */

const { withAppBuildGradle } = require('expo/config-plugins');

const OPENING = /^([ \t]*)defaultConfig \{\n/m;

function askedProcessorsOnly(gradle) {
  if (!OPENING.test(gradle)) throw new Error('No defaultConfig in build.gradle');
  return gradle.replace(
    OPENING,
    (line, indent) =>
      `${line}${indent}    ndk { abiFilters(*findProperty('reactNativeArchitectures').split(',')) }\n`
  );
}

module.exports = config =>
  withAppBuildGradle(config, mod => {
    mod.modResults.contents = askedProcessorsOnly(mod.modResults.contents);
    return mod;
  });
module.exports.askedProcessorsOnly = askedProcessorsOnly;
