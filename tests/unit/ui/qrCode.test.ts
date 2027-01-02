/**
 * The QR codes the app draws itself. What is expected here was made by another program (the Python
 * package qrcode), so a mistake in reading the standard would show.
 */

import { createHash } from 'crypto';
import { toQrCode } from '../../../src/ui/qrCode';

const LETTER_A = [
  '#######.#..#..#######',
  '#.....#.#####.#.....#',
  '#.###.#...#.#.#.###.#',
  '#.###.#.##.##.#.###.#',
  '#.###.#..###..#.###.#',
  '#.....#..#.##.#.....#',
  '#######.#.#.#.#######',
  '........##.##........',
  '#.##.###..###.#..#.##',
  '.#.##..#.#.####..#...',
  '##..###.##.#.....##.#',
  '#.##.#.....#..#####..',
  '#..####..#..#..#..#..',
  '........#.##..#..#..#',
  '#######.#..##..#.#...',
  '#.....#.##.....##.##.',
  '#.###.#..##.#####...#',
  '#.###.#.####..######.',
  '#.###.#.#.#.#.##.....',
  '#.....#...#..#.#..#.#',
  '#######.#....#..#....',
];
const toText = (code: boolean[][]) => code.map(row => row.map(dark => (dark ? '#' : '.')).join(''));
/** Of the rows, written with 1 for dark and 0 for light */
const fingerprint = (code: boolean[][]) =>
  createHash('sha256')
    .update(code.map(row => row.map(Number).join('')).join('\n'))
    .digest('hex');

describe('QR codes', () => {
  it('should be what the standard asks for', () => {
    expect(toText(toQrCode('A')!)).toEqual(LETTER_A);
  });

  it.each([
    [33, '192.168.1.23', 'a78b5e9e6aba3bc6436d086af30537972c64891f99d37cfc6d7464d7be67a2fc'],
    [
      37,
      '192.168.187.203,10.156.12.188',
      'e2e254f246f0dc6a72bffea4fbc10fd42b2eb1d714e22a34c6f011ffcd88ddc8',
    ],
  ])('should be %i wide for the room at %s', (size, where, expected) => {
    const code = toQrCode(`https://youchenjiang.github.io/TriCrown/join#${where}`)!;
    expect(code).toHaveLength(size);
    expect(fingerprint(code)).toBe(expected);
  });

  it('should be none for what does not fit or is not plain text', () => {
    expect(toQrCode('x'.repeat(106))).toHaveLength(41);
    expect(toQrCode('x'.repeat(107))).toBeNull();
    expect(toQrCode('房')).toBeNull();
  });
});
