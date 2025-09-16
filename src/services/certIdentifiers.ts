import { createSecretClientFromEnv, getPemSecret } from "./azureKeyVault.js";
import { createCertificateClientFromEnv } from "./azureCertificates.js";
import { derCertToPem, x509TextFromPem } from "./openssl.js";

export type CertType = "root" | "intermediate" | "leaf";

export interface X509Identifiers {
  subjectKeyIdentifier?: string;
  authorityKeyIdentifier?: string;
}

async function fetchCertPemFromVault(
  name: string,
  type: CertType,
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
  // Fallback to KV Certificate resource (DER)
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

function parseIdentifiersFromText(text: string): X509Identifiers {
  const result: X509Identifiers = {};

  const lines = text.split(/\r?\n/);

  function extractBlock(headerRegex: RegExp): string {
    const startIdx = lines.findIndex(l => headerRegex.test(l));
    if (startIdx === -1) return "";
    const block: string[] = [];
    for (let i = startIdx + 1; i < lines.length; i++) {
      const line = lines[i] ?? "";
      if (/^\s*$/.test(line)) break; // blank line ends the section
      if (/^\s*X509v3\s+/i.test(line)) break; // next extension header
      block.push(line);
    }
    return block.join("\n");
  }

  // Subject Key Identifier
  const skidHeader = /Subject Key Identifier/i;
  let skid = extractBlock(skidHeader).match(
    /([0-9A-F]{2}(?::[0-9A-F]{2}){7,})/i,
  )?.[1];
  if (!skid) {
    // Fallback: look for inline after header
    skid =
      text.match(
        /Subject Key Identifier:?[^\n]*\n?\s*([0-9A-F]{2}(?::[0-9A-F]{2}){7,})/i,
      )?.[1] ?? undefined;
  }
  if (skid) result.subjectKeyIdentifier = skid.trim();

  // Authority Key Identifier
  const akidHeader = /Authority Key Identifier/i;
  let akidBlock = extractBlock(akidHeader);
  let akid = akidBlock.match(
    /keyid:\s*([0-9A-F]{2}(?::[0-9A-F]{2}){7,})/i,
  )?.[1];
  if (!akid) {
    // Fallback: inline keyid or any long hex sequence in the block
    akid = (text.match(
      /Authority Key Identifier:?[^\n]*?(?:\n[\s\S]*?)?keyid:\s*([0-9A-F:]+)/i,
    )?.[1] || akidBlock.match(/([0-9A-F]{2}(?::[0-9A-F]{2}){7,})/i)?.[1]) as
      | string
      | undefined;
  }
  if (akid) result.authorityKeyIdentifier = akid.trim();

  return result;
}

export async function getCertIdentifiersFromVault(
  name: string,
  type: CertType,
): Promise<X509Identifiers> {
  const pem = await fetchCertPemFromVault(name, type);
  if (!pem) {
    throw new Error(`Could not find certificate PEM for ${type}-${name}`);
  }
  const { text } = await x509TextFromPem(pem);
  return parseIdentifiersFromText(text);
}
