import { mkdtemp, writeFile, rm } from "fs/promises";
import { join } from "path";
import { tmpdir } from "os";
import { exec } from "child_process";
import { promisify } from "util";

const execAsync = promisify(exec);

export interface CertificateDetails {
  subject: string;
  issuer: string;
  serialNumber: string;
  notBefore: string;
  notAfter: string;
  subjectKeyIdentifier?: string | undefined;
  authorityKeyIdentifier?: string | undefined;
  thumbprintSHA256: string;
  thumbprintSHA1: string;
  keyUsage?: string[] | undefined;
  extendedKeyUsage?: string[] | undefined;
  basicConstraints?: string | undefined;
  signatureAlgorithm: string;
  publicKeyAlgorithm: string;
  publicKeySize: string;
}

export async function extractCertificateDetails(
  pem: string,
): Promise<CertificateDetails> {
  const workDir = await mkdtemp(join(tmpdir(), "cert-details-"));
  const certPath = join(workDir, "cert.pem");

  try {
    await writeFile(certPath, pem, "utf8");

    // Get certificate text output
    const { stdout: text } = await execAsync(
      `openssl x509 -in "${certPath}" -noout -text`,
    );

    // Get fingerprints
    const { stdout: sha256 } = await execAsync(
      `openssl x509 -in "${certPath}" -noout -fingerprint -sha256`,
    );
    const { stdout: sha1 } = await execAsync(
      `openssl x509 -in "${certPath}" -noout -fingerprint -sha1`,
    );

    // Get subject and issuer
    const { stdout: subject } = await execAsync(
      `openssl x509 -in "${certPath}" -noout -subject`,
    );
    const { stdout: issuer } = await execAsync(
      `openssl x509 -in "${certPath}" -noout -issuer`,
    );

    // Get serial number
    const { stdout: serial } = await execAsync(
      `openssl x509 -in "${certPath}" -noout -serial`,
    );

    // Get dates
    const { stdout: dates } = await execAsync(
      `openssl x509 -in "${certPath}" -noout -dates`,
    );

    // Parse the text output for detailed information
    const details = parseX509Text(text);

    // Extract basic info
    const thumbprintSHA256 = sha256.trim().split("=")[1] || "";
    const thumbprintSHA1 = sha1.trim().split("=")[1] || "";
    const subjectStr = subject.replace("subject=", "").trim();
    const issuerStr = issuer.replace("issuer=", "").trim();
    const serialNumber = serial.replace("serial=", "").trim();

    // Extract dates
    const notBeforeMatch = dates.match(/notBefore=(.*)/);
    const notAfterMatch = dates.match(/notAfter=(.*)/);
    const notBefore = notBeforeMatch?.[1]?.trim() || "";
    const notAfter = notAfterMatch?.[1]?.trim() || "";

    return {
      subject: subjectStr,
      issuer: issuerStr,
      serialNumber,
      notBefore,
      notAfter,
      subjectKeyIdentifier: details.subjectKeyIdentifier,
      authorityKeyIdentifier: details.authorityKeyIdentifier,
      thumbprintSHA256,
      thumbprintSHA1,
      keyUsage: details.keyUsage,
      extendedKeyUsage: details.extendedKeyUsage,
      basicConstraints: details.basicConstraints,
      signatureAlgorithm: details.signatureAlgorithm,
      publicKeyAlgorithm: details.publicKeyAlgorithm,
      publicKeySize: details.publicKeySize,
    };
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}

interface ParsedDetails {
  subjectKeyIdentifier?: string;
  authorityKeyIdentifier?: string;
  keyUsage?: string[];
  extendedKeyUsage?: string[];
  basicConstraints?: string;
  signatureAlgorithm: string;
  publicKeyAlgorithm: string;
  publicKeySize: string;
}

function parseX509Text(text: string): ParsedDetails {
  const lines = text.split("\n");
  const details: ParsedDetails = {
    signatureAlgorithm: "",
    publicKeyAlgorithm: "",
    publicKeySize: "",
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]?.trim() || "";

    // Signature Algorithm
    if (line.includes("Signature Algorithm:")) {
      details.signatureAlgorithm = line.split(":")[1]?.trim() || "";
    }

    // Public Key Algorithm and Size
    if (line.includes("Public Key Algorithm:")) {
      details.publicKeyAlgorithm = line.split(":")[1]?.trim() || "";
    }
    if (line.includes("Public-Key:")) {
      const match = line.match(/\((\d+)\s+bit\)/);
      details.publicKeySize = match ? `${match[1]} bit` : "";
    }

    // Subject Key Identifier
    if (line.includes("X509v3 Subject Key Identifier:")) {
      const nextLine = lines[i + 1]?.trim();
      if (nextLine) details.subjectKeyIdentifier = nextLine;
    }

    // Authority Key Identifier
    if (line.includes("X509v3 Authority Key Identifier:")) {
      const nextLine = lines[i + 1]?.trim();
      if (nextLine) {
        // Handle both "keyid:XX:XX:XX" and direct "XX:XX:XX" formats
        if (nextLine.includes("keyid:")) {
          details.authorityKeyIdentifier = nextLine
            .replace("keyid:", "")
            .trim();
        } else if (nextLine.match(/^[A-F0-9:]+$/i)) {
          // Direct hex format like "F3:F3:EC:AA:76:FF:9F:52:90:5A:ED:3C:F4:65:DD:40:55:AB:A2:A3"
          details.authorityKeyIdentifier = nextLine;
        }
      }
    }

    // Key Usage
    if (line.includes("X509v3 Key Usage:")) {
      const nextLine = lines[i + 1]?.trim();
      if (nextLine) {
        details.keyUsage = nextLine.split(",").map(s => s.trim());
      }
    }

    // Extended Key Usage
    if (line.includes("X509v3 Extended Key Usage:")) {
      const nextLine = lines[i + 1]?.trim();
      if (nextLine) {
        details.extendedKeyUsage = nextLine.split(",").map(s => s.trim());
      }
    }

    // Basic Constraints
    if (line.includes("X509v3 Basic Constraints:")) {
      const nextLine = lines[i + 1]?.trim();
      if (nextLine) details.basicConstraints = nextLine;
    }
  }

  return details;
}
