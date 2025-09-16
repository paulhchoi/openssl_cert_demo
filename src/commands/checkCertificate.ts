import "dotenv/config";
import {
  createSecretClientFromEnv,
  getPemSecret,
} from "../services/azureKeyVault.js";
import { readValidity, verifyCertificateWithCA } from "../services/openssl.js";
import { createCertificateClientFromEnv } from "../services/azureCertificates.js";
import { derCertToPem } from "../services/openssl.js";

interface Args {
  name: string; // logical name without prefix
  type: "root" | "intermediate" | "leaf";
  parentName?: string; // for verify with parent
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

export async function runCheckCertificate(args: Args): Promise<void> {
  const certPem = await fetchCertPem(args.name, args.type);
  if (!certPem)
    throw new Error(
      `Could not find certificate PEM for ${args.type}-${args.name}`,
    );

  const validity = await readValidity(certPem);
  // eslint-disable-next-line no-console
  console.log(
    `Validity: notBefore=${validity.notBefore?.toISOString()} notAfter=${validity.notAfter?.toISOString()}`,
  );

  if (args.parentName) {
    // parent could be root or intermediate; try both
    const parentPem =
      (await fetchCertPem(args.parentName, "intermediate")) ||
      (await fetchCertPem(args.parentName, "root"));
    if (parentPem) {
      const verify = await verifyCertificateWithCA(certPem, parentPem);
      // eslint-disable-next-line no-console
      console.log(`Chain verification: ${verify.ok ? "OK" : "FAILED"}`);
      if (!verify.ok) {
        // eslint-disable-next-line no-console
        console.log(verify.output);
      }
    } else {
      // eslint-disable-next-line no-console
      console.log("Parent certificate not found; skipped chain verification.");
    }
  }

  // Revocation: we are not generating CRLs or OCSP here, so report as Not Tracked
  // eslint-disable-next-line no-console
  console.log(
    "Revocation status: Not tracked (no CRL/OCSP configured in this demo).",
  );
}
