/**
 * The link in the QR code of a room. Anybody can make such a code, so nothing else may get through.
 */

import { readRoomLink, toRoomLink } from '../../../src/net/roomLink';
import { nearestFirst } from '../../../src/net/roomNumber';

const PAGE = 'https://youchenjiang.github.io/TriCrown/join';

describe('The link of a room', () => {
  it.each([[['192.168.1.23']], [['10.0.0.255']], [['172.20.10.1']], [['192.168.1.7', '10.1.2.3']]])(
    'should lead back to %s',
    addresses => expect(readRoomLink(toRoomLink(addresses)!)).toEqual(addresses)
  );

  it('should keep where the room is behind the #, which no site gets to see', () => {
    expect(toRoomLink(['192.168.1.7', '10.1.2.3'])).toBe(`${PAGE}#192.168.1.7,10.1.2.3`);
  });

  it('should leave out what other phones would not take', () => {
    expect(toRoomLink([])).toBeNull();
    expect(toRoomLink(['140.115.8.9'])).toBeNull();
    expect(toRoomLink(['140.115.8.9', '192.168.43.1'])).toBe(`${PAGE}#192.168.43.1`);
  });

  it('should also be read from the button of the page, and with what other apps add', () => {
    expect(readRoomLink('tricrown://join/192.168.1.7,10.1.2.3')).toEqual([
      '192.168.1.7',
      '10.1.2.3',
    ]);
    expect(readRoomLink(`${PAGE}?openExternalBrowser=1#192.168.1.7`)).toEqual(['192.168.1.7']);
    expect(readRoomLink(`${PAGE}#192.168.1.7,192.168.1.7`)).toEqual(['192.168.1.7']);
  });

  it.each([
    '',
    PAGE,
    `${PAGE}#`,
    `${PAGE}#23`,
    `${PAGE}#8.8.8.8`, // Out on the internet
    `${PAGE}#192.168.1.7,8.8.8.8`,
    `${PAGE}#127.0.0.1`,
    `${PAGE}#169.254.1.1`,
    `${PAGE}#172.32.0.1`,
    `${PAGE}#192.168.1.256`,
    `${PAGE}#192.168.1.7:80`,
    `${PAGE}#192.168.1.7/x`,
    `${PAGE}#192.168.1.7\n`,
    `${PAGE}#192.168.1.7,`,
    `${PAGE}#192.168.1.7,192.168.1.8,192.168.1.9`,
    `${PAGE}#evil.example`,
    `${PAGE}/../x#192.168.1.7`,
    'http://youchenjiang.github.io/TriCrown/join#192.168.1.7',
    'https://youchenjiang.github.io.evil.example/TriCrown/join#192.168.1.7',
    'https://youchenjiang.github.io/TriCrown/#192.168.1.7',
    'tricrown://join/8.8.8.8',
    'tricrown://open/192.168.1.7',
    ` ${PAGE}#192.168.1.7`,
  ])('should refuse %j', link => expect(readRoomLink(link)).toBeNull());
});

describe('A room with two addresses', () => {
  it('should be looked for first on the network this phone is on', () => {
    const both = ['192.168.1.7', '192.168.90.61'];
    expect(nearestFirst(both, ['192.168.90.144'])).toEqual(['192.168.90.61', '192.168.1.7']);
    expect(nearestFirst(both, ['192.168.1.9'])).toEqual(both);
    expect(nearestFirst(both, [])).toEqual(both);
  });
});
