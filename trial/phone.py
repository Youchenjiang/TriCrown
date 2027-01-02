import subprocess, sys, time, re, os, json, base64, threading, traceback
import xml.etree.ElementTree as ET
api, kind = sys.argv[1:3]; only = sys.argv[3:]
SDK = os.environ['ANDROID_HOME']; APP = 'com.youchenjiang.tricrown'
os.environ['PATH'] = f'{SDK}/platform-tools:' + os.environ['PATH']
os.environ['ANDROID_AVD_HOME'] = os.path.abspath('avd'); os.makedirs('avd', exist_ok=True)
notes = []
def note(t): notes.append(t); print('##', t, flush=True)
def sh(c, **k): return subprocess.run(c, shell=True, text=True, capture_output=True, **k)
def adb(c, t=60): return sh(f'adb {c}', timeout=t).stdout.replace('\r', '').strip()
sh("echo 'KERNEL==\"kvm\", GROUP=\"kvm\", MODE=\"0666\", OPTIONS+=\"static_node=kvm\"' | sudo tee /etc/udev/rules.d/99-kvm.rules; sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm")
bins = f'{SDK}/cmdline-tools/latest/bin'; img = f'system-images;android-{api};{kind};x86_64'
r = sh(f'"{bins}/sdkmanager" --install emulator platform-tools "{img}" < /dev/null')
if r.returncode: print(r.stdout[-1500:], r.stderr[-1500:]); note('no image'); sys.exit(1)
sh(f'echo no | "{bins}/avdmanager" create avd -n t -k "{img}" -d pixel_6')
subprocess.Popen(f'"{SDK}/emulator/emulator" -avd t -no-window -no-audio -no-boot-anim -no-snapshot -partition-size 4096 -memory 3072 -gpu swiftshader_indirect > emu.log 2>&1', shell=True)
adb("wait-for-device shell 'while [ \"$(getprop sys.boot_completed)\" != 1 ]; do sleep 1; done'", 400); time.sleep(10)
adb('root'); time.sleep(3); adb('wait-for-device')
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
    # The emulator's own system can be slow right after it began, and says so over everything
    wait = None if t is None else next((n for n in t.iter('node') if n.get('resource-id') == 'android:id/aerr_wait'), None)
    if wait is not None:
        print('SYSTEM SLOW', [n.get('text') for n in t.iter('node') if n.get('text')]); b = [*map(int, re.findall(r'\d+', wait.get('bounds')))]
        adb(f'shell input tap {(b[0]+b[2])//2} {(b[1]+b[3])//2}'); time.sleep(4); t = tree()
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
    print(f'PICTURE {api}-{kind}-{name}'); print(base64.b64encode(png).decode()); print('ENDPICTURE', flush=True)
def start(): adb(f'shell monkey -p {APP} -c android.intent.category.LAUNCHER 1'); time.sleep(12)
def stop(): adb(f'shell am force-stop {APP}'); time.sleep(1)
def crashes():
    log = adb('logcat -d', 90).split('\n'); hits = [i for i, l in enumerate(log) if re.search(r'FATAL EXCEPTION|Fatal signal', l)]
    for i in hits: print('CRASH', *[l[:240] for l in log[i:i + 14]], sep='\n')
    return len(hits)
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

def upgrade():
    if 'arm64-v8a' not in adb('shell getprop ro.product.cpu.abilist'): return note('no arm here, so 1.7.3 cannot run')
    note('1.7.3: ' + install('old.apk', '--abi arm64-v8a')); start()
    if not see('暗棋'): picture('old-start'); stop(); adb(f'uninstall {APP}'); return note('1.7.3 does not start on this emulator')
    tap('設定'); tap('震動', exact=False, need=False); tap('棋子記號', exact=False, need=False); picture('old-settings'); tap('完成')
    tap('暗棋'); tap('開始'); tap('開始玩', need=False); play_some(); time.sleep(8)
    before = pieces(); picture('old-game'); tap('選單'); time.sleep(2); stop()
    note('update over 1.7.3: ' + install('new.apk')); adb('logcat -c'); start(); picture('after-update-home')
    tap('繼續暗棋', exact=False); time.sleep(3); tap('開始玩', tries=2, need=False); after = pieces(); picture('after-update-game')
    note(f'game goes on after the update: {len(after) > 30 and sum(a != b for a, b in zip(before, after)) <= 1} ({len(before)} and {len(after)} cells, {sum(a != b for a, b in zip(before, after))} differ)')
    tap('選單'); tap('設定'); picture('after-update-settings'); note(f'crashes {crashes()}'); stop()
    adb(f'uninstall {APP}')

