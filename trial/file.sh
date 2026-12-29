#!/usr/bin/env bash
set -euo pipefail
trap 'echo "::error title=File::line $LINENO: $BASH_COMMAND"' ERR
R=repos/$GITHUB_REPOSITORY/actions; T=$(ls -d "$ANDROID_HOME"/build-tools/3[4-9].* | sort -V | tail -n 1)
for n in tricrown unsigned; do gh api "$R/runs/52520022672/artifacts" --jq ".artifacts[]|select(.name|startswith(\"$n-\"))|.id" | xargs -I% gh api "$R/artifacts/%/zip" > $n.apk; done
echo "b6769e4e0a3b45c6f028b75e99cad1bbae244fe93e54218fa6e52d542b563b34  tricrown.apk" | sha256sum --check
echo "::notice title=Signed::$(for v in 24 28; do echo "sdk $v: $("$T/apksigner" verify --print-certs --min-sdk-version $v --max-sdk-version $((v+3)) tricrown.apk | sed -n 's/.*SHA-256 digest: //p' | sort -u | cut -c1-12 | tr '\n' ' ')"; done | tr '\n' ' ')"
"$T/aapt" dump badging tricrown.apk > b.txt
echo "::notice title=What it says::$(grep -E "^(package|sdkVersion|uses-permission|native-code|application:|application-debuggable)" b.txt | tr '\n' ' ')"
gh release download v1.7.3 -p '*.apk' -O old.apk; "$T/aapt" dump badging old.apk > o.txt
echo "::notice title=Against 1.7.3::$(diff <(grep -E '^(sdk|target|uses-perm|native)' o.txt | sort) <(grep -E '^(sdk|target|uses-perm|native)' b.txt | sort) && echo same permissions, same phones)"
python3 - <<'P'
import zipfile
a,b=[{i.filename:i.CRC for i in zipfile.ZipFile(f).infolist()} for f in('tricrown.apk','unsigned.apk')]
print('::notice title=Content::%d files, changed %s, missing %s, added %s'%(len(b),[k for k in b if k in a and a[k]!=b[k]],sorted(set(b)-set(a)),sorted(set(a)-set(b))))
P
