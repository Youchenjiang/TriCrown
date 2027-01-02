/**
 * Room numbers: phones on one Wi-Fi nearly always differ only in the last part of their address,
 * so that part is all people need to pass on. The same goes for a hotspot and the phones on it. The
 * whole address works too.
 */

const PART = '(25[0-5]|2[0-4]\\d|1?\\d?\\d)';
export const ADDRESS = new RegExp(`^${PART}(\\.${PART}){3}$`);

/** 「23」 for 192.168.1.23 */
export const toRoomNumber = (address: string): string =>
  address.slice(address.lastIndexOf('.') + 1);

/**
 * The address meant by what was typed, or null when it cannot be one. A number alone needs the
 * address of this phone, which is null while it has none.
 */
export function toAddress(typed: string, ownAddress: string | null): string | null {
  const text = typed.trim();
  const address = text.includes('.')
    ? text
    : ownAddress && `${ownAddress.slice(0, ownAddress.lastIndexOf('.'))}.${text}`;
  return address && ADDRESS.test(address) ? address : null;
}

/** The same for a phone with several addresses: a number may be meant for the network of each */
export const toAddresses = (typed: string, own: string[]): string[] => {
  const meant = (own.length > 0 ? own : [null]).map(address => toAddress(typed, address));
  return [...new Set(meant)].filter((address): address is string => address !== null);
};

/** The ones on a network this phone is on first, so that nobody waits for the other to fail */
export const nearestFirst = (addresses: string[], own: string[]): string[] => {
  const networkOf = (address: string) => address.slice(0, address.lastIndexOf('.'));
  const near = new Set(own.map(networkOf));
  const isFar = (address: string) => Number(!near.has(networkOf(address)));
  return [...addresses].sort((a, b) => isFar(a) - isFar(b));
};
