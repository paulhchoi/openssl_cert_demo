import { exec as execCb } from "node:child_process";
import { mkdtemp, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execCb);

export interface SubjectOptions {
  commonName: string;
  organizationalUnit?: string | undefined;
  organization?: string | undefined;
  locality?: string | undefined;
  stateOrProvince?: string | undefined;
  country?: string | undefined;
}

export interface GeneratedCert {
  privateKeyPem: string;
  certificatePem: string;
}

function buildSubject(opts: SubjectOptions): string {
  const parts: string[] = [];
  if (opts.country) parts.push(`/C=${opts.country}`);
  if (opts.stateOrProvince) parts.push(`/ST=${opts.stateOrProvince}`);
  if (opts.locality) parts.push(`/L=${opts.locality}`);
  if (opts.organization) parts.push(`/O=${opts.organization}`);
  if (opts.organizationalUnit) parts.push(`/OU=${opts.organizationalUnit}`);
  parts.push(`/CN=${opts.commonName}`);
  return parts.join("");
}

export async function generateSelfSignedRoot(
  subject: SubjectOptions,
  days: number = 365,
): Promise<GeneratedCert> {
  let cmd;
  const workDir = await mkdtemp(join(tmpdir(), "ca-root-"));
  const keyPath = join(workDir, "root.key.pem");
  const certPath = join(workDir, "root.cert.pem");
  const extPath = join(workDir, "v3_ca_ext.cnf");
  const csrPath = join(workDir, "root.csr.pem");

  try {
    const subj = buildSubject(subject);

    cmd = `openssl genrsa -out "${keyPath}" 4096`;
    console.log(cmd);
    await exec(cmd);

    // v3 CA extensions for a root CA
    const extContent = [
      "[ v3_ca ]",
      "basicConstraints = critical, CA:true",
      "keyUsage = critical, digitalSignature, cRLSign, keyCertSign",
      "subjectKeyIdentifier = hash",
      "authorityKeyIdentifier = keyid,issuer",
    ].join("\n");
    await writeFile(extPath, extContent, "utf8");

    // Create CSR
    cmd = `openssl req -new -key "${keyPath}" -subj "${subj}" -out "${csrPath}"`;
    console.log(cmd);
    await exec(cmd);

    // Self-sign CSR with CA extensions
    cmd = `openssl x509 -req -in "${csrPath}" -signkey "${keyPath}" -sha256 -days ${days} -out "${certPath}" -extfile "${extPath}" -extensions v3_ca`;
    console.log(cmd);
    await exec(cmd);

    const [privateKeyPem, certificatePem] = await Promise.all([
      readFile(keyPath, "utf8"),
      readFile(certPath, "utf8"),
    ]);

    return { privateKeyPem, certificatePem };
  } finally {
    // Cleanup temp files
    await rm(workDir, { recursive: true, force: true });
  }
}

export interface X509Details {
  text: string;
  sha256Fingerprint?: string | undefined;
}

