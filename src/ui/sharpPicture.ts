/**
 * Which size of a picture to show. A phone picks by itself, by how fine its screen is; only the
 * browser needs help, see sharpPicture.web.ts.
 */

import type { ImageSourcePropType } from 'react-native';

/** `width` is how wide it is drawn, in dp */
export const sharpPicture = (picture: ImageSourcePropType, _width: number): ImageSourcePropType =>
  picture;
