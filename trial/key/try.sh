#!/usr/bin/env bash
# Shows what Google's tool is and which options it has, then runs it on a key made here
set -uo pipefail
base=https://www.gstatic.com/play-apps-publisher-rapid/signing-tool/prod
curl -fsS -o pepk.jar $base/pepk.jar || exit 1
curl -fsS -o src.jar $base/pepk-src.jar || echo 'no source at that address'
sha256sum pepk.jar src.jar; ls -l pepk.jar src.jar
unzip -p pepk.jar META-INF/MANIFEST.MF | head; jarsigner -verify pepk.jar | head -3
if [ -f src.jar ]; then mkdir s && (cd s && unzip -q ../src.jar); find s -name '*.java' | while read -r f; do echo "=== $f"; cat "$f"; done; fi
export P=trial-only-1234
keytool -genkeypair -keystore t.p12 -storetype PKCS12 -storepass:env P -alias tricrown -keyalg RSA -keysize 4096 -validity 30 -dname CN=Trial 2> /dev/null
openssl genrsa -out g.key 4096 2> /dev/null; openssl rsa -in g.key -pubout -out g.pem 2> /dev/null
echo '=== help'; java -jar pepk.jar --help < /dev/null
echo '=== run'; printf '%s\n%s\n' "$P" "$P" | java -jar pepk.jar --keystore=t.p12 --alias=tricrown --output=output.zip --include-cert --rsa-aes-encryption --encryption-key-path=g.pem
echo "exit $?"; unzip -lv output.zip
exit 0
