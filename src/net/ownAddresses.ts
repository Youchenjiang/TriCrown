/**
 * Where others reach this phone. The Wi-Fi it is on is one way; the phones that go online through
 * its hotspot are on a network of their own, which it is at the head of.
 */

export interface OwnAddress {
  address: string;
  /** For the phones on this one's hotspot, and not for those on the same Wi-Fi */
  isHotspot: boolean;
}

/** Parts of the system that look like a hotspot: mobile data, VPN, screen casting, built-in Linux */
const NOT_A_HOTSPOT =
  /^(rmnet|r_rmnet|ccmni|ccinet|pdp|wwan|seth|clat|v4-|tun|ppp|ipsec|p2p|dummy|avf|vmtap)/;
/** A cable or Bluetooth can share the connection too, but the hotspot is what people mean */
const LIKELY_NOT_WIFI = /^(rndis|usb|ncm|bt|eth)/;
/** The ones a phone gives out. It differs by phone and version, and can change every time. */
export const PRIVATE = /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))\./;

/**
 * The address on the Wi-Fi first, then the one on the hotspot; none when there is neither.
 *
 * `wifi` is what the phone gives as its address on the Wi-Fi, `listed` what `getAddresses` in
 * scripts/patch-tcp-socket.js tells: the name of a connection, its address, and whether the phone
 * joined a network with it.
 */
export function readOwnAddresses(wifi: string | null, listed: string): OwnAddress[] {
  const connections = listed
    .split('\n')
    .map(line => line.split(' '))
    .filter(parts => parts.length === 3)
    .map(([name, address, kind]) => ({ name, address, kind }));
  const joined = wifi ?? connections.find(({ kind }) => kind === 'joined')?.address;
  const shared = connections.filter(
    ({ name, address, kind }) =>
      kind === 'shared' && address !== joined && PRIVATE.test(address) && !NOT_A_HOTSPOT.test(name)
  );
  const hotspot = shared.find(({ name }) => !LIKELY_NOT_WIFI.test(name)) ?? shared[0];
  return [
    ...(joined ? [{ address: joined, isHotspot: false }] : []),
    ...(hotspot ? [{ address: hotspot.address, isHotspot: true }] : []),
  ];
}
