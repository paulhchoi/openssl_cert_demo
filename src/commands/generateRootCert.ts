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

  // Always store as Certificate resource (pure Certificate approach)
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

  // eslint-disable-next-line no-console
  console.log(`✅ Stored as Key Vault Certificate: cert-root-${args.name}`);
  // eslint-disable-next-line no-console
  console.log(
    `   📦 Contains: Certificate + Private Key (accessible via Certificate API)`,
  );

  const details = await x509TextFromPem(certificatePem);
  if (details.sha256Fingerprint) {
    // eslint-disable-next-line no-console
    console.log(`Fingerprint (SHA256): ${details.sha256Fingerprint}`);
  }
}
