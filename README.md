# OpenSSL Certificate Demo

A TypeScript project for generating and managing X.509 certificates using
OpenSSL, with Azure Key Vault integration for secure storage and management.

## Features

- **Certificate Hierarchy Support**: Generate root, intermediate, and leaf
  certificates
- **Azure Key Vault Integration**: Store certificates as secrets or managed
  Certificate resources
- **Certificate Validation**: Check validity, chain verification, and extract
  identifiers
- **OpenSSL Integration**: Uses OpenSSL for all certificate operations
- **TypeScript**: Fully typed with comprehensive error handling

## Prerequisites

- Node.js 18+
- OpenSSL installed and available in PATH
- Azure Key Vault with appropriate permissions
- Azure CLI configured (for Key Vault access)

## Environment Setup

Create a `.env` file with your Azure Key Vault configuration:

```bash
AZURE_KEY_VAULT_NAME=your-vault-name
AZURE_CLIENT_ID=your-client-id          # Optional: for service principal auth
AZURE_CLIENT_SECRET=your-client-secret  # Optional: for service principal auth
AZURE_TENANT_ID=your-tenant-id         # Optional: for service principal auth
```

If not using service principal, the tool will use DefaultAzureCredential (Azure
CLI, Managed Identity, etc.).

## Installation

```bash
npm install
npm run build
```

## Commands

### 1. Generate Root Certificate

Creates a self-signed root CA certificate.

```bash
# Basic usage
node dist/index.js generate-root --name my-root --cn "My Root CA"

# With full subject details
node dist/index.js generate-root \
  --name my-root \
  --cn "My Root CA" \
  --ou "IT Department" \
  --o "My Company" \
  --c "US" \
  --days 3650

# Import as Key Vault Certificate resource
node dist/index.js generate-root \
  --name my-root \
  --cn "My Root CA" \
  --as-certificate \
  --pfx-password "changeit"
```

**Options:**

- `--name`: Logical name for the certificate (required)
- `--cn`: Common Name (required)
- `--ou`: Organizational Unit
- `--o`: Organization
- `--l`: Locality
- `--st`: State/Province
- `--c`: Country
- `--days`: Validity period in days (default: 3650)
- `--as-certificate`: Import as Key Vault Certificate resource
- `--pfx-password`: Password for PFX when importing as certificate

**Stores:**

- `key-root-{name}`: Private key (PEM)
- `cert-root-{name}`: Certificate (PEM)
- `cert-pem-root-{name}`: Certificate (PEM, when using --as-certificate)

### 2. Generate Intermediate Certificate

Creates an intermediate CA certificate signed by a parent (root or another
intermediate).

```bash
# Basic usage
node dist/index.js generate-intermediate \
  --name my-intermediate \
  --parent-name my-root \
  --cn "My Intermediate CA"

# Import as Key Vault Certificate resource
node dist/index.js generate-intermediate \
  --name my-intermediate \
  --parent-name my-root \
  --cn "My Intermediate CA" \
  --as-certificate
```

**Options:**

- `--name`: Logical name for the intermediate certificate (required)
- `--parent-name`: Name of the parent certificate (required)
- `--cn`: Common Name (required)
- `--ou`, `--o`, `--l`, `--st`, `--c`: Subject details
- `--days`: Validity period (default: 3650)
- `--as-certificate`: Import as Key Vault Certificate resource
- `--pfx-password`: Password for PFX

**Stores:**

- `key-intermediate-{name}`: Private key (PEM)
- `cert-intermediate-{name}`: Certificate (PEM)
- `cert-pem-intermediate-{name}`: Certificate (PEM, when using --as-certificate)

### 3. Generate Leaf Certificate

Creates an end-entity (leaf) certificate signed by a parent CA. Leaf
certificates cannot sign other certificates.

```bash
# Basic usage
node dist/index.js generate-leaf \
  --name my-app \
  --parent-name my-intermediate \
  --cn "app.example.com"

# With extended validity
node dist/index.js generate-leaf \
  --name my-app \
  --parent-name my-intermediate \
  --cn "app.example.com" \
  --days 365 \
  --as-certificate
```

