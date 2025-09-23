import "dotenv/config";
import {
  createSecretClientFromEnv,
  getPemSecret,
  setPemSecret,
} from "../services/azureKeyVault.js";
import {
  generateIntermediateSigned,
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

export async function runGenerateIntermediate(args: Args): Promise<void> {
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

  // Try explicit PEM secrets first to avoid managed secret content types
  const pemCandidates = [
    `cert-pem-root-${args.parentName}`,
    `cert-pem-intermediate-${args.parentName}`,
    `cert-root-${args.parentName}`,
    `cert-intermediate-${args.parentName}`,
  ];
  let parentCert: string | undefined;
  for (const name of pemCandidates) {
    const candidate = await getPemSecret(secretClient, name);
    if (candidate && candidate.includes("-----BEGIN CERTIFICATE-----")) {
      parentCert = candidate;
      break;
    }
  }

  // Fallback: if certificate PEM secret isn't present, try fetching the Key Vault Certificate resource and convert DER to PEM
  if (!parentCert) {
    const certClient = createCertificateClientFromEnv();
    const tryNames = [
      `cert-root-${args.parentName}`,
      `cert-intermediate-${args.parentName}`,
    ];
    for (const candidate of tryNames) {
      try {
        const kvCert = await certClient.getCertificate(candidate);
        if (kvCert.cer && kvCert.cer.byteLength > 0) {
          parentCert = await derCertToPem(kvCert.cer);
          break;
        }
      } catch {
        // ignore and continue to next candidate
      }
    }
  }

  if (!parentKey || !parentCert) {
    throw new Error(
      `Could not find parent key/cert for name: ${args.parentName}. Checked secrets key-*/cert-* and Certificate resources.`,
    );
  }

  const { privateKeyPem, certificatePem } = await generateIntermediateSigned(
    subject,
    parentKey,
    parentCert,
    args.days ?? 3650,
  );

  console.log(
    `Generated intermediate private key: ${privateKeyPem.length} chars`,
  );
  console.log(
    `Generated intermediate certificate: ${certificatePem.length} chars`,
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
      `cert-intermediate-${args.name}`,
      pfx,
      args.pfxPassword ?? "",
    );
    // Store private key separately
    await setPemSecret(
      secretClient,
      `key-intermediate-${args.name}`,
      privateKeyPem,
    );
    await setPemSecret(
      secretClient,
      `cert-pem-intermediate-${args.name}`,
      certificatePem,
    );
    // eslint-disable-next-line no-console
    console.log(
      `Imported certificate: cert-intermediate-${args.name} (Key Vault Certificate)`,
    );
  } else {
    await setPemSecret(
      secretClient,
      `key-intermediate-${args.name}`,
      privateKeyPem,
    );
    await setPemSecret(
      secretClient,
      `cert-intermediate-${args.name}`,
      certificatePem,
    );
    // eslint-disable-next-line no-console
    console.log(
      `Stored secrets:\n  key-intermediate-${args.name}\n  cert-intermediate-${args.name}`,
    );
  }
}