def fresh():
    note('new app alone: ' + install('new.apk')); adb('logcat -c'); start()
    note(f'starts: {see("暗棋")}'); picture('home')
    tap('設定'); picture('settings'); tap('隱私權政策'); picture('privacy'); tap('知道了'); tap('完成')
    tap('暗棋'); picture('table'); tap('開始'); tap('開始玩', need=False); play_some(); picture('game')
    before = pieces(); tap('選單'); stop(); start(); tap('繼續暗棋', exact=False); time.sleep(3); after = pieces()
    note(f'game kept over a restart: {len(after) > 30 and sum(a != b for a, b in zip(before, after)) <= 1} ({len(before)} and {len(after)}, {sum(a != b for a, b in zip(before, after))} differ)')
    tap('選單')
    for name in ('象棋', '軍棋', '跳棋', '黑白棋'):
        tap(name); tap('開始'); tap('開始玩', tries=4, need=False); time.sleep(3); picture(name); tap('選單')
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
    start(); host = Node(LISTEN_PORT='28617')
    host.tell(do='open', gameId='dark-chess', table=['you', 'guest', 'normal']); time.sleep(2)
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

def hotspot():
    """A made-up hotspot: a network of its own, which this phone is at the head of"""
    def up():
        made = adb('shell "ip link add wlan9 type dummy && echo made"')
        if 'made' not in made: made = adb('shell "ip link add wlan9 type veth peer name peer9 && ip link set peer9 up && echo made"')
        adb('shell ip addr add 192.168.43.1/24 dev wlan9'); adb('shell ip link set wlan9 up'); print(adb('shell ip -4 addr')); return 'made' in made
    if not up(): return note('no made-up hotspot on this emulator')
    def room(name):
        start(); tap('暗棋'); tap('左邊：', exact=False); tap('別支手機'); tap('開始'); time.sleep(4); picture(name)
        print([w[:2] for w in words() if any(w[:2])])
    room('hotspot-and-wifi'); note(f"Wi-Fi and hotspot, two numbers: {see('連熱點的手機', tries=3) and see('192.168.43.1', tries=2)}"); stop()
    adb('shell svc wifi disable'); time.sleep(8); print(adb('shell ip -4 addr'))
    room('hotspot-alone'); note(f"hotspot alone, has a number: {see('192.168.43.1', tries=3)}")
    adb('forward tcp:28999 tcp:28617'); guest = Node(CONNECT_PORT='28999'); guest.tell(do='join', typed='1'); time.sleep(6)
    tap('開始玩', tries=3, need=False); guest.tell(do='playOn', isOn=True); play_some(); play_some()
    note(f'hotspot alone, plays: guest says {guest.stage()}, turn {guest.turn()}'); picture('hotspot-played'); guest.end(); stop()
    adb('shell ip link del wlan9'); time.sleep(2); start(); tap('暗棋'); tap('左邊：', exact=False); tap('別支手機'); tap('開始'); time.sleep(4); picture('no-network')
    note(f"no network at all, says so: {see('打開熱點', tries=3)}"); adb('shell svc wifi enable'); note(f'crashes {crashes()}'); stop()

def sound():
    """Whether Android sees the app play sounds, and whether joining a room with everybody in it plays"""
    note('sound: ' + install('new.apk')); adb('logcat -c'); start()
    uid = re.search(r'userId=(\d+)|uid=(\d+)', adb(f'shell dumpsys package {APP}')); uid = next(g for g in uid.groups() if g)
    def seen(): return [l.strip()[:240] for l in adb('shell dumpsys audio', 60).split('\n') if f'u/pid:{uid}' in l or f'uid:{uid}' in l or f'uid/pid:{uid}' in l]
    for name in ('暗棋', '黑白棋'):
        tap(name); tap('開始'); tap('開始玩', tries=4, need=False)
        if name == '暗棋': play_some()
        else: time.sleep(15)
        a = seen(); print('AUDIO', name, len(a)); print('\n'.join(a[-14:])); tap('選單')
    note(f'audio lines of the app: {len(a)}, started: {sum("started" in l for l in a)}')
    flinger = adb('shell dumpsys media.metrics', 60); print('METRICS', len(re.findall(APP, flinger)))
    print(adb('logcat -d | grep -iE "expo-av|exoplayer|MediaCodec|AudioTrack|ReactNativeJS" | tail -40', 60)); note(f'crashes {crashes()}'); stop(); rooms()

