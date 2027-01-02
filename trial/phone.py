import sqlite3, subprocess, sys, time, re, os, json, base64, threading, traceback
import xml.etree.ElementTree as ET
api, kind, what = sys.argv[1:4]; parts = sys.argv[4:]
ARM = os.environ['ARM']; ABI = f'--abi {ARM}' if what.endswith('arm') else ''
SDK = os.environ['ANDROID_HOME']; APP = 'com.youchenjiang.tricrown'
os.environ['PATH'] = f'{SDK}/platform-tools:' + os.environ['PATH']
os.environ['ANDROID_AVD_HOME'] = os.path.abspath('avd'); os.makedirs('avd', exist_ok=True)
notes = []
def note(t): notes.append(t); print('##', t, flush=True)
def sh(c, **k): return subprocess.run(c, shell=True, text=True, capture_output=True, **k)
def adb(c, t=60): return sh(f'adb {c}', timeout=t).stdout.replace('\r', '').strip()
sh("echo 'KERNEL==\"kvm\", GROUP=\"kvm\", MODE=\"0666\", OPTIONS+=\"static_node=kvm\"' | sudo tee /etc/udev/rules.d/99-kvm.rules; sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm")
bins = f'{SDK}/cmdline-tools/latest/bin'; img = f'system-images;android-{api};{kind};x86_64'
for _ in range(3):
    r = sh(f'"{bins}/sdkmanager" --install emulator platform-tools "{img}" < /dev/null')
    if not r.returncode: break
if r.returncode: print(r.stdout[-1500:], r.stderr[-1500:]); note('no image'); sys.exit(1)
sh(f'echo no | "{bins}/avdmanager" create avd -n t -k "{img}" -d pixel_6')
subprocess.Popen(f'"{SDK}/emulator/emulator" -avd t -no-window -no-audio -no-boot-anim -no-snapshot -partition-size 4096 -memory 3072 -gpu swiftshader_indirect > emu.log 2>&1', shell=True)
adb("wait-for-device shell 'while [ \"$(getprop sys.boot_completed)\" != 1 ]; do sleep 1; done'", 400); time.sleep(10)
adb('root'); time.sleep(3); adb('wait-for-device')
for _ in range(60):
    if 'package:android' in adb('shell pm path android') or 'package:' in adb('shell pm path android'): break
    time.sleep(2)
adb('shell wm size 540x1200'); adb('shell wm density 210'); adb('shell settings put global window_animation_scale 0')
adb('shell settings put secure immersive_mode_confirmations confirmed')
adb('shell settings put secure navigation_mode 2') if int(api) >= 33 else None

def tree():
    for _ in range(6):
        adb('shell rm -f /sdcard/w.xml'); adb('shell uiautomator dump /sdcard/w.xml', 40)
        x = adb('exec-out cat /sdcard/w.xml')
        if x.startswith('<?xml'):
            try: return ET.fromstring(x)
            except ET.ParseError: pass
        time.sleep(1)
    return None
def words():
    t = tree()
    return [] if t is None else [(n.get('text') or '', n.get('content-desc') or '', n.get('resource-id') or '', [*map(int, re.findall(r'\d+', n.get('bounds')))]) for n in t.iter('node')]
def find(what, exact=True):
    for text, desc, rid, b in words():
        if what in (text, desc, rid) or (not exact and (what in text or what in desc)): return b
