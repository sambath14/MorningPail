#!/usr/bin/env bash
set -euo pipefail

echo "=== 1. Backend Unit & API Tests ==="
(cd Backend && npx tsc --noEmit && npm test && npm run test:api)

echo "=== 2. CRM Type-Check, Build & Screen Capture ==="
(cd crm && npx tsc --noEmit && npm run test:screens)

echo "=== 3. MorningPail Type-Check & Jest Tests ==="
(cd MorningPail && npx tsc --noEmit && npm run test:screens)
