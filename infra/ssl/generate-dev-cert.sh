#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────
# generate-dev-cert.sh  —  Generate a self-signed SSL certificate
#                          for RoadSOS local development.
#
# Usage:  ./generate-dev-cert.sh [output_dir]
#         Default output_dir: same directory as this script
# ─────────────────────────────────────────────────────────────────────
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUTPUT_DIR="${1:-$SCRIPT_DIR}"

CERT_FILE="${OUTPUT_DIR}/dev.crt"
KEY_FILE="${OUTPUT_DIR}/dev.key"
DAYS=365

echo "╔══════════════════════════════════════════════════╗"
echo "║  RoadSOS — Self-Signed Dev Certificate Generator ║"
echo "╚══════════════════════════════════════════════════╝"
echo ""

# Check for openssl
if ! command -v openssl &>/dev/null; then
    echo "❌  Error: openssl is not installed or not in PATH."
    echo "   Install it with:"
    echo "     macOS:   brew install openssl"
    echo "     Ubuntu:  sudo apt install openssl"
    echo "     Alpine:  apk add openssl"
    exit 1
fi

# Create output directory if needed
mkdir -p "${OUTPUT_DIR}"

# Check if certs already exist
if [[ -f "${CERT_FILE}" && -f "${KEY_FILE}" ]]; then
    echo "⚠️  Certificate files already exist:"
    echo "     ${CERT_FILE}"
    echo "     ${KEY_FILE}"
    read -rp "   Overwrite? (y/N): " OVERWRITE
    if [[ "${OVERWRITE}" != "y" && "${OVERWRITE}" != "Y" ]]; then
        echo "   Skipping. Existing certs left unchanged."
        exit 0
    fi
fi

echo "🔐  Generating RSA-2048 self-signed certificate..."
echo "     Validity: ${DAYS} days"
echo "     Output:   ${OUTPUT_DIR}/"
echo ""

openssl req -x509 -nodes -days "${DAYS}" \
    -newkey rsa:2048 \
    -keyout "${KEY_FILE}" \
    -out "${CERT_FILE}" \
    -subj "/C=IN/ST=Development/L=Local/O=RoadSOS/OU=Engineering/CN=localhost" \
    -addext "subjectAltName=DNS:localhost,DNS:*.localhost,DNS:roadsos.local,IP:127.0.0.1,IP:0.0.0.0" \
    2>/dev/null

# Set restrictive permissions on the key
chmod 600 "${KEY_FILE}"
chmod 644 "${CERT_FILE}"

echo "✅  Certificate generated successfully!"
echo ""
echo "   Certificate : ${CERT_FILE}"
echo "   Private Key : ${KEY_FILE}"
echo ""
echo "   Fingerprint:"
openssl x509 -in "${CERT_FILE}" -noout -fingerprint -sha256 2>/dev/null | sed 's/^/     /'
echo ""
echo "   ⚠️  This is a SELF-SIGNED certificate for DEVELOPMENT ONLY."
echo "      Browsers will show a security warning — this is expected."
echo "      Do NOT use in production."
