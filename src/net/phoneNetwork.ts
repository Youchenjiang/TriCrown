/**
 * The phone's own network. The only file that touches the native packages, so tests replace it.
 */

import * as ExpoNetwork from 'expo-network';
import { NativeModules } from 'react-native';
import TcpSocket from 'react-native-tcp-socket';
import { Network, createNetwork } from './network';
import { OwnAddress, readOwnAddresses } from './ownAddresses';

async function ownAddresses(): Promise<OwnAddress[]> {
  // Knows nothing of a hotspot: it says 0.0.0.0 on the phone that shares its connection
  const wifi = await ExpoNetwork.getIpAddressAsync().catch(() => null);
  let listed = '';
  try {
    // Added by scripts/patch-tcp-socket.js
    listed = (await NativeModules.TcpSockets?.getAddresses?.()) ?? '';
  } catch {
    // The Wi-Fi alone, then
  }
  return readOwnAddresses(wifi && wifi !== '0.0.0.0' ? wifi : null, listed);
}

export const phoneNetwork: Network | null = createNetwork(TcpSocket, ownAddresses, [
  // Also finds the phones on this one's hotspot
  {},
  // Android sends traffic over mobile data when the Wi-Fi has no internet, unless told otherwise
  { interface: 'wifi' },
]);
