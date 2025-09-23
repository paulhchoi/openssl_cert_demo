#!/bin/bash

# Demo script showing API usage
# Start the API server first with: npm run demo:api

BASE_URL="http://localhost:3000"

ROOT_CERT_NAME="API-ROOT-0925"
INTERMEDIATE_CERT_NAME="API-INTERMEDIATE-0925"
LEAF_CERT_NAME="API-APP-0925"

echo "🌐 OpenSSL + Azure Key Vault API Demo"
echo "====================================="
echo ""

echo "1)  Creating Root CA..."
curl -s -X POST ${BASE_URL}/api/certificates/root \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${ROOT_CERT_NAME}\", \"cn\": \"API Demo Root CA\"}" | jq .
echo ""

echo "📋 Root Certificate Details:"
curl -s -X POST ${BASE_URL}/api/certificates/details \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${ROOT_CERT_NAME}\", \"type\": \"root\"}" | jq '.certificateDetails | {thumbprintSHA256, subjectKeyIdentifier, authorityKeyIdentifier, subject, issuer, serialNumber}'
echo ""

echo "2)  Creating Intermediate CA..."
curl -s -X POST ${BASE_URL}/api/certificates/intermediate \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${INTERMEDIATE_CERT_NAME}\", \"parentName\": \"${ROOT_CERT_NAME}\", \"cn\": \"API Demo Intermediate CA\"}" | jq .
echo ""

echo "📋 Intermediate Certificate Details:"
curl -s -X POST ${BASE_URL}/api/certificates/details \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${INTERMEDIATE_CERT_NAME}\", \"type\": \"intermediate\"}" | jq '.certificateDetails | {thumbprintSHA256, subjectKeyIdentifier, authorityKeyIdentifier, subject, issuer, serialNumber}'
echo ""

echo "⛓️ Verifying Certificate Chain..."
curl -s -X POST ${BASE_URL}/api/certificates/check \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${INTERMEDIATE_CERT_NAME}\", \"type\": \"leaf\", \"parentName\": \"${ROOT_CERT_NAME}\"}" | jq .
echo ""

echo "3) Creating Leaf Certificate..."
curl -s -X POST ${BASE_URL}/api/certificates/leaf \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${LEAF_CERT_NAME}\", \"parentName\": \"${INTERMEDIATE_CERT_NAME}\", \"cn\": \"app.api-demo.com\"}" | jq .
echo ""

echo "📋 Leaf Certificate Details:"
curl -s -X POST ${BASE_URL}/api/certificates/details \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${LEAF_CERT_NAME}\", \"type\": \"leaf\"}" | jq '.certificateDetails | {thumbprintSHA256, subjectKeyIdentifier, authorityKeyIdentifier, subject, issuer, serialNumber}'
echo ""

echo "⛓️ Verifying Certificate Chain..."
curl -s -X POST ${BASE_URL}/api/certificates/check \
  -H "Content-Type: application/json" \
  -d "{\"name\": \"${LEAF_CERT_NAME}\", \"type\": \"leaf\", \"parentName\": \"${INTERMEDIATE_CERT_NAME}\"}" | jq .
echo ""

echo "====================================="
echo "Demo complete"