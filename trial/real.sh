#!/usr/bin/env bash
set -euo pipefail
api=$1; kind=$2
trap 'echo "::error title=Android $api::line $LINENO: $BASH_COMMAND"' ERR
sdk=$ANDROID_HOME/cmdline-tools/latest/bin
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules > /dev/null
sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm
gh release download v1.7.3 -p '*.apk' -O old.apk
id=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/52520022672/artifacts" --jq '.artifacts[]|select(.name|startswith("tricrown-"))|.id')
gh api "repos/$GITHUB_REPOSITORY/actions/artifacts/$id/zip" > new.apk
scripts/check-signature.sh new.apk "$(cat android-build/signing-key.sha256)" && echo "::notice title=Fingerprint::same as the owner gave"
tools=$(ls -d "$ANDROID_HOME"/build-tools/3[4-9].* | sort -V | tail -n 1)
"$tools/apksigner" sign --ks android-build/public-test-key.keystore --ks-pass pass:android --out fake.apk new.apk
img="system-images;android-$api;$kind;x86_64"
"$sdk/sdkmanager" --install emulator platform-tools "$img" < /dev/null > sdk.log 2>&1
export ANDROID_AVD_HOME=$PWD/avd; mkdir -p "$ANDROID_AVD_HOME"
echo no | "$sdk/avdmanager" create avd -n t -k "$img" -d pixel_6 >> sdk.log 2>&1
export PATH="$ANDROID_HOME/platform-tools:$PATH"
"$ANDROID_HOME/emulator/emulator" -avd t -no-window -no-audio -no-boot-anim -no-snapshot -partition-size 4096 -gpu swiftshader_indirect > emu.log 2>&1 &
timeout 240 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 1; done'; sleep 8
adb root; sleep 3; adb wait-for-device
app=com.youchenjiang.tricrown; say=""
start() { # name, file, abi: does it open and stay open
  adb uninstall $app > /dev/null 2>&1 || true
  if ! adb install --abi "$3" "$2" > /dev/null 2>&1; then say="$say | $1 $3: not installable"; return; fi
  adb logcat -c; adb shell monkey -p $app -c android.intent.category.LAUNCHER 1 > /dev/null; sleep 20
  say="$say | $1 $3: pid $(adb shell pidof $app | tr -d '\r' || true) $(adb logcat -d | grep -oE 'Fatal signal [0-9]+ \([A-Z]+\)|FATAL EXCEPTION.*' | sort | uniq -c | head -n 2 | tr '\n' ' ' || true)"
}
unzip -l new.apk | grep -oE 'lib/[^/]+/' | sort | uniq -c | tr '\n' ' ' > libs; say="$say libs 1.8.1: $(cat libs)"
unzip -l old.apk | grep -oE 'lib/[^/]+/' | sort | uniq -c | tr '\n' ' ' > libs; say="$say libs 1.7.3: $(cat libs)"
start 1.8.1 new.apk x86_64
why=$(adb logcat -d | grep -A12 'FATAL EXCEPTION' | grep -oE "(Error|Exception|dlopen|couldn).{0,160}" | head -n 2 | tr '\n' ' ' || true); say="$say ($why)"
start 1.7.3 old.apk x86_64
echo "::notice title=Android $api::$say"
