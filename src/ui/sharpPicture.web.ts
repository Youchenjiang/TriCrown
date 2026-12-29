/**
 * Which size of a picture to show in a browser: the smallest that has a dot for every dot of the
 * screen.
 *
 * Left alone, a picture is picked by how fine the screen is and not by how large it is drawn. On
 * an ordinary computer screen that is the smallest file, stretched to whatever size is asked for.
 */

import { ImageSourcePropType, PixelRatio } from 'react-native';
// @ts-expect-error It comes without types
import { getAssetByID } from 'react-native-web/dist/modules/AssetRegistry';

interface Asset {
  httpServerLocation: string;
  name: string;
  type: string;
  /** Of the smallest file */
  width: number;
  height: number;
  /** From small to large; 2 is the file with @2x in its name */
  scales: number[];
}

export function sharpPicture(picture: ImageSourcePropType, width: number): ImageSourcePropType {
  const asset: Asset | undefined = typeof picture === 'number' ? getAssetByID(picture) : undefined;
  if (!asset || asset.scales.length < 2) return picture;
  const needed = (width * PixelRatio.get()) / asset.width;
  const scale = asset.scales.find(size => size >= needed) ?? asset.scales[asset.scales.length - 1];
  const suffix = scale === 1 ? '' : `@${scale}x`;
  return {
    uri: `${asset.httpServerLocation}/${asset.name}${suffix}.${asset.type}`,
    width: asset.width,
    height: asset.height,
  };
}
