import "dotenv/config";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { runGenerateRoot } from "./commands/generateRootCert.js";
import { runGenerateIntermediate } from "./commands/generateIntermediateCert.js";
import { runGenerateLeaf } from "./commands/generateLeafCert.js";
import { runCheckCertificate } from "./commands/checkCertificate.js";
import { runShowCertificate } from "./commands/showCertificate.js";
import { runExtractPrivateKey } from "./commands/extractPrivateKey.js";

// Root: generate-root
yargs(hideBin(process.argv))
  .command(
    "generate-root",
    "Generate a self-signed root certificate and store in Azure Key Vault",
    y =>
      y
        .option("name", {
          type: "string",
          demandOption: true,
          describe: "Logical name for the root cert secrets",
        })
        .option("cn", {
          type: "string",
          demandOption: true,
          describe: "Subject Common Name",
        })
        .option("ou", { type: "string" })
        .option("o", { type: "string" })
        .option("l", { type: "string" })
        .option("st", { type: "string" })
        .option("c", { type: "string" })
        .option("days", {
          type: "number",
          default: 3650,
          describe: "Validity in days (default 10y)",
        })
        .option("pfx-password", {
          alias: "pfxPassword",
          type: "string",
          describe:
            "Password to protect the generated PFX (default: no password)",
        }),
    async argv => {
      const args: {
        name: string;
        cn: string;
        days?: number;
        ou?: string;
        o?: string;
        l?: string;
        st?: string;
        c?: string;
        pfxPassword?: string;
      } = {
        name: argv.name as string,
        cn: argv.cn as string,
      };
      if (typeof argv.days === "number") args.days = argv.days;
      if (typeof argv.ou === "string") args.ou = argv.ou;
      if (typeof argv.o === "string") args.o = argv.o;
      if (typeof argv.l === "string") args.l = argv.l;
      if (typeof argv.st === "string") args.st = argv.st;
      if (typeof argv.c === "string") args.c = argv.c;
      if (typeof argv.pfxPassword === "string")
        args.pfxPassword = argv.pfxPassword;
      await runGenerateRoot(args as any);
    },
  )
  .command(
    "generate-leaf",
    "Generate an end-entity (leaf) certificate signed by a parent and store in Azure Key Vault",
    y =>
      y
        .option("name", {
          type: "string",
          demandOption: true,
          describe: "Logical name for the leaf cert secrets",
        })
        .option("parent-name", {
          alias: "parentName",
          type: "string",
          demandOption: true,
          describe:
            "Parent logical name used to find parent key/cert in Key Vault",
        })
        .option("cn", {
          type: "string",
          demandOption: true,
          describe: "Subject Common Name",
        })
        .option("ou", { type: "string" })
        .option("o", { type: "string" })
        .option("l", { type: "string" })
        .option("st", { type: "string" })
        .option("c", { type: "string" })
        .option("days", {
          type: "number",
          default: 825,
          describe: "Validity in days (default ~27 months)",
        })
        .option("pfx-password", {
          alias: "pfxPassword",
          type: "string",
          describe:
            "Password to protect the generated PFX (default: no password)",
        }),
    async argv => {
      const args: {
        name: string;
        parentName: string;
        cn: string;
        days?: number;
        ou?: string;
        o?: string;
        l?: string;
        st?: string;
        c?: string;
        pfxPassword?: string;
      } = {
        name: argv.name as string,
        parentName:
          (argv["parent-name"] as string) ?? (argv.parentName as string),
        cn: argv.cn as string,
      };
      if (typeof argv.days === "number") args.days = argv.days;
      if (typeof argv.ou === "string") args.ou = argv.ou;
      if (typeof argv.o === "string") args.o = argv.o;
      if (typeof argv.l === "string") args.l = argv.l;
      if (typeof argv.st === "string") args.st = argv.st;
      if (typeof argv.c === "string") args.c = argv.c;
      if (typeof argv.pfxPassword === "string")
        args.pfxPassword = argv.pfxPassword;
      await runGenerateLeaf(args as any);
    },
  )
  .command(
    "generate-intermediate",
    "Generate an intermediate certificate signed by a parent and store in Azure Key Vault",
    y =>
      y
        .option("name", {
          type: "string",
          demandOption: true,
          describe: "Logical name for the intermediate cert secrets",
        })
        .option("parent-name", {
          alias: "parentName",
          type: "string",
          demandOption: true,
          describe:
            "Parent logical name used to find parent key/cert in Key Vault",
        })
        .option("cn", {
          type: "string",
          demandOption: true,
          describe: "Subject Common Name",
        })
        .option("ou", { type: "string" })
        .option("o", { type: "string" })
        .option("l", { type: "string" })
        .option("st", { type: "string" })
        .option("c", { type: "string" })
        .option("days", {
          type: "number",
          default: 3650,
          describe: "Validity in days (default 10y)",
        })
        .option("pfx-password", {
          alias: "pfxPassword",
          type: "string",
          describe:
            "Password to protect the generated PFX (default: no password)",
        }),
    async argv => {
      const args: {
        name: string;
        parentName: string;
        cn: string;
        days?: number;
        ou?: string;
        o?: string;
        l?: string;
        st?: string;
        c?: string;
        pfxPassword?: string;
      } = {
        name: argv.name as string,
        parentName:
          (argv["parent-name"] as string) ?? (argv.parentName as string),
        cn: argv.cn as string,
      };
      if (typeof argv.days === "number") args.days = argv.days;
      if (typeof argv.ou === "string") args.ou = argv.ou;
      if (typeof argv.o === "string") args.o = argv.o;
      if (typeof argv.l === "string") args.l = argv.l;
      if (typeof argv.st === "string") args.st = argv.st;
      if (typeof argv.c === "string") args.c = argv.c;
      if (typeof argv.pfxPassword === "string")
        args.pfxPassword = argv.pfxPassword;
      await runGenerateIntermediate(args as any);
    },
  )
  .command(
    "check-certificate",
    "Check certificate validity window and optionally verify against parent",
    y =>
      y
        .option("name", {
          type: "string",
          demandOption: true,
          describe:
            "Logical name used when creating the certificate (without prefix)",
        })
        .option("type", {
          choices: ["root", "intermediate", "leaf"],
          demandOption: true as true,
          describe: "Certificate type",
        })
        .option("parent-name", {
          alias: "parentName",
          type: "string",
          describe: "Optional parent name to verify against",
        }),
    async argv => {
      await runCheckCertificate({
        name: argv.name as string,
        type: argv.type as any,
        parentName:
          (argv["parent-name"] as string) ??
          (argv.parentName as string) ??
          undefined,
      });
    },
  )
  .command(
    "show-certificate",
    "Show detailed certificate information",
    y =>
      y
        .option("name", {
          type: "string",
          demandOption: true,
          describe:
            "Logical name used when creating the certificate (without prefix)",
        })
        .option("type", {
          choices: ["root", "intermediate", "leaf"],
          demandOption: true as true,
          describe: "Certificate type",
        })
        .option("format", {
          choices: ["table", "json"],
          default: "table",
          describe: "Output format",
        }),
    async argv => {
      await runShowCertificate({
        name: argv.name as string,
        type: argv.type as any,
        format: (argv.format as any) || "table",
      });
    },
  )
  .command(
    "extract-private-key",
    "Extract private key from Certificate resource",
    y =>
      y
        .option("name", {
          type: "string",
          demandOption: true,
          describe: "Certificate name (without prefix)",
        })
        .option("type", {
          choices: ["root", "intermediate", "leaf"],
          demandOption: true as true,
          describe: "Certificate type",
        })
        .option("pfx-password", {
          alias: "pfxPassword",
          type: "string",
          describe: "PFX password if certificate was created with one",
        })
        .option("format", {
          choices: ["pem", "json"],
          default: "pem",
          describe: "Output format",
        }),
    async argv => {
      await runExtractPrivateKey({
        name: argv.name as string,
        type: argv.type as any,
        pfxPassword: (argv.pfxPassword as string) || "",
        format: (argv.format as any) || "pem",
      });
    },
  )
  .demandCommand(1)
  .strict()
  .help()
  .parse();
