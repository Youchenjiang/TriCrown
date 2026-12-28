/**
 * Config plugin: tells Android that this is a game
 *
 * Android 16 turns and stretches every app on tablets and unfolded phones, also one made for
 * upright use only, unless it is a game.
 */

const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

module.exports = config =>
  withAndroidManifest(config, mod => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$['android:appCategory'] = 'game';
    return mod;
  });
