import "dotenv/config";
import {
  createSecretClientFromEnv,
  setPemSecret,
} from "../services/azureKeyVault.js";
import {
  generateSelfSignedRoot,
  x509TextFromPem,
  buildPfx,
} from "../services/openssl.js";
import {
  createCertificateClientFromEnv,
  importPfxAsCertificate,
} from "../services/azureCertificates.js";
import type { SubjectOptions } from "../services/openssl.js";

interface Args {
  name: string;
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

export async function runGenerateRoot(args: Args): Promise<void> {
  const subject: SubjectOptions = {
    commonName: args.cn,
    organizationalUnit: args.ou ?? undefined,
    organization: args.o ?? undefined,
    locality: args.l ?? undefined,
    stateOrProvince: args.st ?? undefined,
    country: args.c ?? undefined,
  };

  const { privateKeyPem, certificatePem } = await generateSelfSignedRoot(
    subject,
    args.days ?? 365,
  );

  console.log(`Generated private key: ${privateKeyPem.length} chars`);
  console.log(`Generated certificate: ${certificatePem.length} chars`);

  if (args.asCertificate) {
    // If a secret called cert-root-{name} already exists (from previous runs),
    // delete it or pick a different name to avoid collision, because importing
    // a Key Vault Certificate also creates a Secret with the same name.
    const certClient = createCertificateClientFromEnv();
    const pfx = await buildPfx(
      privateKeyPem,
      certificatePem,
      args.pfxPassword ?? "",
    );
    await importPfxAsCertificate(
      certClient,
      `cert-root-${args.name}`,
      pfx,
      args.pfxPassword ?? "",
    );
    // Also store the private key and PEM certificate as separate secrets for ease of reuse
    const secretClient = createSecretClientFromEnv();
    await setPemSecret(secretClient, `key-root-${args.name}`, privateKeyPem);
    // Avoid colliding with the managed secret created by the Certificate resource
    await setPemSecret(
      secretClient,
      `cert-pem-root-${args.name}`,
      certificatePem,
    );
    // eslint-disable-next-line no-console
    console.log(
      `Imported certificate: cert-root-${args.name} (Key Vault Certificate)`,
    );
  } else {
    const client = createSecretClientFromEnv();
    await setPemSecret(client, `key-root-${args.name}`, privateKeyPem);
    await setPemSecret(client, `cert-root-${args.name}`, certificatePem);
    // eslint-disable-next-line no-console
    console.log(`Stored secrets:
  key-root-${args.name}
  cert-root-${args.name}`);
  }

  const details = await x509TextFromPem(certificatePem);
  if (details.sha256Fingerprint) {
    // eslint-disable-next-line no-console
    console.log(`Fingerprint (SHA256): ${details.sha256Fingerprint}`);
  }
}