def tap(what, exact=True, tries=8, need=True):
    for _ in range(tries):
        b = find(what, exact)
        if b:
            adb(f'shell input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(1.5); return True
        time.sleep(1)
    if need: print([w[:3] for w in words() if any(w[:3])]); raise RuntimeError(f'not on the screen: {what}')
    return False
def see(what, exact=False, tries=12):
    for _ in range(tries):
        if find(what, exact): return True
        time.sleep(1)
    return False
def picture(name):
    png = subprocess.run('adb exec-out screencap -p', shell=True, capture_output=True).stdout
    print(f'PICTURE {api}-{what}-{name}'); print(base64.b64encode(png).decode()); print('ENDPICTURE', flush=True)
def start():
    adb(f'shell monkey -p {APP} -c android.intent.category.LAUNCHER 1'); time.sleep(12)
    if '16k' in kind and find('16 KB', False): note('Android says: not made for 16 KB pages'); tap('android:id/button1', need=False)
def stop(): adb(f'shell am force-stop {APP}'); time.sleep(1)
def crashes():
    log = adb('logcat -d', 90); bad = re.findall(r'.*(?:FATAL EXCEPTION|Fatal signal|ClassNotFound|NoSuchMethodError|NoSuchFieldError|NoClassDefFound|Could not (?:load|play)).*', log)
    print('\n'.join(bad[:20])); js = [l for l in log.splitlines() if 'ReactNativeJS' in l][:15]; print('JS', js)
    return f"{len(re.findall('FATAL EXCEPTION|Fatal signal', log))}, sound warnings {len(re.findall('Could not (?:load|play)', log))}"
def saved():
    """Everything the app keeps: settings, games, records"""
    sh('rm -rf db'); sh(f'adb pull /data/data/{APP}/databases db')
    rows = dict(sqlite3.connect('db/RKStorage').execute('select key, value from catalystLocalStorage'))
    print({k: v[:300] for k, v in rows.items()}); return rows
def noises():
    uid = re.search(r'(?:userId|appId)=(\d+)', adb(f'shell dumpsys package {APP}')).group(1)
    a = adb('shell dumpsys audio'); players = [l for l in a.splitlines() if f'u/pid:{uid}/' in l or f'uid:{uid}' in l]
    v = adb('shell dumpsys vibrator_manager') or adb('shell dumpsys vibrator')
    print('\n'.join(players[-12:])); tracks = len(re.findall(r'AudioTrack|AudioFlinger.*track', adb('logcat -d', 90)))
    return f"sound players {len(players)}, vibrations {sum(APP in l or f'uid={uid}' in l for l in v.splitlines())}, track lines {tracks}"
def room_on_phone():
    d = adb(f'shell pm path {APP}').split('package:')[-1].rsplit('/', 1)[0]
    adb(f'shell cmd package compile -m speed-profile -f {APP}', 200)
    out = {}
    for l in adb(f'shell du -k {d}').splitlines():
        n, p = l.split(None, 1); out[p.replace(d, '') or '/'] = int(n)
    print(out); return f"{out['/']/1024:.1f} MB in all, libraries {out.get('/lib', 0)/1024:.1f}, compiled {out.get('/oat', 0)/1024:.1f}"
def pieces():
    print([d or t for t, d, r, b in words() if r.startswith('cell-')]); return [d or t for t, d, r, b in words() if r.startswith('cell-')]
def install(f, extra=''):
    r = sh(f'adb install -r {extra} {f}', timeout=200); return 'ok' if 'Success' in r.stdout else 'REFUSED ' + (r.stdout + r.stderr)[-200:]
def play_some():
    """A few turns against the computers, by tapping cells that are still face down"""
    for i in (0, 9, 18, 27, 5):
        b = find(f'cell-{i}')
        if b: adb(f'shell input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}')
        time.sleep(6)

note('processors ' + adb('shell getprop ro.product.cpu.abilist'))

def sizes():
    for name, f in (('1.9.5', 'old195.apk'), ('step 1', 'step1.apk'), ('step 2', 'new.apk')):
        note(f"{name}: {install(f, f'--abi {ARM}')}"); start(); note(f'{name} takes {room_on_phone()}'); stop(); adb(f'uninstall {APP}')

def upgrade():
    for name, f in (('1.9.6', 'old196.apk'), ('1.8.1', 'old181.apk')):
        note(f'{name}: ' + install(f, f'--abi {ARM}')); start()
        if not see('暗棋'): picture('old-start'); stop(); adb(f'uninstall {APP}'); note(f'{name} does not start here'); continue
        tap('設定'); tap('棋子記號', exact=False, need=False); tap('快', need=False); tap('完成')
        if name == '1.9.6':
            tap('黑白棋'); tap('你', tries=2, need=False) or tap('你', exact=False); tap('普通', exact=False); picture('old-watch'); tap('看電腦下'); tap('開始玩', tries=2, need=False)
            note(f"a watched game ends: {see('再', tries=80)}"); picture('old-ended')
            stop(); start()
        sit('困難'); tap('開始'); tap('開始玩', need=False); tap('開戰'); time.sleep(10); picture('old-flick'); tap('選單')
        tap('暗棋'); tap('新的一局', tries=1, need=False); tap('開始'); tap('開始玩', need=False); play_some(); time.sleep(8)
        picture('old-game'); tap('選單'); time.sleep(3); stop(); had = saved()
        note(f'update over {name}: ' + install('new.apk', ABI)); has = saved(); note(f'kept over the update: {has == had} ({len(had)} entries)')
        adb('logcat -c'); start(); picture('after-update-home')
        tap('歷史對局'); time.sleep(2); picture('after-update-past'); stop(); start()
        tap('繼續暗棋', exact=False); time.sleep(3); tap('開始玩', tries=2, need=False); picture('after-update-game'); note(f'game goes on: {len(pieces())} cells')
        tap('選單'); tap('彈棋'); tap('繼續'); time.sleep(6); picture('after-update-flick'); note('the old 彈棋 goes on: ' + ' '.join(d for t, d, r, b in words() if '剩' in d))
        tap('選單'); sit('大師'); tap('新的一局', tries=2, need=False); tap('重新開始', tries=3, need=False); tap('開始玩', tries=2, need=False); tap('開戰', need=False); time.sleep(8); note('new animals: ' + who()); picture('after-update-animals')
        tap('選單'); tap('設定'); picture('after-update-settings'); stop(); now = saved()
        note(f'entries lost after playing on: {sorted(set(had) - set(now))} crashes {crashes()}'); adb(f'uninstall {APP}')

def who(): return ' '.join(w for w in ('老虎', '狐狸', '鱷魚', '烏龜', '虎王', '狐仙', '鱷霸', '龜爺') if find(w, False))
def sit(level):
    tap('彈棋'); tap('左邊：', exact=False); tap('電腦' + level)

def animals():
    note('new app alone: ' + install('new.apk', ABI)); adb('logcat -c'); start()
    sit('大師'); tap('右邊：', exact=False); tap('電腦困難'); first = who(); note('seats: ' + first); picture('animal-seats')
    tap('開始'); tap('開始玩', tries=4, need=False); tap('開戰'); time.sleep(12); note(f'in the game the same: {who() == first}'); picture('animal-game')
    for i in range(6):
        b = None
        for x, y in ((178, 785), (205, 765), (268, 815), (310, 795)): adb(f'shell input swipe {x} {y} {x} {y+150} 500'); time.sleep(.4)
        time.sleep(7)
    picture('animal-later'); note('later: ' + ' '.join(t for t, d, r, b in words() if '輪' in t or t.startswith('剩'))); tap('選單'); stop(); start(); tap('繼續彈棋', exact=False); time.sleep(4); note(f'after a restart the same: {who() == first}'); picture('animal-restart')
    tap('選單'); tap('彈棋'); note(f'at the table the same: {who() == first}'); note(f'crashes {crashes()}'); stop()

def fresh():
    note('new app alone: ' + install('new.apk', ABI)); adb('logcat -c'); start()
    note(f'starts: {see("暗棋")}'); picture('home')
    tap('設定'); picture('settings'); tap('完成'); note(noises())
    tap('暗棋'); picture('table'); tap('開始'); tap('開始玩', need=False); play_some(); picture('game'); note(noises())
    before = pieces(); tap('選單'); stop(); start(); tap('繼續暗棋', exact=False); time.sleep(3); after = pieces()
    note(f'game kept over a restart: {len(after) > 30 and sum(a != b for a, b in zip(before, after)) <= 1} ({len(before)} and {len(after)}, {sum(a != b for a, b in zip(before, after))} differ)')
    tap('選單')
    for name in ('象棋', '軍棋', '跳棋', '黑白棋'):
        tap(name); tap('新的一局', tries=1, need=False); tap('開始'); tap('開始玩', tries=4, need=False); time.sleep(3); picture(name); tap('選單')
    tap('彈棋'); tap('開始'); tap('開始玩', tries=4, need=False); time.sleep(3); picture('flick')
    tap('開戰'); time.sleep(4); adb('shell settings put system accelerometer_rotation 0'); adb('shell settings put system user_rotation 1'); time.sleep(6); picture('flick-sideways')
    note('sideways: ' + adb("shell dumpsys window displays | grep -m1 -o 'cur=[0-9x]*'"))
    adb('shell settings put system user_rotation 0'); time.sleep(5); picture('flick-upright-again')
    note(f'crashes {crashes()}'); stop()

class Node:
    """The other phone: the real room and stores, in Node"""
    def __init__(self, **env):
        self.p = subprocess.Popen(['node', 'tests/lan/player.js'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env={**os.environ, **env}); self.last = {}; self.log = []
        threading.Thread(target=self.read, daemon=True).start(); time.sleep(6)
    def read(self):
        for line in self.p.stdout:
            try: d = json.loads(line)
            except ValueError: self.log.append(line); continue
            if 'online' in d: self.last = d
    def tell(self, **o): self.p.stdin.write(json.dumps(o) + '\n'); self.p.stdin.flush()
    def stage(self): return (self.last.get('online') or {}).get('stage')
    def turn(self): return ((self.last.get('game') or {}).get('match') or {}).get('turnCount')
    def end(self): self.p.kill()

def rooms():
    # The emulated phone finds this computer at 10.0.2.2, and is itself 10.0.2.15 or 10.0.2.16
    adb('logcat -c'); start(); host = Node(LISTEN_PORT='28617')
    host.tell(do='open', gameId='dark-chess', table=['you', 'guest', 'empty']); time.sleep(2)
    print('host', host.stage(), host.log[-5:])
    tap('加入'); b = find('房號', True); adb('shell input text 10.0.2.2'); time.sleep(1); picture('join')
    adb('shell input keyevent 66'); time.sleep(5); tap('開始玩', tries=3, need=False); picture('joined')
    host.tell(do='playOn', isOn=True); play_some(); play_some(); time.sleep(3)
    note(f'joins a room: host says {host.stage()}, turn {host.turn()}'); picture('joined-played'); print(host.log[-5:])
    host.end(); time.sleep(6); picture('host-gone'); stop()
    start(); tap('暗棋'); tap('左邊：', exact=False); tap('別支手機'); picture('room-table'); tap('開始'); time.sleep(4); picture('room')
    adb('forward tcp:28999 tcp:28617'); guest = Node(CONNECT_PORT='28999'); guest.tell(do='join', typed='1'); time.sleep(6)
    tap('開始玩', tries=3, need=False); guest.tell(do='playOn', isOn=True); play_some(); play_some()
    note(f'opens a room: guest says {guest.stage()}, turn {guest.turn()}'); picture('room-played'); print(guest.log[-5:])
    guest.end(); note(f'crashes {crashes()}'); stop()

ok = True
for part in [globals()[p] for p in parts]:
    try: part()
    except Exception as e:
        ok = False; note(f'{part.__name__} STOPPED: {e}'); traceback.print_exc()
        try: picture(f'{part.__name__}-stopped')
        except Exception: pass
        print(adb('logcat -d -s AndroidRuntime:E ReactNativeJS:* DEBUG:F', 60)[-3000:]); stop()
print(f'::notice title=Android {api} {kind} {what} {ARM if ABI else ''}::' + ' | '.join(notes).replace('\n', ' '))
sys.exit(0 if ok else 1)
