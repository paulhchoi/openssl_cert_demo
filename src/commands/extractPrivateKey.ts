import "dotenv/config";
import { extractPrivateKeyFromCertificateSecret } from "../services/certificatePrivateKey.js";

interface Args {
  name: string;
  type: "root" | "intermediate" | "leaf";
  pfxPassword?: string;
  format?: "pem" | "json";
}

export async function runExtractPrivateKey(args: Args): Promise<void> {
  const certificateName = `cert-${args.type}-${args.name}`;

  try {
    const certData = await extractPrivateKeyFromCertificateSecret(
      certificateName,
      args.pfxPassword || "",
    );

    if (args.format === "json") {
      // eslint-disable-next-line no-console
      console.log(
        JSON.stringify(
          {
            certificateName,
            thumbprint: certData.thumbprint,
            privateKeyLength: certData.privateKeyPem.length,
            certificateLength: certData.certificatePem.length,
            privateKey: certData.privateKeyPem,
            certificate: certData.certificatePem,
          },
          null,
          2,
        ),
      );
    } else {
      // eslint-disable-next-line no-console
      console.log(`🔐 Private Key Extraction: ${certificateName}`);
      // eslint-disable-next-line no-console
      console.log("═".repeat(60));
      // eslint-disable-next-line no-console
      console.log(`Certificate Name: ${certificateName}`);
      // eslint-disable-next-line no-console
      console.log(`Thumbprint: ${certData.thumbprint}`);
      // eslint-disable-next-line no-console
      console.log(`Private Key Length: ${certData.privateKeyPem.length} chars`);
      // eslint-disable-next-line no-console
      console.log(
        `Certificate Length: ${certData.certificatePem.length} chars`,
      );
      // eslint-disable-next-line no-console
      console.log("");
      // eslint-disable-next-line no-console
      console.log("Private Key (PEM):");
      // eslint-disable-next-line no-console
      console.log("─".repeat(30));
      // eslint-disable-next-line no-console
      console.log(certData.privateKeyPem);
      // eslint-disable-next-line no-console
      console.log("");
      // eslint-disable-next-line no-console
      console.log("Certificate (PEM):");
      // eslint-disable-next-line no-console
      console.log("─".repeat(30));
      // eslint-disable-next-line no-console
      console.log(certData.certificatePem);
      // eslint-disable-next-line no-console
      console.log("═".repeat(60));
    }
  } catch (error) {
    console.error(`❌ Failed to extract private key from ${certificateName}:`);
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
