import "dotenv/config";
import {
  createSecretClientFromEnv,
  getPemSecret,
  setPemSecret,
} from "../services/azureKeyVault.js";
import {
  generateLeafSigned,
  type SubjectOptions,
  buildPfx,
  derCertToPem,
} from "../services/openssl.js";
import {
  createCertificateClientFromEnv,
  importPfxAsCertificate,
} from "../services/azureCertificates.js";

interface Args {
  name: string;
  parentName: string;
  cn: string;
  ou?: string;
  o?: string;
  l?: string;
  st?: string;
  c?: string;
  days?: number;
  asCertificate?: boolean;
  pfxPassword?: string;
}

export async function runGenerateLeaf(args: Args): Promise<void> {
  const subject: SubjectOptions = {
    commonName: args.cn,
    organizationalUnit: args.ou ?? undefined,
    organization: args.o ?? undefined,
    locality: args.l ?? undefined,
    stateOrProvince: args.st ?? undefined,
    country: args.c ?? undefined,
  };

  // Fetch parent key and certificate from Key Vault secrets
  const secretClient = createSecretClientFromEnv();
  const parentKey =
    (await getPemSecret(secretClient, `key-root-${args.parentName}`)) ??
    (await getPemSecret(secretClient, `key-intermediate-${args.parentName}`));

  // Try explicit PEM secrets first
  const pemCandidates = [
    `cert-pem-intermediate-${args.parentName}`,
    `cert-pem-root-${args.parentName}`,
    `cert-intermediate-${args.parentName}`,
    `cert-root-${args.parentName}`,
  ];
  let parentCert: string | undefined;
  for (const name of pemCandidates) {
    const candidate = await getPemSecret(secretClient, name);
    if (candidate && candidate.includes("-----BEGIN CERTIFICATE-----")) {
      parentCert = candidate;
      break;
    }
  }

  // Fallback: fetch Key Vault Certificate and convert DER to PEM
  if (!parentCert) {
    const certClient = createCertificateClientFromEnv();
    const tryNames = [
      `cert-intermediate-${args.parentName}`,
      `cert-root-${args.parentName}`,
    ];
    for (const candidate of tryNames) {
      try {
        const kvCert = await certClient.getCertificate(candidate);
        if (kvCert.cer && kvCert.cer.byteLength > 0) {
          parentCert = await derCertToPem(kvCert.cer);
          break;
        }
      } catch {
        // continue
      }
    }
  }

  if (!parentKey || !parentCert) {
    throw new Error(
      `Could not find parent key/cert for name: ${args.parentName}. Checked secrets key-*/cert-* and Certificate resources.`,
    );
  }

  const { privateKeyPem, certificatePem } = await generateLeafSigned(
    subject,
    parentKey,
    parentCert,
    args.days ?? 825,
  );

  if (args.asCertificate) {
    const certClient = createCertificateClientFromEnv();
    const pfx = await buildPfx(
      privateKeyPem,
      certificatePem,
      args.pfxPassword ?? "",
    );
    await importPfxAsCertificate(
      certClient,
      `cert-leaf-${args.name}`,
      pfx,
      args.pfxPassword ?? "",
    );
    // Store key and pem separately for convenience
    await setPemSecret(secretClient, `key-leaf-${args.name}`, privateKeyPem);
    await setPemSecret(
      secretClient,
      `cert-pem-leaf-${args.name}`,
      certificatePem,
    );
    // eslint-disable-next-line no-console
    console.log(
      `Imported certificate: cert-leaf-${args.name} (Key Vault Certificate)`,
    );
  } else {
    await setPemSecret(secretClient, `key-leaf-${args.name}`, privateKeyPem);
    await setPemSecret(secretClient, `cert-leaf-${args.name}`, certificatePem);
    // eslint-disable-next-line no-console
    console.log(
      `Stored secrets:\n  key-leaf-${args.name}\n  cert-leaf-${args.name}`,
    );
  }
}
