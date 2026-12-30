/**
 * The Java code that opens and joins rooms on the phone, run on a computer. The phone itself is
 * replaced by stubs, so this shows what the code asks of Android and not what Android makes of it.
 */

import { execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const PACKAGE = 'com/asterinet/react/tcpsocket';
const installed = path.join(
  __dirname,
  '../../node_modules/react-native-tcp-socket/android/src/main/java',
  PACKAGE
);
const hasJava = spawnSync('javac', ['-version']).status === 0;
const isPatched = fs
  .readFileSync(path.join(installed, 'TcpSocketModule.java'), 'utf8')
  .includes('// Patched by');
const { patch } = require('../../scripts/patch-tcp-socket');
const stubs: { file: string; code: string }[] = require('./stubs');

(hasJava ? it : it.skip)(
  'should open a room whatever came before it',
  () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'rooms-'));
    try {
      const source = path.join(folder, 'source');
      const sources = path.join(source, PACKAGE);
      fs.mkdirSync(sources, { recursive: true });
      fs.readdirSync(installed)
        .filter(name => /^(KeystoreInfo|ResolvableOption|Tcp\w+)\.java$/.test(name))
        .filter(name => name !== 'TcpSocketPackage.java')
        .forEach(name => fs.copyFileSync(path.join(installed, name), path.join(sources, name)));
      if (!isPatched) patch(sources); // Installed without the scripts of the packages
      stubs.forEach(({ file, code }) => {
        fs.mkdirSync(path.dirname(path.join(source, file)), { recursive: true });
        fs.writeFileSync(path.join(source, file), code);
      });
      const files = fs
        .readdirSync(source, { recursive: true, encoding: 'utf8' })
        .filter(name => name.endsWith('.java'))
        .map(name => path.join(source, name));
      const built = path.join(folder, 'built');
      execFileSync(
        'javac',
        ['-nowarn', '-d', built, ...files, path.join(__dirname, 'Rooms.java')],
        {
          stdio: 'pipe',
        }
      );
      const said = execFileSync('java', ['-cp', built, 'Rooms'], {
        encoding: 'utf8',
        stdio: 'pipe',
      });
      expect(said.trim().split('\n')).toEqual([
        'again, with a guest of the last room still connected: open',
        expect.stringMatching(/^while another room is open: error .*Address already in use/),
        'after the app started anew: open',
        'its addresses are told: true',
        // On a Wi-Fi, over mobile data, and through a VPN; none on a computer without a network
        expect.stringMatching(/^joined with transport 1: (joined|none)$/),
        expect.stringMatching(/^joined with transport 0: (far|none)$/),
        expect.stringMatching(/^joined with transport 4: (far|none)$/),
        'tied to one network: false',
        'after a room was not found and the Wi-Fi came back: open',
      ]);
    } finally {
      fs.rmSync(folder, { recursive: true, force: true });
    }
  },
  60000
);
