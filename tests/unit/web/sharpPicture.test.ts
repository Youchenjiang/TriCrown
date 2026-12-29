import { PixelRatio } from 'react-native';
// @ts-expect-error It comes without types
import { registerAsset } from 'react-native-web/dist/modules/AssetRegistry';
import { sharpPicture as onPhone } from '../../../src/ui/sharpPicture';
import { sharpPicture } from '../../../src/ui/sharpPicture.web';

const TITLE = { httpServerLocation: '/a', name: 'title', type: 'png', width: 280, height: 93 };
const title: number = registerAsset({ ...TITLE, scales: [1, 2, 3, 4] });
const single: number = registerAsset({ ...TITLE, scales: [1] });

const fileAt = (width: number, dots: number) => {
  jest.spyOn(PixelRatio, 'get').mockReturnValue(dots);
  return (sharpPicture(title, width) as { uri: string }).uri;
};

describe('Pictures in a browser', () => {
  afterEach(() => jest.restoreAllMocks());

  it('has a dot for every dot of the screen, whatever size it is drawn at', () => {
    expect(fileAt(420, 1)).toBe('/a/title@2x.png');
    expect(fileAt(420, 1.25)).toBe('/a/title@2x.png');
    expect(fileAt(420, 1.5)).toBe('/a/title@3x.png');
    expect(fileAt(420, 2)).toBe('/a/title@3x.png');
  });

  it('is no larger than it has to be', () => {
    expect(fileAt(280, 1)).toBe('/a/title.png');
    expect(fileAt(200, 1.25)).toBe('/a/title.png');
    expect(fileAt(280, 3)).toBe('/a/title@3x.png');
  });

  it('takes the largest where none is large enough', () => {
    expect(fileAt(420, 4)).toBe('/a/title@4x.png');
  });

  it('leaves a picture alone that comes in one size', () => {
    expect(sharpPicture(single, 900)).toBe(single);
  });

  it('leaves the choice to the phone in the app', () => {
    expect(onPhone(title, 420)).toBe(title);
  });
});
