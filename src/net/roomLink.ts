/**
 * The link in the QR code of a room: where the phones find it, and nothing else.
 *
 * Anybody can make such a code, so a link is only read when it is exactly one of ours, and it
 * never leads out of the network at hand.
 */

import { PRIVATE } from './ownAddresses';
import { ADDRESS } from './roomNumber';

/**
 * A web page, because the camera of some phones opens nothing else. Android hands it to the app
 * (see `intentFilters` in app.json); where it does not, public/join.html says how to go on. What
 * stands behind the # stays on the phone: a browser never sends it to the site.
 */
const PAGE = 'https://youchenjiang.github.io/TriCrown/join#';
/** One for the Wi-Fi, one for the hotspot */
const MOST = 2;
/** The page, and what its button opens. Some apps add something of their own behind a ?. */
const LINK =
  /^(?:https:\/\/youchenjiang\.github\.io\/TriCrown\/join(?:\?[\w=&%.~-]*)?#|tricrown:\/\/join\/)([\d.,]+)$/;

const isNearby = (address: string) => ADDRESS.test(address) && PRIVATE.test(address);

/** Null when other phones would not take it, as on the rare Wi-Fi with public addresses */
export function toRoomLink(addresses: string[]): string | null {
  const nearby = addresses.filter(isNearby).slice(0, MOST);
  return nearby.length > 0 ? PAGE + nearby.join() : null;
}

/** The addresses in a link, or null when it is not one of ours */
export function readRoomLink(link: string): string[] | null {
  const addresses = link.match(LINK)?.[1].split(',') ?? [];
  const isOurs = addresses.length > 0 && addresses.length <= MOST && addresses.every(isNearby);
  return isOurs ? [...new Set(addresses)] : null;
}
