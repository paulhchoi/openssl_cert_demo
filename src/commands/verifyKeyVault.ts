import "dotenv/config";
import {
  createSecretClientFromEnv,
  getPemSecret,
  listSecrets,
} from "../services/azureKeyVault.js";

interface Args {
  name?: string;
  listAll?: boolean;
}

export async function runVerifyKeyVault(args: Args): Promise<void> {
  const client = createSecretClientFromEnv();

  if (args.listAll) {
    console.log("Listing all secrets in Azure Key Vault:");
    const allSecrets = await listSecrets(client);
    allSecrets.forEach(secret => console.log(`  - ${secret}`));
    return;
  }

  if (args.name) {
    console.log(`Checking secrets for: ${args.name}`);

    // Check for private key
    const keySecret = await getPemSecret(client, `key-root-${args.name}`);
    if (keySecret) {
      console.log(
        `✓ Found private key: key-root-${args.name} (${keySecret.length} chars)`,
      );
      console.log(`  First 50 chars: ${keySecret.substring(0, 50)}...`);
    } else {
      console.log(`✗ Private key not found: key-root-${args.name}`);
    }

    // Check for certificate
    const certSecret = await getPemSecret(client, `cert-root-${args.name}`);
    if (certSecret) {
      console.log(
        `✓ Found certificate: cert-root-${args.name} (${certSecret.length} chars)`,
      );
      console.log(`  First 50 chars: ${certSecret.substring(0, 50)}...`);
    } else {
      console.log(`✗ Certificate not found: cert-root-${args.name}`);
    }

    // Check for PEM certificate
    const pemCertSecret = await getPemSecret(
      client,
      `cert-pem-root-${args.name}`,
    );
    if (pemCertSecret) {
      console.log(
        `✓ Found PEM certificate: cert-pem-root-${args.name} (${pemCertSecret.length} chars)`,
      );
    } else {
      console.log(`✗ PEM certificate not found: cert-pem-root-${args.name}`);
    }

    // Check for intermediate keys
    const intKeySecret = await getPemSecret(
      client,
      `key-intermediate-${args.name}`,
    );
    if (intKeySecret) {
      console.log(
        `✓ Found intermediate private key: key-intermediate-${args.name} (${intKeySecret.length} chars)`,
      );
    } else {
      console.log(
        `✗ Intermediate private key not found: key-intermediate-${args.name}`,
      );
    }

    // Check for leaf keys
    const leafKeySecret = await getPemSecret(client, `key-leaf-${args.name}`);
    if (leafKeySecret) {
      console.log(
        `✓ Found leaf private key: key-leaf-${args.name} (${leafKeySecret.length} chars)`,
      );
    } else {
      console.log(`✗ Leaf private key not found: key-leaf-${args.name}`);
    }
  } else {
    console.log("Please specify --name <name> or --list-all");
  }
}


