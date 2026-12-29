#!/usr/bin/env bash
# The bundle as Google hands it to phones: turned into an APK with the tools of the SDK, and signed
# with a key made here and thrown away, which takes over from the old test key like the owner's does.
set -euo pipefail
trap 'echo "::error::line $LINENO: $BASH_COMMAND"' ERR
run=$(cat trial/run-id)
for i in $(seq 1 100); do
  id=$(gh api "repos/$GH_REPO/actions/runs/$run/artifacts" --jq '.artifacts[]|select(.name|startswith("unsigned-play-"))|.id')
  [ -n "$id" ] && break; sleep 10
done
gh api "repos/$GH_REPO/actions/artifacts/$id/zip" > play.aab
gh release download v1.7.3 -p '*.apk' -O old.apk
tools=$(ls -d "$ANDROID_HOME"/build-tools/3[4-9].* | sort -V | tail -n 1)
python3 - <<'P'
import zipfile
a=zipfile.ZipFile('play.aab'); o=zipfile.ZipFile('proto.apk','w')
for n in a.namelist():
    if not n.startswith('base/') or n.endswith('/'): continue
    r=n[5:]
    if r=='manifest/AndroidManifest.xml': t='AndroidManifest.xml'
    elif r=='resources.pb': t=r
    elif r.startswith('dex/'): t=r[4:]
    elif r.startswith('root/'): t=r[5:]
    elif r.split('/')[0] in ('res','lib','assets'): t=r
    else: continue
    o.writestr(t,a.read(n),zipfile.ZIP_STORED if t.endswith(('.so','.png','.mp3','.wav','.m4a','.arsc')) else zipfile.ZIP_DEFLATED)
o.close()
P
"$tools/aapt2" convert --output-format binary -o raw.apk proto.apk
python3 - <<'P'
import zipfile
a=zipfile.ZipFile('raw.apk'); o=zipfile.ZipFile('raw2.apk','w')
for n in a.namelist(): o.writestr(n,a.read(n),zipfile.ZIP_STORED if n.endswith(('.so','.png','.mp3','.wav','.m4a','.arsc')) else zipfile.ZIP_DEFLATED)
o.close()
P
"$tools/zipalign" -P 16 -f 4 raw2.apk unsigned.apk
"$tools/zipalign" -c -P 16 4 unsigned.apk
keytool -genkeypair -keystore t.p12 -storetype PKCS12 -storepass trial-only -alias tricrown -keyalg RSA -keysize 2048 -validity 30 -dname CN=Trial 2>/dev/null
rm android-build/signing-key.sha256
ANDROID_KEYSTORE_BASE64=$(base64 -w0 t.p12) ANDROID_KEYSTORE_PASSWORD=trial-only scripts/sign-android.sh unsigned.apk new.apk
"$tools/aapt2" dump badging new.apk | grep -E '^(package|targetSdk|sdkVersion|native|application:)'
