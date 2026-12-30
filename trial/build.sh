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
apk step1a-arm $arm $whole
apk step1-arm $arm $whole $small
apk step2-arm $arm $small
cp app/build/outputs/mapping/release/usage.txt ../out/ || true
cp app/build/outputs/mapping/release/seeds.txt ../out/ || true
analyzer=$ANDROID_HOME/cmdline-tools/latest/bin/apkanalyzer
for f in step1 step2; do
  echo "== code in $f"; "$analyzer" dex packages --defined-only "../out/$f-arm.apk" | awk -F'\t' '$1=="P" && split($5,a,".")<=3' | sort -t$'\t' -k4 -nr | head -45
done
apk step2-x86_64 $intel $small
cp app/proguard-rules.pro rules; cp app/build.gradle gradle.kept
sed -i '/-dontobfuscate/d' app/proguard-rules.pro; apk try-short-names $arm $small
sed -i 's/proguard-android.txt/proguard-android-optimize.txt/' app/build.gradle; apk try-optimized-short-names $arm $small
cp rules app/proguard-rules.pro; apk try-optimized $arm $small
cp gradle.kept app/build.gradle
aab play-before $whole
aab play-after
ls -l ../out
