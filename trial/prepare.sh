#!/usr/bin/env bash
# The files of a build, signed with a key made here and thrown away. The public 1.9.5 gets the same
# key, so that the new file can be installed over it the way the owner's own would.
set -euo pipefail
trap 'echo "::error::line $LINENO: $BASH_COMMAND"' ERR
run=$(cat trial/run-id)
id=$(gh api "repos/$GH_REPO/actions/runs/$run/artifacts" --jq '.artifacts[]|select(.name=="apks")|.id')
gh api "repos/$GH_REPO/actions/artifacts/$id/zip" > apks.zip; unzip -q apks.zip -d apks
gh release download v1.9.5 -p '*.apk' -O public195.apk
gh release download v1.7.3 -p '*.apk' -O old173.apk
keytool -genkeypair -keystore t.p12 -storetype PKCS12 -storepass trial-only -alias tricrown -keyalg RSA -keysize 2048 -validity 30 -dname CN=Trial 2>/dev/null
rm android-build/signing-key.sha256
sign() { ANDROID_KEYSTORE_BASE64=$(base64 -w0 t.p12) ANDROID_KEYSTORE_PASSWORD=trial-only scripts/sign-android.sh "$1" "$2"; }
sign public195.apk old195.apk
sign "apks/$1.apk" new.apk
sign apks/step1-arm.apk step1.apk
ls -l ./*.apk
# What R8 emptied or left out among the pictures and sounds
tools=$(ls -d "$ANDROID_HOME"/build-tools/3[4-9].* | sort -V | tail -n 1)
for f in step1 step2; do "$tools/aapt2" dump resources "apks/$f-arm.apk" > "$f.txt"; done
python3 -I trial/pictures.py
