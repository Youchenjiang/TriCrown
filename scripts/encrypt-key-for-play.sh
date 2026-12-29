#!/usr/bin/env bash
# Encrypts the owner's signing key for Google Play, so that only Google can open it:
#
#   scripts/encrypt-key-for-play.sh pepk.jar play-encryption-key.pem encrypted-key.zip
#
# pepk.jar is Google's own tool. It runs only if it is the very file that was looked at and tried,
# whose fingerprint is in android-build/pepk.sha256.
#
# The key comes from the same two environment variables as in sign-android.sh and from nowhere else.
# Prints only fingerprints. The file made here holds the encrypted key and the public certificate.
set -euo pipefail

tool=$1
google_key=$2
output=$3
here=$(cd "$(dirname "$0")" && pwd)

fail() {
  echo "::error title=Key for Google Play::$1"
  exit 1
}

for name in ANDROID_KEYSTORE_BASE64 ANDROID_KEYSTORE_PASSWORD; do
  [ -n "${!name:-}" ] || fail "The secret $name is missing. See android-build/SIGNING.md."
done
[ "$(sha256sum < "$tool" | cut -d ' ' -f 1)" = "$(tr -d '[:space:]' < "$here/../android-build/pepk.sha256")" ] ||
  fail "Google's tool is not the file that was tried. Try the new one before it gets the key."
openssl pkey -pubin -in "$google_key" -noout -text 2> /dev/null | grep -q '^Modulus' ||
  fail 'The file from the Play Console is not a public RSA key.'
[ ! -e "$output" ] || fail "$output is there already."

umask 077
private=$(mktemp -d)
trap 'rm -rf "$private"' EXIT

base64 --decode --ignore-garbage <<< "$ANDROID_KEYSTORE_BASE64" > "$private/key.p12" 2> /dev/null ||
  fail 'ANDROID_KEYSTORE_BASE64 is not a file written as text (base64).'
unset ANDROID_KEYSTORE_BASE64

# The tool takes the password only as an argument, so give it a copy with a password for this once
once=$(openssl rand -hex 24)
export once
keytool -importkeystore -noprompt -srckeystore "$private/key.p12" -srcalias tricrown \
  -srcstorepass:env ANDROID_KEYSTORE_PASSWORD -srckeypass:env ANDROID_KEYSTORE_PASSWORD \
  -destkeystore "$private/copy.p12" -deststoretype PKCS12 -deststorepass:env once \
  -destkeypass:env once > /dev/null 2>&1 ||
  fail 'The keystore does not open: the password is wrong, the text is not complete, or the key is not called tricrown.'
unset ANDROID_KEYSTORE_PASSWORD

fingerprint() { openssl x509 -outform DER | sha256sum | cut -d ' ' -f 1; }
expected=$(tr -d '[:space:]' < "$here/../android-build/signing-key.sha256")
cert=$(keytool -exportcert -rfc -keystore "$private/copy.p12" -storepass:env once -alias tricrown 2> /dev/null | fingerprint)
[ "$cert" = "$expected" ] || fail "This key ($cert) is not the one in android-build/signing-key.sha256."

java -jar "$tool" --keystore="$private/copy.p12" --alias=tricrown --output="$private/out.zip" \
  --keystore-pass="$once" --include-cert --rsa-aes-encryption --encryption-key-path="$google_key" \
  > /dev/null 2>&1 || fail "Google's tool stopped."

# What goes out: the encrypted key and the certificate of the right key, nothing else
[ "$(unzip -Z1 "$private/out.zip" | sort | tr '\n' ' ')" = 'certificate.pem encryptedPrivateKey ' ] ||
  fail "Google's tool put something unexpected in the file."
[ "$(unzip -p "$private/out.zip" certificate.pem | fingerprint)" = "$expected" ] ||
  fail 'The certificate in the file is not that of the key.'
if unzip -p "$private/out.zip" encryptedPrivateKey | openssl pkey -inform DER -noout 2> /dev/null; then
  fail 'The key in the file is not encrypted.'
fi
install -m 644 "$private/out.zip" "$output"
echo "::notice title=Key for Google Play::encrypted, certificate $cert, for Google's key $(openssl pkey -pubin -in "$google_key" -outform DER | sha256sum | cut -d ' ' -f 1)"
