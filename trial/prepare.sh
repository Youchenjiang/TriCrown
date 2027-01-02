#!/usr/bin/env bash
set -euo pipefail
trap 'echo "::error::line $LINENO: $BASH_COMMAND"' ERR
id=$(gh api "repos/$GH_REPO/actions/runs/53296840067/artifacts" --jq '.artifacts[]|select(.name=="tricrown-1.9.7.apk")|.id')
gh api "repos/$GH_REPO/actions/artifacts/$id/zip" > new.apk
echo "fbe6d28c7f83925e264b207970c3080678f0edb4e3b9caba0cb9b3ae02cc23b0  new.apk" | sha256sum --check
for v in 1.9.6 1.8.1; do gh release download v$v -p '*.apk' -O "old${v//./}.apk"; done
ls -l ./*.apk
