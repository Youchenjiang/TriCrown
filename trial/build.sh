#!/usr/bin/env bash
# The bundle for Google Play with and without the smaller code, both from the same sources
set -euo pipefail
trap 'echo "::error::line $LINENO: $BASH_COMMAND"' ERR
npx expo prebuild --platform android --no-install && node scripts/leave-unsigned.js
cd android
whole="-Pandroid.enableMinifyInReleaseBuilds=false -Pandroid.enableShrinkResourcesInReleaseBuilds=false -Pandroid.packagingOptions.excludes= -Pexpo.gif.enabled=true -Pexpo.webp.enabled=true"
aab() {
  local name=$1; shift
  echo "::group::$name"
  ./gradlew :app:bundleRelease "$@" --no-daemon --parallel --build-cache -q '-Dorg.gradle.jvmargs=-Xmx6g -XX:MaxMetaspaceSize=1g'; echo '::endgroup::'
  mv app/build/outputs/bundle/release/app-release.aab "../$name.aab"
  python3 -I ../trial/size.py "../$name.aab"
}
aab play54-before -PreactNativeArchitectures=arm64-v8a $whole
aab play54-after -PreactNativeArchitectures=arm64-v8a
