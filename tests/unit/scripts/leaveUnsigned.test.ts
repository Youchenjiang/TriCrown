/**
 * A release never gets the public test key by itself
 */

const { leaveUnsigned } = require('../../../scripts/leave-unsigned');

const gradle = (release: string) => `android {
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
        release {
            // see https://reactnative.dev/docs/signed-apk-android.
${release}            minifyEnabled false
        }
    }
}
`;

describe('leaving a release unsigned', () => {
  it('takes the test key out of the release and leaves the rest alone', () => {
    const line = '            signingConfig signingConfigs.debug\n';
    expect(leaveUnsigned(gradle(line))).toBe(gradle(''));
  });

  it('stops when the test key is not where it was', () => {
    expect(() => leaveUnsigned(gradle(''))).toThrow('does not know');
    expect(() => leaveUnsigned('android {}')).toThrow('buildTypes');
  });

  it('stops when another key is named as well', () => {
    const lines =
      '            signingConfig signingConfigs.debug\n            signingConfig other\n';
    expect(() => leaveUnsigned(gradle(lines))).toThrow('does not know');
  });
});
