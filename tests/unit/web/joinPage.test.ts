/**
 * The page behind the QR code of a room, for phones that do not open the app by themselves
 */

import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import app from '../../../app.json';
import { readRoomLink, toRoomLink } from '../../../src/net/roomLink';

const html = readFileSync('public/join.html', 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)![1];

/** What the page shows when it is opened at this link */
function open(link: string, userAgent = 'Chrome') {
  const url = new URL(link);
  const ids = ['number', 'open', 'outside', 'line', 'room'];
  const parts = Object.fromEntries(
    ids.map(id => [id, { hidden: true, textContent: '', href: '' }])
  );
  const document = { getElementById: (id: string) => parts[id] };
  new Function('document', 'location', 'navigator', script)(document, url, { userAgent });
  return parts;
}

describe('The page behind a QR code', () => {
  it('should open the app at the same room', () => {
    const link = toRoomLink(['192.168.1.23', '10.1.2.77'])!;
    const { number, open: button, room, line } = open(link);
    expect(room.hidden).toBe(false);
    expect(number.textContent).toBe('23、77');
    expect(line.hidden).toBe(true);
    const [, where, extras] = button.href.match(/^intent:\/\/(.+?)#Intent;(.+);end$/)!;
    expect(readRoomLink(`tricrown://${where}`)).toEqual(['192.168.1.23', '10.1.2.77']);
    expect(extras.split(';')).toEqual([
      'scheme=tricrown',
      `package=${app.expo.android.package}`,
      expect.stringMatching(/^S\.browser_fallback_url=https%3A%2F%2F/),
    ]);
  });

  it('should offer a way out of LINE, which the app understands too', () => {
    const { line, outside } = open(toRoomLink(['192.168.1.23'])!, 'Mobile Safari Line/15.1.0');
    expect(line.hidden).toBe(false);
    expect(readRoomLink(outside.href)).toEqual(['192.168.1.23']);
  });

  it.each(['', '#', '#8.8.8.8', '#192.168.1.7,8.8.8.8', '#<b>1</b>', '#192.168.1.7;x'])(
    'should show no room for %j',
    hash => {
      const { room, open: button } = open(`https://youchenjiang.github.io/TriCrown/join${hash}`);
      expect(room.hidden).toBe(true);
      expect(button.href).toBe('');
    }
  );

  it('should allow its own script and nothing else', () => {
    const hash = createHash('sha256').update(script).digest('base64');
    expect(html).toContain(`script-src 'sha256-${hash}'`);
  });
});

describe('What Android opens with the app', () => {
  it('should be the link in the code and the one on the page, and not the web version', () => {
    const [page, button] = app.expo.android.intentFilters;
    expect(page.autoVerify).toBe(true);
    const [{ scheme, host, path }] = page.data as Record<string, string>[];
    expect(toRoomLink(['10.0.0.1'])).toBe(`${scheme}://${host}${path}#10.0.0.1`);
    expect(button.data).toEqual([{ scheme: 'tricrown', host: 'join' }]);
  });
});
