#!/bin/bash

# Demo script showing API usage
# Start the API server first with: npm run demo:api

BASE_URL="http://localhost:3000"

ROOT_CERT_NAME="API-ROOT-0925"
INTERMEDIATE_CERT_NAME="API-OWNER-INTERMEDIATE-0925"
LEAF_CERT_1_NAME="API-TCU-LEAF-1-0925"
LEAF_CERT_2_NAME="API-TCU-LEAF-2-0925"

echo "🌐 OpenSSL + Azure Key Vault API Demo"
echo "====================================="
echo ""

echo "Creating Root CA Certificate..."
curl -s -X POST ${BASE_URL}/api/certificates/root \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${ROOT_CERT_NAME}\", \"cn\": \"API Demo Root CA\"}" | jq .
echo ""

echo "📋 Root Certificate Details:"
curl -s -X POST ${BASE_URL}/api/certificates/details \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${ROOT_CERT_NAME}\", \"type\": \"root\"}" | jq '.certificateDetails | {thumbprintSHA256, subjectKeyIdentifier, authorityKeyIdentifier, subject, issuer, serialNumber}'
echo ""

echo "🔐 Extracting Root Private Key from Certificate Resource:"
curl -s -X POST ${BASE_URL}/api/certificates/extract-private-key \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${ROOT_CERT_NAME}\", \"type\": \"root\"}" | jq '{certificateName, thumbprint, privateKeyLength, certificateLength}'
echo ""

echo ""
echo "====================================="
echo ""

echo "Creating Owner Intermediate CA Certificate..."
curl -s -X POST ${BASE_URL}/api/certificates/intermediate \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${INTERMEDIATE_CERT_NAME}\", \"parentName\": \"${ROOT_CERT_NAME}\", \"cn\": \"API Demo Intermediate CA\"}" | jq .
echo ""

echo "📋 Intermediate Certificate Details:"
curl -s -X POST ${BASE_URL}/api/certificates/details \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${INTERMEDIATE_CERT_NAME}\", \"type\": \"intermediate\"}" | jq '.certificateDetails | {thumbprintSHA256, subjectKeyIdentifier, authorityKeyIdentifier, subject, issuer, serialNumber}'
echo ""

echo "⛓️ Verifying Intermediate Chain..."
curl -s -X POST ${BASE_URL}/api/certificates/check \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${INTERMEDIATE_CERT_NAME}\", \"type\": \"intermediate\", \"parentName\": \"${ROOT_CERT_NAME}\"}" | jq .
echo ""

echo "🔐 Extracting Intermediate Private Key from Certificate Resource:"
curl -s -X POST ${BASE_URL}/api/certificates/extract-private-key \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${INTERMEDIATE_CERT_NAME}\", \"type\": \"intermediate\"}" | jq '{certificateName, thumbprint, privateKeyLength, certificateLength}'
echo ""

echo ""
echo "====================================="
echo ""

echo "Creating First TCU Leaf Certificate ..."
curl -s -X POST ${BASE_URL}/api/certificates/leaf \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${LEAF_CERT_1_NAME}\", \"parentName\": \"${INTERMEDIATE_CERT_NAME}\", \"cn\": \"app.api-demo.com\"}" | jq .
echo ""

echo "📋 Leaf Certificate Details:"
curl -s -X POST ${BASE_URL}/api/certificates/details \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${LEAF_CERT_1_NAME}\", \"type\": \"leaf\"}" | jq '.certificateDetails | {thumbprintSHA256, subjectKeyIdentifier, authorityKeyIdentifier, subject, issuer, serialNumber}'
echo ""

echo "⛓️ Verifying Complete Certificate Chain..."
curl -s -X POST ${BASE_URL}/api/certificates/check \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${LEAF_CERT_1_NAME}\", \"type\": \"leaf\", \"parentName\": \"${INTERMEDIATE_CERT_NAME}\"}" | jq .
echo ""

echo "🔐 Extracting Leaf Private Key from Certificate Resource:"
curl -s -X POST ${BASE_URL}/api/certificates/extract-private-key \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${LEAF_CERT_1_NAME}\", \"type\": \"leaf\"}" | jq '{certificateName, thumbprint, privateKeyLength, certificateLength}'
echo ""

echo ""
echo "====================================="
echo ""

echo "Creating Second TCU Leaf Certificate..."
curl -s -X POST ${BASE_URL}/api/certificates/leaf \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${LEAF_CERT_2_NAME}\", \"parentName\": \"${INTERMEDIATE_CERT_NAME}\", \"cn\": \"app.api-demo.com\"}" | jq .
echo ""

echo "📋 Leaf Certificate Details:"
curl -s -X POST ${BASE_URL}/api/certificates/details \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${LEAF_CERT_2_NAME}\", \"type\": \"leaf\"}" | jq '.certificateDetails | {thumbprintSHA256, subjectKeyIdentifier, authorityKeyIdentifier, subject, issuer, serialNumber}'
echo ""

echo "⛓️ Verifying Complete Certificate Chain..."
curl -s -X POST ${BASE_URL}/api/certificates/check \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${LEAF_CERT_2_NAME}\", \"type\": \"leaf\", \"parentName\": \"${INTERMEDIATE_CERT_NAME}\"}" | jq .
echo ""

echo "🔐 Extracting Leaf Private Key from Certificate Resource:"
curl -s -X POST ${BASE_URL}/api/certificates/extract-private-key \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${LEAF_CERT_2_NAME}\", \"type\": \"leaf\"}" | jq '{certificateName, thumbprint, privateKeyLength, certificateLength}'
echo ""