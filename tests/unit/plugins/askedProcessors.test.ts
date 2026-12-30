/**
 * Only the kinds of phone that the build asks for get into the install file
 */

const { askedProcessorsOnly } = require('../../../plugins/withAskedProcessors');

const buildGradle = `android {
    defaultConfig {
        versionCode 1
    }
}
`;

describe('only the kinds of phone that the build asks for', () => {
  it('leaves out the ready-made code for all others', () => {
    expect(askedProcessorsOnly(buildGradle)).toBe(`android {
    defaultConfig {
        ndk { abiFilters(*findProperty('reactNativeArchitectures').split(',')) }
        versionCode 1
    }
}
`);
  });

  it('stops when build.gradle looks different', () => {
    expect(() => askedProcessorsOnly('android {}')).toThrow('defaultConfig');
  });
});