export async function x509TextFromPem(pem: string): Promise<X509Details> {
  const workDir = await mkdtemp(join(tmpdir(), "x509-"));
  const certPath = join(workDir, "cert.pem");
  try {
    await writeFile(certPath, pem, "utf8");
    const { stdout: text } = await exec(
      `openssl x509 -in "${certPath}" -noout -text`,
    );
    const { stdout: fp } = await exec(
      `openssl x509 -in "${certPath}" -noout -fingerprint -sha256`,
    );
    const sha256Fingerprint = fp.toString().trim().split("=").pop();
    return { text, sha256Fingerprint };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

export async function buildPfx(
  privateKeyPem: string,
  certificatePem: string,
  password: string = "",
): Promise<Uint8Array> {
  const workDir = await mkdtemp(join(tmpdir(), "pfx-"));
  const keyPath = join(workDir, "key.pem");
  const certPath = join(workDir, "cert.pem");
  const pfxPath = join(workDir, "bundle.pfx");
  try {
    await Promise.all([
      writeFile(keyPath, privateKeyPem, "utf8"),
      writeFile(certPath, certificatePem, "utf8"),
    ]);
    const passArg = `-passout pass:${password}`;
    await exec(
      `openssl pkcs12 -export -inkey "${keyPath}" -in "${certPath}" -out "${pfxPath}" ${passArg}`,
    );
    const pfx = await readFile(pfxPath);
    return new Uint8Array(pfx);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

export async function generateIntermediateSigned(
  subject: SubjectOptions,
  parentPrivateKeyPem: string,
  parentCertificatePem: string,
  days: number = 3650,
): Promise<GeneratedCert> {
  const workDir = await mkdtemp(join(tmpdir(), "ca-intermediate-"));
  const keyPath = join(workDir, "intermediate.key.pem");
  const csrPath = join(workDir, "intermediate.csr.pem");
  const certPath = join(workDir, "intermediate.cert.pem");
  const parentKeyPath = join(workDir, "parent.key.pem");
  const parentCertPath = join(workDir, "parent.cert.pem");
  const extPath = join(workDir, "v3_ca_ext.cnf");
  try {
    const subj = buildSubject(subject);

    await Promise.all([
      writeFile(parentKeyPath, parentPrivateKeyPem, "utf8"),
      writeFile(parentCertPath, parentCertificatePem, "utf8"),
    ]);

    // Generate key and CSR for intermediate
    await exec(`openssl genrsa -out "${keyPath}" 4096`);
    await exec(
      `openssl req -new -key "${keyPath}" -subj "${subj}" -out "${csrPath}"`,
    );

    // v3 CA extensions suitable for an intermediate
    const extContent = [
      "[ v3_ca ]",
      "basicConstraints = critical, CA:true",
      "keyUsage = critical, digitalSignature, cRLSign, keyCertSign",
      "subjectKeyIdentifier = hash",
      "authorityKeyIdentifier = keyid,issuer",
    ].join("\n");
    await writeFile(extPath, extContent, "utf8");

    // Sign CSR with parent cert
    await exec(
      `openssl x509 -req -in "${csrPath}" -CA "${parentCertPath}" -CAkey "${parentKeyPath}" -CAcreateserial -out "${certPath}" -days ${days} -sha256 -extfile "${extPath}" -extensions v3_ca`,
    );

    const [privateKeyPem, certificatePem] = await Promise.all([
      readFile(keyPath, "utf8"),
      readFile(certPath, "utf8"),
    ]);

    return { privateKeyPem, certificatePem };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

export async function generateLeafSigned(
  subject: SubjectOptions,
  parentPrivateKeyPem: string,
  parentCertificatePem: string,
  days: number = 825,
): Promise<GeneratedCert> {
  const workDir = await mkdtemp(join(tmpdir(), "leaf-"));
  const keyPath = join(workDir, "leaf.key.pem");
  const csrPath = join(workDir, "leaf.csr.pem");
  const certPath = join(workDir, "leaf.cert.pem");
  const parentKeyPath = join(workDir, "parent.key.pem");
  const parentCertPath = join(workDir, "parent.cert.pem");
  const extPath = join(workDir, "usr_cert_ext.cnf");
  try {
    const subj = buildSubject(subject);

    await Promise.all([
      writeFile(parentKeyPath, parentPrivateKeyPem, "utf8"),
      writeFile(parentCertPath, parentCertificatePem, "utf8"),
    ]);

    // Generate key and CSR for leaf
    await exec(`openssl genrsa -out "${keyPath}" 2048`);
    await exec(
      `openssl req -new -key "${keyPath}" -subj "${subj}" -out "${csrPath}"`,
    );

    // v3 user certificate extensions (end-entity, not a CA)
    const extContent = [
      "[ usr_cert ]",
      "basicConstraints = critical, CA:false",
      "keyUsage = critical, digitalSignature, keyEncipherment",
      "extendedKeyUsage = serverAuth, clientAuth",
      "subjectKeyIdentifier = hash",
      "authorityKeyIdentifier = keyid,issuer",
    ].join("\n");
    await writeFile(extPath, extContent, "utf8");

    // Sign CSR with parent cert using usr_cert extensions
    await exec(
      `openssl x509 -req -in "${csrPath}" -CA "${parentCertPath}" -CAkey "${parentKeyPath}" -CAcreateserial -out "${certPath}" -days ${days} -sha256 -extfile "${extPath}" -extensions usr_cert`,
    );

    const [privateKeyPem, certificatePem] = await Promise.all([
      readFile(keyPath, "utf8"),
      readFile(certPath, "utf8"),
    ]);

    return { privateKeyPem, certificatePem };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

export async function derCertToPem(derBytes: Uint8Array): Promise<string> {
  const workDir = await mkdtemp(join(tmpdir(), "der2pem-"));
  const derPath = join(workDir, "cert.der");
  const pemPath = join(workDir, "cert.pem");
  try {
    await writeFile(derPath, Buffer.from(derBytes));
    await exec(`openssl x509 -inform DER -in "${derPath}" -out "${pemPath}"`);
    const pem = await readFile(pemPath, "utf8");
    return pem;
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

export interface ValidityWindow {
  notBefore?: Date;
  notAfter?: Date;
}

export async function readValidity(pem: string): Promise<ValidityWindow> {
  const workDir = await mkdtemp(join(tmpdir(), "x509-"));
  const certPath = join(workDir, "cert.pem");
  try {
    await writeFile(certPath, pem, "utf8");
    const { stdout } = await exec(
      `openssl x509 -in "${certPath}" -noout -dates`,
    );
    // Output lines like: notBefore=Sep 15 10:00:00 2025 GMT
    const out = stdout.toString();
    const nbMatch = out.match(/notBefore=(.*)/);
    const naMatch = out.match(/notAfter=(.*)/);
    const result: ValidityWindow = {};
    if (nbMatch?.[1]) result.notBefore = new Date(nbMatch[1].trim());
    if (naMatch?.[1]) result.notAfter = new Date(naMatch[1].trim());
    return result;
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

export interface VerifyResult {
  ok: boolean;
  output: string;
}

export async function verifyCertificateWithCA(
  certPem: string,
  caBundlePem: string,
): Promise<VerifyResult> {
  const workDir = await mkdtemp(join(tmpdir(), "verify-"));
  const certPath = join(workDir, "cert.pem");
  const caPath = join(workDir, "ca.pem");
  try {
    await writeFile(certPath, certPem, "utf8");
    await writeFile(caPath, caBundlePem, "utf8");
    try {
      const { stdout } = await exec(
        `openssl verify -CAfile "${caPath}" "${certPath}"`,
      );
      return {
        ok: stdout.toString().includes(": OK"),
        output: stdout.toString(),
      };
    } catch (e: any) {
      const msg = (e?.stdout || e?.stderr || e?.message || "").toString();
      return { ok: false, output: msg };
    }
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