**Options:**

- `--name`: Logical name for the leaf certificate (required)
- `--parent-name`: Name of the parent certificate (required)
- `--cn`: Common Name (required)
- `--ou`, `--o`, `--l`, `--st`, `--c`: Subject details
- `--days`: Validity period (default: 825)
- `--as-certificate`: Import as Key Vault Certificate resource
- `--pfx-password`: Password for PFX

**Stores:**

- `key-leaf-{name}`: Private key (PEM)
- `cert-leaf-{name}`: Certificate (PEM)
- `cert-pem-leaf-{name}`: Certificate (PEM, when using --as-certificate)

**Certificate Properties:**

- `basicConstraints = critical, CA:false` (cannot sign other certificates)
- `keyUsage = critical, digitalSignature, keyEncipherment`
- `extendedKeyUsage = serverAuth, clientAuth`

### 4. Check Certificate

Validates certificate properties and optionally verifies the certificate chain.

```bash
# Check validity only
node dist/index.js check-certificate --name my-root --type root

# Check with chain verification
node dist/index.js check-certificate \
  --name my-intermediate \
  --type intermediate \
  --parent-name my-root

# Check leaf certificate
node dist/index.js check-certificate \
  --name my-app \
  --type leaf \
  --parent-name my-intermediate
```

**Options:**

- `--name`: Certificate name (required)
- `--type`: Certificate type - `root`, `intermediate`, or `leaf` (required)
- `--parent-name`: Parent certificate name for chain verification

**Output:**

- Validity window (notBefore/notAfter)
- Chain verification status (if parent specified)
- Revocation status (always "Not tracked" in this demo)

### 5. Show Identifiers

Extracts and displays Subject Key Identifier (SKID) and Authority Key Identifier
(AKID) from certificates.

```bash
# Show identifiers for root certificate
node dist/index.js show-identifiers --name my-root --type root

# Show identifiers for intermediate certificate
node dist/index.js show-identifiers --name my-intermediate --type intermediate

# Show identifiers for leaf certificate
node dist/index.js show-identifiers --name my-app --type leaf
```

**Options:**

- `--name`: Certificate name (required)
- `--type`: Certificate type - `root`, `intermediate`, or `leaf` (required)

**Output:**

- SKID: Subject Key Identifier (if present)
- AKID: Authority Key Identifier (if present)

## Certificate Storage

### Secret Storage

When not using `--as-certificate`, certificates are stored as Azure Key Vault
secrets:

- Private keys: `key-{type}-{name}`
- Certificates: `cert-{type}-{name}` (base64-encoded PEM)

### Certificate Resource Storage

When using `--as-certificate`, certificates are imported as Key Vault
Certificate resources:

- Certificate resource: `cert-{type}-{name}`
- Private key secret: `key-{type}-{name}` (for convenience)
- PEM certificate secret: `cert-pem-{type}-{name}` (for convenience)

## REST API

The project includes a REST API server that exposes all certificate operations
as HTTP endpoints.

### Starting the API Server

```bash
# Development mode
npm run dev:api

# Production mode
npm run build
npm run start:api
```

The API server runs on port 3000 by default (configurable via `PORT` environment
variable).

### API Endpoints

#### Health Check

```http
GET /health
```

#### Generate Root Certificate

```http
POST /api/certificates/root
Content-Type: application/json

{
  "name": "my-root",
  "cn": "My Root CA",
  "ou": "IT Department",
  "o": "My Company",
  "c": "US",
  "days": 3650,
  "asCertificate": true,
  "pfxPassword": "changeit"
}
```

#### Generate Intermediate Certificate

```http
POST /api/certificates/intermediate
Content-Type: application/json

{
  "name": "my-intermediate",
  "parentName": "my-root",
  "cn": "My Intermediate CA",
  "days": 3650,
  "asCertificate": true
}
```

#### Generate Leaf Certificate

