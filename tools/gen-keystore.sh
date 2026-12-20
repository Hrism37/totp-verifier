#!/usr/bin/env bash
set -euo pipefail

# Generates the release keystore locally (never commit it).
# Usage: tools/gen-keystore.sh [output-dir]
OUT_DIR="${1:-keystore}"
mkdir -p "$OUT_DIR"
KEYSTORE="$OUT_DIR/totp-release.jks"
if [ -f "$KEYSTORE" ]; then
  echo "keystore already exists: $KEYSTORE" >&2
  exit 1
fi

PASS=$(openssl rand -hex 16)
keytool -genkeypair -v \
  -keystore "$KEYSTORE" \
  -alias totp \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass "$PASS" -keypass "$PASS" \
  -dname "CN=Hrism37, OU=TOTP, O=Hrism37, C=CN"

cat > "$OUT_DIR/keystore.properties" <<EOF
storeFile=$KEYSTORE
storePassword=$PASS
keyAlias=totp
keyPassword=$PASS
EOF
chmod 600 "$OUT_DIR/keystore.properties"
echo "wrote $KEYSTORE and $OUT_DIR/keystore.properties (keep both private)"
