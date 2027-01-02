#!/usr/bin/env bash
set -euo pipefail
trap 'echo "::error title=File::line $LINENO: $BASH_COMMAND"' ERR
T=$(ls -d "$ANDROID_HOME"/build-tools/3[4-9].* | sort -V | tail -n 1)
bash trial/prepare.sh
id=$(gh api "repos/$GH_REPO/actions/runs/53296840067/artifacts" --jq '.artifacts[]|select(.name=="unsigned-1.9.7.apk")|.id')
gh api "repos/$GH_REPO/actions/artifacts/$id/zip" > unsigned.apk
scripts/check-signature.sh new.apk "$(tr -d '[:space:]' < android-build/signing-key.sha256)" && echo "::notice title=Fingerprint::same as the owner gave"
for f in old196 new; do echo "::notice title=Signed $f::$(for v in 24 28; do echo "sdk $v: $("$T/apksigner" verify --print-certs --min-sdk-version $v --max-sdk-version $((v+3)) $f.apk | sed -n 's/.*SHA-256 digest: //p' | sort -u | cut -c1-12 | tr '\n' ' ')"; done | tr '\n' ' ')"; done
for f in old196 new; do "$T/aapt" dump badging $f.apk > $f.txt; done
echo "::notice title=What it says::$(grep -E "^(package|sdkVersion|uses-permission|native-code|application-debuggable)" new.txt | tr '\n' ' ')"
echo "::notice title=Against 1.9.6::$(diff <(grep -E '^(sdk|target|uses-perm|native)' old196.txt | sort) <(grep -E '^(sdk|target|uses-perm|native)' new.txt | sort) && echo same permissions, same phones)"
python3 - <<'P'
import zipfile
a,b=[{i.filename:i.CRC for i in zipfile.ZipFile(f).infolist()} for f in('new.apk','unsigned.apk')]
print('::notice title=Content::%d files, changed %s, missing %s, added %s'%(len(b),[k for k in b if k in a and a[k]!=b[k]],sorted(set(b)-set(a)),sorted(set(a)-set(b))))
P
