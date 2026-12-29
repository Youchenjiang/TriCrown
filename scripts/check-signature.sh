#!/usr/bin/env bash
# Fails unless phones will see the file as signed with the key that has this SHA-256 fingerprint:
#
#   scripts/check-signature.sh file.apk fingerprint
set -euo pipefail

file=$1
cert=$2

if [ -n "${ANDROID_HOME:-}" ]; then
  PATH="$(ls -d "$ANDROID_HOME"/build-tools/3[4-9].* | sort -V | tail -n 1):$PATH"
fi

case $file in
  # As Android 9 and later read it
  *.apk) seen=$(apksigner verify --print-certs --min-sdk-version 28 "$file" 2> /dev/null || true) ;;
  *.aab)
    if [[ $(jarsigner -verify "$file" 2> /dev/null) == *'jar verified'* ]]; then
      seen=$(
        keytool -printcert -jarfile "$file" 2> /dev/null |
          sed -n 's/.*SHA256: *//p' | tr -d ':' | tr 'A-F' 'a-f' |
          sed 's/^/certificate SHA-256 digest: /'
      )
    fi
    ;;
esac
seen=$(sed -n 's/.*certificate SHA-256 digest: //p' <<< "${seen:-}" | sort -u)
if [ "$seen" != "$cert" ]; then
  echo "::error title=Signing::${file##*/} is signed with ${seen:-no key}, not with $cert."
  exit 1
fi
