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
app=com.youchenjiang.tricrown; abi=""; say="abis $(adb shell getprop ro.product.cpu.abilist | tr -d '\r')"
if [[ $say == *arm64-v8a* ]]; then abi="--abi arm64-v8a"; fi
adb install $abi old.apk
adb shell "mkdir -p /data/data/$app/files; echo KEPT > /data/data/$app/files/record"
try() {
  out=$(adb install -r $abi "$2" 2>&1) && r=ok || r="REFUSED $(grep -o 'INSTALL_[A-Z_]*' <<< "$out" | head -n 1)"
  say="$say | $1: $r ($(adb shell cat /data/data/$app/files/record | tr -d '\r'))"
}
try '1.7.3 -> new key' new.apk
adb shell dumpsys package $app | grep -m1 versionName
try 'fake with test key over it' fake.apk
if [ -n "$abi" ]; then
  adb shell wm size 540x1200; adb shell wm density 210; adb logcat -c; adb shell monkey -p $app -c android.intent.category.LAUNCHER 1 > /dev/null; sleep 25
  say="$say | runs: pid $(adb shell pidof $app | tr -d '\r' || echo none), crashes $(adb logcat -d | grep -c 'FATAL EXCEPTION\|Fatal signal' || true)"
  adb exec-out screencap -p > s.png; echo PICTURE; base64 -w 800 s.png; echo ENDPICTURE
fi
echo "::notice title=Android $api::$say"
