import "dotenv/config";
import express from "express";
import { runGenerateRoot } from "../commands/generateRootCert.js";
import { runGenerateIntermediate } from "../commands/generateIntermediateCert.js";
import { runGenerateLeaf } from "../commands/generateLeafCert.js";
import { runCheckCertificate } from "../commands/checkCertificate.js";
import { getCertificateDetailsAsJson } from "../commands/showCertificate.js";
import { extractPrivateKeyFromCertificateSecret } from "../services/certificatePrivateKey.js";

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Generate Root Certificate
app.post("/api/certificates/root", async (req, res) => {
  try {
    const {
      name,
      cn,
      ou,
      o,
      l,
      st,
      c,
      days = 3650,
      pfxPassword = "",
    } = req.body;

    if (!name || !cn) {
      return res.status(400).json({
        error: "Missing required fields",
        required: ["name", "cn"],
      });
    }

    await runGenerateRoot({
      name,
      cn,
      ou,
      o,
      l,
      st,
      c,
      days,
      pfxPassword,
    });

    // Get certificate details
    const certificateDetails = await getCertificateDetailsAsJson(name, "root");

    res.json({
      success: true,
      message: `Root certificate '${name}' generated successfully`,
      name,
      type: "root",
      certificate: certificateDetails.certificateDetails,
    });
  } catch (error) {
    console.error("Error generating root certificate:", error);
    res.status(500).json({
      error: "Failed to generate root certificate",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Generate Intermediate Certificate
app.post("/api/certificates/intermediate", async (req, res) => {
  try {
    const {
      name,
      parentName,
      cn,
      ou,
      o,
      l,
      st,
      c,
      days = 3650,
      pfxPassword = "",
    } = req.body;

    if (!name || !parentName || !cn) {
      return res.status(400).json({
        error: "Missing required fields",
        required: ["name", "parentName", "cn"],
      });
    }

    await runGenerateIntermediate({
      name,
      parentName,
      cn,
      ou,
      o,
      l,
      st,
      c,
      days,
      pfxPassword,
    });

    // Get certificate details
    const certificateDetails = await getCertificateDetailsAsJson(
      name,
      "intermediate",
    );

    res.json({
      success: true,
      message: `Intermediate certificate '${name}' generated successfully`,
      name,
      parentName,
      type: "intermediate",
      certificate: certificateDetails.certificateDetails,
    });
  } catch (error) {
    console.error("Error generating intermediate certificate:", error);
    res.status(500).json({
      error: "Failed to generate intermediate certificate",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Generate Leaf Certificate
app.post("/api/certificates/leaf", async (req, res) => {
  try {
    const {
      name,
      parentName,
      cn,
      ou,
      o,
      l,
      st,
      c,
      days = 825,
      pfxPassword = "",
    } = req.body;

    if (!name || !parentName || !cn) {
      return res.status(400).json({
        error: "Missing required fields",
        required: ["name", "parentName", "cn"],
      });
    }

    await runGenerateLeaf({
      name,
      parentName,
      cn,
      ou,
      o,
      l,
      st,
      c,
      days,
      pfxPassword,
    });

    // Get certificate details
    const certificateDetails = await getCertificateDetailsAsJson(name, "leaf");

    res.json({
      success: true,
      message: `Leaf certificate '${name}' generated successfully`,
      name,
      parentName,
      type: "leaf",
      certificate: certificateDetails.certificateDetails,
    });
  } catch (error) {
    console.error("Error generating leaf certificate:", error);
    res.status(500).json({
      error: "Failed to generate leaf certificate",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Check Certificate
app.post("/api/certificates/check", async (req, res) => {
  try {
    const { name, type, parentName } = req.body;

    if (!name || !type) {
      return res.status(400).json({
        error: "Missing required fields",
        required: ["name", "type"],
      });
    }

    if (!["root", "intermediate", "leaf"].includes(type)) {
      return res.status(400).json({
        error: "Invalid certificate type",
        validTypes: ["root", "intermediate", "leaf"],
      });
    }

    // Capture console output for validity and verification info
    const originalLog = console.log;
    const logs: string[] = [];
    console.log = (...args) => {
      logs.push(args.join(" "));
    };

    try {
      await runCheckCertificate({ name, type, parentName });
    } finally {
      console.log = originalLog;
    }

    // Parse the captured output
    const validityMatch = logs.find(log => log.includes("Validity:"));
    const verificationMatch = logs.find(log =>
      log.includes("Chain verification:"),
    );
    const revocationMatch = logs.find(log =>
      log.includes("Revocation status:"),
    );

    const result: any = {
      success: true,
      name,
      type,
      validity: validityMatch ? validityMatch.replace("Validity: ", "") : null,
      chainVerification: verificationMatch
        ? verificationMatch.replace("Chain verification: ", "")
        : null,
      revocationStatus: revocationMatch
        ? revocationMatch.replace("Revocation status: ", "")
        : null,
    };

    if (parentName) {
      result.parentName = parentName;
    }

    res.json(result);
  } catch (error) {
    console.error("Error checking certificate:", error);
    res.status(500).json({
      error: "Failed to check certificate",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Get Certificate Details
app.post("/api/certificates/details", async (req, res) => {
  try {
    const { name, type } = req.body;

    if (!name || !type) {
      return res.status(400).json({
        error: "Missing required fields",
        required: ["name", "type"],
      });
    }

    if (!["root", "intermediate", "leaf"].includes(type)) {
      return res.status(400).json({
        error: "Invalid certificate type",
        validTypes: ["root", "intermediate", "leaf"],
      });
    }

    const certificateDetails = await getCertificateDetailsAsJson(
      name,
      type as any,
    );

    res.json({
      success: true,
      ...certificateDetails,
    });
  } catch (error) {
    console.error("Error getting certificate details:", error);
    res.status(500).json({
      error: "Failed to get certificate details",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Extract Private Key from Certificate
app.post("/api/certificates/extract-private-key", async (req, res) => {
  try {
    const { name, type, pfxPassword = "" } = req.body;

    if (!name || !type) {
      return res.status(400).json({
        error: "Missing required fields",
        required: ["name", "type"],
      });
    }

    if (!["root", "intermediate", "leaf"].includes(type)) {
      return res.status(400).json({
        error: "Invalid certificate type",
        validTypes: ["root", "intermediate", "leaf"],
      });
    }

    const certificateName = `cert-${type}-${name}`;
    const certData = await extractPrivateKeyFromCertificateSecret(
      certificateName,
      pfxPassword,
    );

    res.json({
      success: true,
      certificateName,
      thumbprint: certData.thumbprint,
      privateKeyLength: certData.privateKeyPem.length,
      certificateLength: certData.certificatePem.length,
      privateKey: certData.privateKeyPem,
      certificate: certData.certificatePem,
    });
  } catch (error) {
    console.error("Error extracting private key:", error);
    res.status(500).json({
      error: "Failed to extract private key",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

// Error handling middleware
app.use(
  (
    err: Error,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    console.error("Unhandled error:", err);
    res.status(500).json({
      error: "Internal server error",
      message: err.message,
    });
  },
);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "Not found",
    message: `Route ${req.method} ${req.path} not found`,
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Certificate API server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`API endpoints:`);
  console.log(`  POST /api/certificates/root`);
  console.log(`  POST /api/certificates/intermediate`);
  console.log(`  POST /api/certificates/leaf`);
  console.log(`  POST /api/certificates/check`);
  console.log(`  POST /api/certificates/details`);
  console.log(`  POST /api/certificates/extract-private-key`);
});

export default app;
