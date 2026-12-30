/**
 * Which of its addresses a phone gives to the others
 */

import { readOwnAddresses } from '../../../src/net/ownAddresses';

const wifi = (address: string) => ({ address, isHotspot: false });
const hotspot = (address: string) => ({ address, isHotspot: true });

describe('Own addresses', () => {
  it('should be the one on the Wi-Fi, as before', () => {
    expect(readOwnAddresses('192.168.1.7', '')).toEqual([wifi('192.168.1.7')]);
    const listed = 'wlan0 192.168.1.7 joined\nrmnet_data0 10.8.1.4 far\n';
    expect(readOwnAddresses('192.168.1.7', listed)).toEqual([wifi('192.168.1.7')]);
    // Some places give every phone an address of its own on the internet
    expect(readOwnAddresses('140.112.8.9', '')).toEqual([wifi('140.112.8.9')]);
    // On a cable, the phone does not count as being on a Wi-Fi
    expect(readOwnAddresses(null, 'eth0 192.168.1.9 joined\n')).toEqual([wifi('192.168.1.9')]);
  });

  it.each([
    ['Android 10 and earlier', 'wlan0 192.168.43.1 shared'],
    ['Android 11 and later', 'wlan1 192.168.187.203 shared'],
    ['a Samsung', 'swlan0 10.156.12.88 shared'],
    ['two bands', 'ap_br_wlan2 172.20.114.5 shared'],
  ])('should be the one of the hotspot on %s', (_, line) => {
    const [, address] = line.split(' ');
    const mobileData = 'rmnet_data0 10.8.1.4 far\n';
    expect(readOwnAddresses(null, `${mobileData}${line}\n`)).toEqual([hotspot(address)]);
    // Without mobile data, and while it is on a Wi-Fi itself
    expect(readOwnAddresses(null, `${line}\n`)).toEqual([hotspot(address)]);
    const both = `wlan0 192.168.1.7 joined\n${line}\n`;
    expect(readOwnAddresses('192.168.1.7', both)).toEqual([wifi('192.168.1.7'), hotspot(address)]);
  });

  it('should be none without a Wi-Fi and a hotspot', () => {
    const others = [
      'rmnet_data0 10.8.1.4 far', // Mobile data
      'rmnet_data1 10.9.1.4 shared', // For calls, or not told of yet
      'ccmni1 10.9.1.4 shared',
      'v4-rmnet_data0 192.0.0.4 shared',
      'tun0 10.0.0.2 far', // VPN
      'p2p-wlan0-0 192.168.49.1 shared', // Screen casting
      'wlan1 169.254.3.4 shared', // No address yet
      'something else entirely, with spaces',
    ];
    expect(readOwnAddresses(null, others.join('\n'))).toEqual([]);
    expect(readOwnAddresses(null, '')).toEqual([]);
  });

  it('should rather be the hotspot than a cable or Bluetooth that shares as well', () => {
    const listed = 'rndis0 192.168.42.129 shared\nap0 192.168.77.1 shared\n';
    expect(readOwnAddresses(null, listed)).toEqual([hotspot('192.168.77.1')]);
    expect(readOwnAddresses(null, 'rndis0 192.168.42.129 shared\n')).toEqual([
      hotspot('192.168.42.129'),
    ]);
  });
});