NAMES = ('老虎', '狐狸', '鱷魚', '烏龜', '虎王', '狐仙', '鱷霸', '龜爺')
def who():
    """The animals on the screen"""
    return sorted({n for t, d, r, b in words() for n in NAMES if n in t or n in d})
def animals():
    """彈棋: strong computers are animals, the same ones for as long as somebody stays at the table"""
    start(); tap('彈棋'); tap('左邊：', exact=False); tap('大師', exact=False); tap('右邊：', exact=False); tap('困難', exact=False)
    seats = who(); picture('animals-seats'); tap('新的一局', tries=2, need=False) or tap('開始'); tap('重新開始', tries=2, need=False); tap('開始玩', tries=4, need=False); time.sleep(3); first = who(); picture('animals-teams')
    tap('開戰'); time.sleep(12); picture('animals-play'); stop(); start(); tap('繼續彈棋', exact=False); time.sleep(4); again = who(); picture('animals-after-restart')
    note(f'animals: {seats} at the table, in the game {first}, after a restart {again}'); note(f'animals stay: {len(seats) == 2 and seats == first == again}'); note(f'crashes {crashes()}'); stop()

def shots():
    """The screens for the store page, of the app itself, with a tidy status bar"""
    note('for the store: ' + install('new.apk'))
    adb('shell wm size 1116x1984'); adb('shell wm density 320'); adb('shell settings put global sysui_demo_allowed 1')
    for c in ('enter', 'clock -e hhmm 1200', 'battery -e level 100 -e plugged false', 'network -e wifi show -e level 4 -e fully true', 'network -e mobile hide', 'notifications -e visible false'):
        adb(f'shell am broadcast -a com.android.systemui.demo -e command {c}')
    start()
    def watch(name, seconds, level='困難'):
        tap(name); tap('新的一局', tries=2, need=False)
        tap('你', tries=3, need=False) or tap('你', exact=False, tries=3, need=False) or tap('困難', exact=False); tap(level, exact=False)
        picture(f'shot-{name}-{level}-seats'); tap('看電腦下'); tap('開始玩', tries=1, need=False)
        for at in range(seconds[0]):
            time.sleep(seconds[1]); picture(f'shot-{name}-{level}-{at}')
        stop(); start()
    for name, seconds, level in (('彈棋', (9, 5), '普通'), ('彈棋', (3, 8), '大師')):
        try: watch(name, seconds, level)
        except Exception as e:
            note(f'{name} {level}: {e}'); picture(f'shot-{name}-{level}-stopped'); print([w[:3] for w in words() if any(w[:3])]); stop(); start()
    tap('軍棋'); tap('新的一局', tries=2, need=False); b = [w[3] for w in words() if w[0] == '普通' or w[1].endswith('普通')]
    if b: adb(f'shell input tap {(b[0][0]+b[0][2])//2} {(b[0][1]+b[0][3])//2}'); time.sleep(2); tap('大師', exact=False, need=False)
    picture('shot-軍棋-大師-seats'); tap('開始', need=False); tap('開始玩', tries=4, need=False); tap('開戰', need=False); time.sleep(12); picture('shot-軍棋-大師'); stop(); start()
    note(f'crashes {crashes()}')
    stop(); start(); picture('shot-home'); stop()

ok = True
for part in {'sound': (sound,), 'shots': (shots,), 'animals': (lambda: note(install('new.apk')), lambda: note(f'before the app: {crashes()}'), animals, animals, animals)}[only[0]] if only else ((fresh, animals) if int(api) < 28 else (fresh, animals, rooms, hotspot) if 'ps16k' in kind or int(api) < 35 else (upgrade, fresh, animals, rooms, hotspot)):
    try: part()
    except Exception as e:
        ok = False; note(f'{getattr(part, "__name__", part)} STOPPED: {e}'); traceback.print_exc()
        try: picture(f'{part.__name__}-stopped')
        except Exception: pass
        print(adb('logcat -d -s AndroidRuntime:E ReactNativeJS:* DEBUG:F', 60)[-3000:]); stop()
lost = [l[-220:] for l in adb('logcat -d', 90).split('\n') if re.search(r'ClassNotFound|NoClassDefFound|NoSuchMethod|NoSuchField|Cannot find native module|ReactNativeJS.*([Ee]rror|[Ww]arn)|UnsatisfiedLink', l) and ('tricrown' in l.lower() or 'ReactNative' in l or 'expo' in l)]
print('LOST', len(lost)); print('\n'.join(lost[:40])); note(f'missing code in the log: {len(lost)}')
print(f'::notice title=Android {api} {kind}::' + ' | '.join(notes).replace('\n', ' '))
sys.exit(0 if ok else 1)
