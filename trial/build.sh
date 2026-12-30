#!/usr/bin/env bash
# Each step of the way as a file of its own, all from the same sources
set -euo pipefail
trap 'echo "::error::line $LINENO: $BASH_COMMAND"' ERR
npx expo prebuild --platform android --no-install && node scripts/leave-unsigned.js
mkdir -p out; cd android
arm=-PreactNativeArchitectures=armeabi-v7a,arm64-v8a
intel=-PreactNativeArchitectures=x86_64
whole="-Pandroid.enableProguardInReleaseBuilds=false -Pandroid.enableShrinkResourcesInReleaseBuilds=false -Pandroid.packagingOptions.excludes= -Pexpo.gif.enabled=true -Pexpo.webp.enabled=true"
small=-Pexpo.useLegacyPackaging=true
gradle() { ./gradlew "$@" --no-daemon --parallel --build-cache -q '-Dorg.gradle.jvmargs=-Xmx6g -XX:MaxMetaspaceSize=1g'; }
apk() { # name, flags
  local name=$1; shift
  echo "::group::$name"; gradle :app:assembleRelease "$@"; echo '::endgroup::'
  mv app/build/outputs/apk/release/app-release-unsigned.apk "../out/$name.apk"
  python3 -I ../trial/size.py "../out/$name.apk"
}
aab() {
  local name=$1; shift
  echo "::group::$name"; gradle :app:bundleRelease "$@"; echo '::endgroup::'
  mv app/build/outputs/bundle/release/app-release.aab "../$name.aab"
  python3 -I ../trial/size.py "../$name.aab"
}
apk step1-arm $arm $whole $small
apk step2-arm $arm $small
cp app/build/outputs/mapping/release/mapping.txt ../out/ || true
tools=$(ls -d "$ANDROID_HOME"/build-tools/3[4-9].* | sort -V | tail -n 1)
for f in step1 step2; do "$tools/aapt2" dump resources "../out/$f-arm.apk" | grep -oE ' (drawable|raw|mipmap)/[A-Za-z0-9_]+' | sort -u > "../$f.names"; done
echo "KEPT $(wc -l < ../step2.names) of $(wc -l < ../step1.names) pictures and sounds"
echo "GONE $(comm -23 ../step1.names ../step2.names | xargs)"
apk step2-x86_64 $intel $small
aab play-after
# The two checks of android-apk.yml that could now fail
cd ..; cp out/step2-arm.apk unsigned-trial.apk
kinds=$(unzip -Z1 unsigned-*.apk 'lib/*' | cut -d / -f 2 | sort -u | xargs)
[ "$kinds" = 'arm64-v8a armeabi-v7a' ] && echo "KINDS $kinds"
"$tools/aapt2" dump badging unsigned-trial.apk | sed -n "s/^uses-permission[^:]*: name='\([^']*\)'.*/\1/p" | sort -u > asked.txt
echo "ASKED $(wc -l < asked.txt), new: $(grep -vxFf android-build/permissions.txt asked.txt | xargs)"
sha256sum out/*.apk
# again
