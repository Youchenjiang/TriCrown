#!/usr/bin/env bash
# Signs an unsigned APK or AAB with the owner's key:
#
#   scripts/sign-android.sh unsigned.apk signed.apk
#   scripts/sign-android.sh unsigned.aab signed.aab
#
# The key comes from two environment variables and from nowhere else:
#   ANDROID_KEYSTORE_BASE64    the keystore file as text; the key in it is called "tricrown"
#   ANDROID_KEYSTORE_PASSWORD  its password
#
# Without them, or with a test key in them, nothing gets signed. Prints only the fingerprint of the
# certificate, which every signed file shows to anybody anyway.
#
# An APK also says, signed with the old public test key, that this key takes over from it. That is
# why Android 9 and later install it over the versions signed with that key (up to 1.7.3) and keep the records.
set -euo pipefail

input=$1
output=$2
here=$(cd "$(dirname "$0")" && pwd)
old_key="$here/../android-build/public-test-key.keystore"
old_cert=fac61745dc0903786fb9ede62a962b399f7348f0bb6f899b8332667591033b9c
expected_file="$here/../android-build/signing-key.sha256"

fail() {
  echo "::error title=Signing::$1"
  exit 1
}

for name in ANDROID_KEYSTORE_BASE64 ANDROID_KEYSTORE_PASSWORD; do
  [ -n "${!name:-}" ] || fail "The secret $name is missing. See android-build/SIGNING.md."
done

if [ -n "${ANDROID_HOME:-}" ]; then
  PATH="$(ls -d "$ANDROID_HOME"/build-tools/3[4-9].* | sort -V | tail -n 1):$PATH"
fi

umask 077
private=$(mktemp -d)
trap 'rm -rf "$private"' EXIT
key="$private/key.p12"

base64 --decode --ignore-garbage <<< "$ANDROID_KEYSTORE_BASE64" > "$key" 2> /dev/null ||
  fail 'ANDROID_KEYSTORE_BASE64 is not a file written as text (base64).'
unset ANDROID_KEYSTORE_BASE64

keytool -exportcert -keystore "$key" -storepass:env ANDROID_KEYSTORE_PASSWORD \
  -alias tricrown -file "$private/cert.der" > /dev/null 2>&1 ||
  fail 'The keystore does not open: the password is wrong, the text is not complete, or the key is not called tricrown.'
cert=$(sha256sum "$private/cert.der" | cut -d ' ' -f 1)

subject=$(keytool -printcert -file "$private/cert.der" 2> /dev/null | sed -n 's/^Owner: //p')
if [ "$cert" = "$old_cert" ] || [[ "$subject" == *'Android Debug'* ]]; then
  fail 'This is a test key that everybody has, not a key of your own.'
fi
if [ -f "$expected_file" ] && [ "$cert" != "$(tr -d '[:space:]' < "$expected_file")" ]; then
  fail "This key ($cert) is not the one in android-build/signing-key.sha256."
fi

case $output in
  *.apk)
    zipalign -c 4 "$input" || fail 'The file is not aligned.'
    # The old key hands over what is installed and the permission that the app declares for itself.
    # Without the second, Android refuses the update (INSTALL_FAILED_DUPLICATE_PERMISSION). The old
    # key can never take the app back.
    apksigner rotate --out "$private/lineage" \
      --old-signer --ks "$old_key" --ks-pass pass:android \
      --set-installed-data true --set-shared-uid false --set-permission true \
      --set-rollback false --set-auth false \
      --new-signer --ks "$key" --ks-key-alias tricrown --ks-pass env:ANDROID_KEYSTORE_PASSWORD
    apksigner sign --lineage "$private/lineage" --rotation-min-sdk-version 28 --out "$output" \
      --ks "$old_key" --ks-pass pass:android \
      --next-signer --ks "$key" --ks-key-alias tricrown --ks-pass env:ANDROID_KEYSTORE_PASSWORD \
      "$input"
    rm -f "$output.idsig"
    ;;
  *.aab)
    jarsigner -keystore "$key" -storepass:env ANDROID_KEYSTORE_PASSWORD \
      -sigalg SHA256withRSA -digestalg SHA-256 -signedjar "$output" "$input" tricrown > /dev/null
    ;;
  *) fail "Neither an APK nor an AAB: $output" ;;
esac

"$here/check-signature.sh" "$output" "$cert"
echo "::notice title=Signing key::$cert"
