#!/usr/bin/env bash
set -euo pipefail
curl -fsS -o pepk.jar https://www.gstatic.com/play-apps-publisher-rapid/signing-tool/prod/pepk.jar
shellcheck scripts/encrypt-key-for-play.sh scripts/try-key-for-play.sh || true
bash -x scripts/try-key-for-play.sh pepk.jar
