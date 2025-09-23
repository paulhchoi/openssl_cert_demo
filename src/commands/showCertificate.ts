import "dotenv/config";
import {
  createSecretClientFromEnv,
  getPemSecret,
} from "../services/azureKeyVault.js";
import { createCertificateClientFromEnv } from "../services/azureCertificates.js";
import { derCertToPem } from "../services/openssl.js";
import { extractCertificateDetails } from "../services/certDetails.js";

interface Args {
  name: string;
  type: "root" | "intermediate" | "leaf";
  format?: "json" | "table";
}

async function fetchCertPem(
  name: string,
  type: "root" | "intermediate" | "leaf",
): Promise<string | undefined> {
  const secretClient = createSecretClientFromEnv();
  // Preferred order: explicit PEM secrets then default names
  const candidates = [
    type === "root"
      ? `cert-pem-root-${name}`
      : type === "intermediate"
      ? `cert-pem-intermediate-${name}`
      : `cert-pem-leaf-${name}`,
    type === "root"
      ? `cert-root-${name}`
      : type === "intermediate"
      ? `cert-intermediate-${name}`
      : `cert-leaf-${name}`,
  ];
  for (const key of candidates) {
    const v = await getPemSecret(secretClient, key);
    if (v && v.includes("-----BEGIN CERTIFICATE-----")) return v;
  }
  // Fallback to KV Certificate
  const certClient = createCertificateClientFromEnv();
  const certName =
    type === "root"
      ? `cert-root-${name}`
      : type === "intermediate"
      ? `cert-intermediate-${name}`
      : `cert-leaf-${name}`;
  try {
    const kvCert = await certClient.getCertificate(certName);
    if (kvCert.cer) return await derCertToPem(kvCert.cer);
  } catch {}
  return undefined;
}

export async function runShowCertificate(args: Args): Promise<void> {
  const certPem = await fetchCertPem(args.name, args.type);
  if (!certPem) {
    throw new Error(
      `Could not find certificate PEM for ${args.type}-${args.name}`,
    );
  }

  const details = await extractCertificateDetails(certPem);

  if (args.format === "json") {
    // eslint-disable-next-line no-console
    console.log(JSON.stringify(details, null, 2));
  } else {
    // eslint-disable-next-line no-console
    console.log(`📋 Certificate Details: ${args.type}-${args.name}`);
    // eslint-disable-next-line no-console
    console.log("═".repeat(50));
    // eslint-disable-next-line no-console
    console.log(`Subject: ${details.subject}`);
    // eslint-disable-next-line no-console
    console.log(`Issuer: ${details.issuer}`);
    // eslint-disable-next-line no-console
    console.log(`Serial Number: ${details.serialNumber}`);
    // eslint-disable-next-line no-console
    console.log(`Valid From: ${details.notBefore}`);
    // eslint-disable-next-line no-console
    console.log(`Valid Until: ${details.notAfter}`);
    // eslint-disable-next-line no-console
    console.log(`SHA256 Thumbprint: ${details.thumbprintSHA256}`);
    // eslint-disable-next-line no-console
    console.log(`SHA1 Thumbprint: ${details.thumbprintSHA1}`);
    if (details.subjectKeyIdentifier) {
      // eslint-disable-next-line no-console
      console.log(`Subject Key ID: ${details.subjectKeyIdentifier}`);
    }
    if (details.authorityKeyIdentifier) {
      // eslint-disable-next-line no-console
      console.log(`Authority Key ID: ${details.authorityKeyIdentifier}`);
    }
    // eslint-disable-next-line no-console
    console.log(`Signature Algorithm: ${details.signatureAlgorithm}`);
    // eslint-disable-next-line no-console
    console.log(
      `Public Key: ${details.publicKeyAlgorithm} ${details.publicKeySize}`,
    );
    if (details.basicConstraints) {
      // eslint-disable-next-line no-console
      console.log(`Basic Constraints: ${details.basicConstraints}`);
    }
    if (details.keyUsage && details.keyUsage.length > 0) {
      // eslint-disable-next-line no-console
      console.log(`Key Usage: ${details.keyUsage.join(", ")}`);
    }
    if (details.extendedKeyUsage && details.extendedKeyUsage.length > 0) {
      // eslint-disable-next-line no-console
      console.log(`Extended Key Usage: ${details.extendedKeyUsage.join(", ")}`);
    }
    // eslint-disable-next-line no-console
    console.log("═".repeat(50));
  }
}

export async function getCertificateDetailsAsJson(
  name: string,
  type: "root" | "intermediate" | "leaf",
): Promise<any> {
  const certPem = await fetchCertPem(name, type);
  if (!certPem) {
    throw new Error(`Could not find certificate PEM for ${type}-${name}`);
  }

  const details = await extractCertificateDetails(certPem);
  return {
    name,
    type,
    certificateDetails: details,
  };
}
