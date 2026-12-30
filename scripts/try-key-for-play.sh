#!/usr/bin/env bash
# Tries encrypt-key-for-play.sh with keys made here and thrown away, and opens the result again the
# way Google does:
#
#   scripts/try-key-for-play.sh pepk.jar
set -euo pipefail

tool=$(realpath "$1")
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/scripts" "$work/android-build"
cp "$here/encrypt-key-for-play.sh" "$work/scripts/"
cp "$here/../android-build/pepk.sha256" "$work/android-build/"
cd "$work"

<<<<<<< HEAD
=======
# shellcheck disable=SC2016 # signs that a shell could trip over
>>>>>>> b813713
export ANDROID_KEYSTORE_PASSWORD='trial only "$1234'
keytool -genkeypair -keystore own.p12 -storetype PKCS12 -storepass:env ANDROID_KEYSTORE_PASSWORD \
  -alias tricrown -keyalg RSA -keysize 4096 -validity 30 -dname CN=Trial 2> /dev/null
keytool -exportcert -keystore own.p12 -storepass:env ANDROID_KEYSTORE_PASSWORD -alias tricrown 2> /dev/null |
  sha256sum | cut -d ' ' -f 1 > android-build/signing-key.sha256
openssl genrsa -out google.key 4096 2> /dev/null
openssl rsa -in google.key -pubout -out google.pem 2> /dev/null
ANDROID_KEYSTORE_BASE64=$(base64 -w 0 own.p12) scripts/encrypt-key-for-play.sh "$tool" google.pem out.zip

unzip -q out.zip
openssl pkcs12 -in own.p12 -passin env:ANDROID_KEYSTORE_PASSWORD -nodes -nocerts 2> /dev/null |
  openssl pkcs8 -topk8 -nocrypt -outform DER > want.der
python3 - <<'P'
from cryptography.hazmat.primitives import hashes, keywrap, serialization
from cryptography.hazmat.primitives.asymmetric import padding

google = serialization.load_pem_private_key(open('google.key', 'rb').read(), None)
sealed = open('encryptedPrivateKey', 'rb').read()
sha1 = hashes.SHA1()
aes = google.decrypt(sealed[:512], padding.OAEP(padding.MGF1(sha1), sha1, None))
opened = serialization.load_der_private_key(keywrap.aes_key_unwrap_with_padding(aes, sealed[512:]), None)
want = serialization.load_der_private_key(open('want.der', 'rb').read(), None)
if opened.private_numbers() != want.private_numbers():
    raise SystemExit('What Google would open is not the key that went in.')
P

# It must refuse a key that is not the one written down, and leave no file behind
echo 0000 > android-build/signing-key.sha256
if ANDROID_KEYSTORE_BASE64=$(base64 -w 0 own.p12) scripts/encrypt-key-for-play.sh "$tool" google.pem wrong.zip > /dev/null || [ -e wrong.zip ]; then
  echo '::error::It took a key that is not the one written down.'
  exit 1
fi
echo 'The key that went in comes out again, for Google only.'
