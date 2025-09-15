import {
  DefaultAzureCredential,
  ClientSecretCredential,
} from "@azure/identity";
import {
  CertificateClient,
  WellKnownIssuer,
} from "@azure/keyvault-certificates";

export function createCertificateClientFromEnv(): CertificateClient {
  const vaultName = process.env.AZURE_KEY_VAULT_NAME;
  if (!vaultName) throw new Error("AZURE_KEY_VAULT_NAME is required");
  const url = `https://${vaultName}.vault.azure.net`;

  const { AZURE_CLIENT_ID, AZURE_CLIENT_SECRET, AZURE_TENANT_ID } = process.env;
  const credential =
    AZURE_CLIENT_ID && AZURE_CLIENT_SECRET && AZURE_TENANT_ID
      ? new ClientSecretCredential(
          AZURE_TENANT_ID,
          AZURE_CLIENT_ID,
          AZURE_CLIENT_SECRET,
        )
      : new DefaultAzureCredential();

  return new CertificateClient(url, credential);
}

export async function importPfxAsCertificate(
  client: CertificateClient,
  name: string,
  pfxBytes: Uint8Array,
  password?: string,
): Promise<void> {
  await client.importCertificate(name, pfxBytes, {
    ...(password !== undefined ? { password } : {}),
    policy: {
      issuerName: WellKnownIssuer.Unknown,
      contentType: "application/x-pkcs12",
    },
  });
}
