/**
 * What R8 and Gradle are told to leave out of the install file
 */

const { alsoShorten, checkNames, setAll } = require('../../../plugins/withLessPackaged');

describe('less of what packages bring along', () => {
  it('puts its values in place of the old ones', () => {
    const properties = [
      { type: 'comment', value: 'GIF' },
      { type: 'property', key: 'expo.gif.enabled', value: 'true' },
      { type: 'property', key: 'hermesEnabled', value: 'true' },
    ];
    expect(setAll(properties, { 'expo.gif.enabled': 'false', other: '1' })).toEqual([
      { type: 'comment', value: 'GIF' },
      { type: 'property', key: 'hermesEnabled', value: 'true' },
      { type: 'property', key: 'expo.gif.enabled', value: 'false' },
      { type: 'property', key: 'other', value: '1' },
    ]);
  });

  it('stops when build.gradle no longer reads one of them', () => {
    expect(() => checkNames('android {}')).toThrow('does not know');
  });

  it('lets R8 shorten the code, and stops when that is set in another way', () => {
    expect(alsoShorten('getDefaultProguardFile("proguard-android.txt")')).toBe(
      'getDefaultProguardFile("proguard-android-optimize.txt")'
    );
    expect(() => alsoShorten('android {}')).toThrow('No rules for R8');
  });
});
