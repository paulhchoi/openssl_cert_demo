import "dotenv/config";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { runGenerateRoot } from "./commands/generateRootCert.js";
import { runGenerateIntermediate } from "./commands/generateIntermediateCert.js";
import { runGenerateLeaf } from "./commands/generateLeafCert.js";
import { runCheckCertificate } from "./commands/checkCertificate.js";
import { runVerifyKeyVault } from "./commands/verifyKeyVault.js";
import { getCertIdentifiersFromVault } from "./services/certIdentifiers.js";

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
        .option("as-certificate", {
          alias: "asCertificate",
          type: "boolean",
          describe:
            "Import as a Key Vault Certificate (creates a Certificate resource)",
        })
        .option("pfx-password", {
          alias: "pfxPassword",
          type: "string",
          describe:
            "Password to protect the generated PFX when importing as certificate",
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
        asCertificate?: boolean;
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
      if (typeof argv.asCertificate === "boolean")
        args.asCertificate = argv.asCertificate;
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
        .option("as-certificate", {
          alias: "asCertificate",
          type: "boolean",
          describe:
            "Import as a Key Vault Certificate (creates a Certificate resource)",
        })
        .option("pfx-password", {
          alias: "pfxPassword",
          type: "string",
          describe:
            "Password to protect the generated PFX when importing as certificate",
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
        asCertificate?: boolean;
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
      if (typeof argv.asCertificate === "boolean")
        args.asCertificate = argv.asCertificate;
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
        .option("as-certificate", {
          alias: "asCertificate",
          type: "boolean",
          describe:
            "Import as a Key Vault Certificate (creates a Certificate resource)",
        })
        .option("pfx-password", {
          alias: "pfxPassword",
          type: "string",
          describe:
            "Password to protect the generated PFX when importing as certificate",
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
        asCertificate?: boolean;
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
      if (typeof argv.asCertificate === "boolean")
        args.asCertificate = argv.asCertificate;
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
    "show-identifiers",
    "Print Subject Key Identifier (SKID) and Authority Key Identifier (AKID)",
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
        }),
    async argv => {
      const ids = await getCertIdentifiersFromVault(
        argv.name as string,
        argv.type as any,
      );
      // eslint-disable-next-line no-console
      console.log(`SKID: ${ids.subjectKeyIdentifier ?? "<none>"}`);
      // eslint-disable-next-line no-console
      console.log(`AKID: ${ids.authorityKeyIdentifier ?? "<none>"}`);
    },
  )
  .command(
    "verify-keyvault",
    "Verify what secrets are stored in Azure Key Vault",
    y =>
      y
        .option("name", {
          type: "string",
          describe: "Check secrets for a specific name",
        })
        .option("list-all", {
          type: "boolean",
          describe: "List all secrets in the Key Vault",
        }),
    async argv => {
      await runVerifyKeyVault({
        name: (argv.name as string) ?? "",
        listAll: (argv["list-all"] as boolean) ?? false,
      });
    },
  )
  .demandCommand(1)
  .strict()
  .help()
  .parse();
