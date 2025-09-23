import "dotenv/config";
import {
  generateIntermediateSigned,
  type SubjectOptions,
  buildPfx,
  x509TextFromPem,
} from "../services/openssl.js";
import {
  createCertificateClientFromEnv,
  importPfxAsCertificate,
} from "../services/azureCertificates.js";
import { extractPrivateKeyFromCertificateSecret } from "../services/certificatePrivateKey.js";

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

  // Fetch parent certificate and private key from Certificate resource
  const parentCertNames = [
    `cert-root-${args.parentName}`,
    `cert-intermediate-${args.parentName}`,
  ];

  let parentCertData;
  for (const certName of parentCertNames) {
    try {
      parentCertData = await extractPrivateKeyFromCertificateSecret(
        certName,
        "", // Assuming no password for demo
      );
      console.log(`📋 Found parent certificate: ${certName}`);
      break;
    } catch (error) {
      // Try next certificate name
      continue;
    }
  }

  if (!parentCertData) {
    throw new Error(
      `Could not find parent certificate for name: ${
        args.parentName
      }. Checked: ${parentCertNames.join(", ")}`,
    );
  }

  const { privateKeyPem: parentKey, certificatePem: parentCert } =
    parentCertData;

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

  // Always store as Certificate resource (pure Certificate approach)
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

  // eslint-disable-next-line no-console
  console.log(
    `✅ Stored as Key Vault Certificate: cert-intermediate-${args.name}`,
  );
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
