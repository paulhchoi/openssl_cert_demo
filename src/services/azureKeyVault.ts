import {
  DefaultAzureCredential,
  ClientSecretCredential,
} from "@azure/identity";
import { SecretClient } from "@azure/keyvault-secrets";

export interface KeyVaultConfig {
  vaultName: string;
  clientId?: string;
  clientSecret?: string;
  tenantId?: string;
}

export function createSecretClientFromEnv(): SecretClient {
  const vaultName = process.env.AZURE_KEY_VAULT_NAME;
  if (!vaultName) {
    throw new Error("AZURE_KEY_VAULT_NAME is required");
  }
  const url = `https://${vaultName}.vault.azure.net`;

  const { AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, AZURE_TENANT_ID } = process.env;

  let credential: DefaultAzureCredential | ClientSecretCredential;
  if (AZURE_CLIENT_ID && AZURE_CLIENT_SECRET && AZURE_TENANT_ID) {
    credential = new ClientSecretCredential(
      AZURE_TENANT_ID,
      AZURE_CLIENT_ID,
      AZURE_CLIENT_SECRET,
    );
  } else {
    credential = new DefaultAzureCredential();
  }

  return new SecretClient(url, credential);
}

export async function setPemSecret(
  client: SecretClient,
  name: string,
  pem: string,
): Promise<void> {
  // store as base64 of the utf8 pem for portability
  const value = Buffer.from(pem, "utf8").toString("base64");
  await client.setSecret(name, value);
}

export async function getPemSecret(
  client: SecretClient,
  name: string,
): Promise<string | undefined> {
  try {
    const secret = await client.getSecret(name);
    if (!secret.value) return undefined;
    return Buffer.from(secret.value, "base64").toString("utf8");
  } catch (err: any) {
    // Gracefully handle not found
    if (err?.statusCode === 404 || err?.code === "SecretNotFound")
      return undefined;
    throw err;
  }
}
