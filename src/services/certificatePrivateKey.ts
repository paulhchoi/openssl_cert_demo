import { mkdtemp, writeFile, rm, readFile } from "fs/promises";
import { join } from "path";
import { tmpdir } from "os";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export interface CertificateWithPrivateKey {
  certificatePem: string;
  privateKeyPem: string;
  thumbprint: string;
}

/**
 * Extract private key from Azure Key Vault Certificate resource
 * When you import a certificate to Key Vault, it automatically creates a secret
 * with the same name that contains the PFX data (certificate + private key)
 */
export async function extractPrivateKeyFromCertificateSecret(
  certificateName: string,
  pfxPassword: string = "",
): Promise<CertificateWithPrivateKey> {
  // Import here to avoid circular dependencies
  const { createSecretClientFromEnv } = await import("./azureKeyVault.js");

  const secretClient = createSecretClientFromEnv();

  // When a certificate is imported, Key Vault creates a secret with the same name
  // This secret contains the PFX data (certificate + private key)
  const secret = await secretClient.getSecret(certificateName);

  if (!secret.value) {
    throw new Error(
      `No PFX data found in certificate secret ${certificateName}`,
    );
  }

  // The secret value contains base64-encoded PFX data
  return await pfxToPem(secret.value, pfxPassword);
}

/**
 * Convert PFX (base64) to separate PEM certificate and private key
 */
async function pfxToPem(
  pfxBase64: string,
  password: string = "",
): Promise<CertificateWithPrivateKey> {
  const workDir = await mkdtemp(join(tmpdir(), "pfx-extract-"));
  const pfxPath = join(workDir, "cert.pfx");
  const certPath = join(workDir, "cert.pem");
  const keyPath = join(workDir, "key.pem");

  try {
    // Write PFX file
    const pfxBuffer = Buffer.from(pfxBase64, "base64");
    await writeFile(pfxPath, pfxBuffer);

    // Extract certificate
    const certCmd = password
      ? `openssl pkcs12 -in "${pfxPath}" -clcerts -nokeys -out "${certPath}" -passin pass:"${password}"`
      : `openssl pkcs12 -in "${pfxPath}" -clcerts -nokeys -out "${certPath}" -passin pass:`;

    await execAsync(certCmd);

    // Extract private key
    const keyCmd = password
      ? `openssl pkcs12 -in "${pfxPath}" -nocerts -nodes -out "${keyPath}" -passin pass:"${password}"`
      : `openssl pkcs12 -in "${pfxPath}" -nocerts -nodes -out "${keyPath}" -passin pass:`;

    await execAsync(keyCmd);

    // Read the extracted files
    const certificatePem = await readFile(certPath, "utf8");
    const privateKeyPem = await readFile(keyPath, "utf8");

    // Get thumbprint
    const { stdout: thumbprintOutput } = await execAsync(
      `openssl x509 -in "${certPath}" -noout -fingerprint -sha256`,
    );
    const thumbprint = thumbprintOutput.trim().split("=")[1] || "";

    return {
      certificatePem: certificatePem.trim(),
      privateKeyPem: privateKeyPem.trim(),
      thumbprint,
    };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
