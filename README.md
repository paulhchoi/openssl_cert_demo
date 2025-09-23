# OpenSSL + Azure Key Vault Integration Demo

A demonstration of how to use OpenSSL and Azure Key Vault together to create and
manage X.509 certificates in the cloud.

## What This Demo Shows

1. **OpenSSL Certificate Generation**: Generate root, intermediate, and leaf
   certificates using OpenSSL
2. **Azure Key Vault Storage**: Store certificates and private keys securely in
   Azure Key Vault
3. **Certificate Chain Management**: Build and verify complete certificate
   chains
4. **REST API Integration**: Expose certificate operations through a simple API

## Quick Start

### Prerequisites

- Node.js 18+
- OpenSSL installed (`openssl version` should work)
- Azure Key Vault with access permissions
- Azure CLI configured (`az login`)

### Setup

1. **Install dependencies:**

   ```bash
   npm install
   npm run build
   ```

2. **Configure Azure Key Vault:**

   ```bash
   # Create .env file
   echo "AZURE_KEY_VAULT_NAME=your-vault-name" > .env
   ```

3. **Run the demo:**

In one terminal, start the api

```bash
npm run demo:api
```

Then in another, run the calls:

```bash
npm run demo:api-calls
```

## Demo Scenarios

### Scenario 1: Certificate Chain via CLI

Create a complete certificate hierarchy:

```bash
# 1. Create root CA
node dist/index.js generate-root --name demo-root --cn "Demo Root CA"

# 2. Create intermediate CA
node dist/index.js generate-intermediate \
--name demo-intermediate \
--parent-name demo-root \
--cn "Demo Intermediate CA"

# 3. Create leaf certificate
node dist/index.js generate-leaf \
--name demo-app \
--parent-name demo-intermediate \
--cn "app.demo.com"

# 4. Verify the chain
node dist/index.js check-certificate \
--name demo-app \
--type leaf \
--parent-name demo-intermediate
```

### Scenario 2: Certificate Chain via API

Start the API server and create certificates programmatically:

```bash
# Start server
npm run start:api

# Create certificate chain using curl
curl -X POST http://localhost:3000/api/certificates/root \
  -H "Content-Type: application/json" \
  -d '{"name": "api-root", "cn": "API Root CA"}'

curl -X POST http://localhost:3000/api/certificates/intermediate \
  -H "Content-Type: application/json" \
  -d '{"name": "api-intermediate", "parentName": "api-root", "cn": "API Intermediate CA"}'

curl -X POST http://localhost:3000/api/certificates/leaf \
  -H "Content-Type: application/json" \
  -d '{"name": "api-app", "parentName": "api-intermediate", "cn": "api.demo.com"}'

# Verify
curl -X POST http://localhost:3000/api/certificates/check \
  -H "Content-Type: application/json" \
  -d '{"name": "api-app", "type": "leaf", "parentName": "api-intermediate"}'
```

## Key Integration Points

### OpenSSL Operations

- **Certificate Generation**: Uses `openssl req` for certificate requests
- **Certificate Signing**: Uses `openssl ca` for signing certificates
- **Chain Verification**: Uses `openssl verify` for validation
- **Key Generation**: Uses `openssl genrsa` for RSA private keys

### Azure Key Vault Integration

- **Secret Storage**: Private keys and certificates stored as Key Vault secrets
- **Naming Convention**: `key-{type}-{name}` for keys, `cert-{type}-{name}` for
  certificates
- **Secure Access**: Uses Azure DefaultAzureCredential for authentication
- **Certificate Resources**: Optional storage as managed Certificate resources

## Available Commands

### Core Commands

- `generate-root` - Create self-signed root CA
- `generate-intermediate` - Create intermediate CA signed by parent
- `generate-leaf` - Create end-entity certificate signed by parent CA
- `check-certificate` - Validate certificate and verify chain

### API Endpoints

- `POST /api/certificates/root` - Generate root certificate
- `POST /api/certificates/intermediate` - Generate intermediate certificate
- `POST /api/certificates/leaf` - Generate leaf certificate
- `POST /api/certificates/check` - Verify certificate chain
- `POST /api/certificates/details` - Get certificate details
- `POST /api/certificates/extract-private-key` - Extract private key from
  Certificate resource

## What Gets Stored in Azure Key Vault

Each certificate is stored as a **native Azure Key Vault Certificate resource**:

- **Certificate Resource**: `cert-{type}-{name}` - Contains both certificate and
  private key in PFX format
- **Private Key Access**: Available through Certificate API or extraction
  endpoints

Example for a root certificate named "demo-root":

- `cert-root-demo-root` - Azure Key Vault Certificate resource (includes
  certificate + private key)

### Private Key Extraction

Private keys can be extracted from Certificate resources using:

- **CLI**: `node dist/index.js extract-private-key --name demo-root --type root`
- **API**: `POST /api/certificates/extract-private-key`

## Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────────┐
│   Your App      │───▶│  This Demo       │───▶│  Azure Key Vault    │
│                 │    │                  │    │                     │
│ • CLI commands  │    │ • OpenSSL calls  │    │ • Secure storage    │
│ • API requests  │    │ • Certificate     │    │ • Key management    │
│                 │    │   generation     │    │ • Access control    │
└─────────────────┘    └──────────────────┘    └─────────────────────┘
```

This demo bridges the gap between local OpenSSL certificate operations and
cloud-based secure storage, showing how to integrate these technologies in a
production-ready way.
