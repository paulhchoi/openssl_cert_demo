# Demo Application Summary

## What This Application Demonstrates

This streamlined demo shows the **core integration between OpenSSL and Azure Key
Vault** for certificate management:

1. **Certificate Generation**: Using OpenSSL to create X.509 certificates
2. **Secure Storage**: Storing certificates and private keys in Azure Key Vault
3. **Chain Management**: Building and verifying complete certificate chains
4. **API Integration**: Exposing operations through REST endpoints

## Key Demo Commands

### CLI Demo (One-liner)

```bash
npm run demo:cli
```

This creates a complete certificate chain: Root → Intermediate → Leaf, then
verifies it.

### API Demo

```bash
# Terminal 1: Start API server
npm run demo:api

# Terminal 2: Run API demo script
./demo-api-calls.sh
```

## What Was Removed (Simplified for Demo)

- ❌ `verifyKeyVault` command (debugging feature)
- ❌ `show-identifiers` command (SKID/AKID inspection)
- ❌ `/api/certificates/identifiers` endpoint
- ❌ Complex package.json scripts
- ❌ Verbose README documentation

## What Remains (Essential Demo Features)

- ✅ `generate-root` - Create self-signed root CA
- ✅ `generate-intermediate` - Create intermediate CA
- ✅ `generate-leaf` - Create end-entity certificate
- ✅ `check-certificate` - Verify certificate chains
- ✅ REST API with 4 core endpoints
- ✅ Azure Key Vault integration
- ✅ Clean, focused README

## Quick Start

```bash
# 1. Set up environment
echo "AZURE_KEY_VAULT_NAME=your-vault-name" > .env

# 2. Run CLI demo
npm run demo:cli

# 3. OR run API demo
npm run demo:api
# In another terminal:
./demo-api-calls.sh
```

## Demo Talking Points

1. **Local OpenSSL Operations**: Show how certificates are generated locally
2. **Cloud Storage**: Demonstrate secure storage in Azure Key Vault
3. **Chain Verification**: Show certificate chain validation
4. **API Integration**: Demonstrate programmatic access via REST API
5. **Security Benefits**: Highlight Key Vault's security features