```http
POST /api/certificates/leaf
Content-Type: application/json

{
  "name": "my-app",
  "parentName": "my-intermediate",
  "cn": "app.example.com",
  "days": 825,
  "asCertificate": true
}
```

#### Check Certificate

```http
POST /api/certificates/check
Content-Type: application/json

{
  "name": "my-app",
  "type": "leaf",
  "parentName": "my-intermediate"
}
```

**Response:**

```json
{
  "success": true,
  "name": "my-app",
  "type": "leaf",
  "parentName": "my-intermediate",
  "validity": "notBefore=2025-01-15T10:00:00.000Z notAfter=2027-12-20T10:00:00.000Z",
  "chainVerification": "OK",
  "revocationStatus": "Not tracked (no CRL/OCSP configured in this demo)."
}
```

#### Get Certificate Identifiers

```http
POST /api/certificates/identifiers
Content-Type: application/json

{
  "name": "my-app",
  "type": "leaf"
}
```

**Response:**

```json
{
  "success": true,
  "name": "my-app",
  "type": "leaf",
  "identifiers": {
    "subjectKeyIdentifier": "AB:CD:EF:12:34:56:78:90",
    "authorityKeyIdentifier": "12:34:56:78:90:AB:CD:EF"
  }
}
```

### API Examples

#### Complete Certificate Hierarchy via API

```bash
# 1. Create root CA
curl -X POST http://localhost:3000/api/certificates/root \
  -H "Content-Type: application/json" \
  -d '{
    "name": "company-root",
    "cn": "Company Root CA",
    "asCertificate": true
  }'

# 2. Create intermediate CA
curl -X POST http://localhost:3000/api/certificates/intermediate \
  -H "Content-Type: application/json" \
  -d '{
    "name": "company-intermediate",
    "parentName": "company-root",
    "cn": "Company Intermediate CA",
    "asCertificate": true
  }'

# 3. Create leaf certificate
curl -X POST http://localhost:3000/api/certificates/leaf \
  -H "Content-Type: application/json" \
  -d '{
    "name": "web-app",
    "parentName": "company-intermediate",
    "cn": "webapp.company.com",
    "asCertificate": true
  }'

# 4. Verify the chain
curl -X POST http://localhost:3000/api/certificates/check \
  -H "Content-Type: application/json" \
  -d '{
    "name": "web-app",
    "type": "leaf",
    "parentName": "company-intermediate"
  }'
```

## Development

```bash
# Run CLI in development mode
npm run dev

# Run API server in development mode
npm run dev:api

# Run specific command in development
ts-node src/index.ts generate-root --name test-root --cn "Test Root"

# Build
npm run build

# Lint
npm run lint
```

## Certificate Hierarchy Example

```bash
# 1. Create root CA
node dist/index.js generate-root --name company-root --cn "Company Root CA" --as-certificate

# 2. Create intermediate CA
node dist/index.js generate-intermediate \
  --name company-intermediate \
  --parent-name company-root \
  --cn "Company Intermediate CA" \
  --as-certificate

# 3. Create leaf certificate
node dist/index.js generate-leaf \
  --name web-app \
  --parent-name company-intermediate \
  --cn "webapp.company.com" \
  --as-certificate

# 4. Verify the chain
node dist/index.js check-certificate \
  --name web-app \
  --type leaf \
  --parent-name company-intermediate
```

## Troubleshooting

### Certificate Not Found

- Ensure the certificate name matches exactly
- Check if using `--as-certificate` flag when the cert was created
- Verify Azure Key Vault permissions

### Chain Verification Failed

- Ensure parent certificate exists
- Check parent certificate name spelling
- Verify parent certificate is valid and not expired

### OpenSSL Errors

- Ensure OpenSSL is installed and in PATH
- Check certificate format and validity
- Verify private key matches certificate

## Security Notes

- Private keys are stored securely in Azure Key Vault
- Use strong PFX passwords when importing certificates
- Regularly rotate certificates before expiration
- Monitor certificate usage and access patterns
- Consider using Azure Key Vault's soft delete and purge protection

## License

ISC
