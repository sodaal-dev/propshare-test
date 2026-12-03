/**
 * Env-only prep: create frontend/.env.local from .env.example when missing.
 * Full chain + deploy bootstrap: `npm run setup` / postinstall → setup-local.js
 */
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const examplePath = path.join(root, "frontend", ".env.example");
const localPath = path.join(root, "frontend", ".env.local");

function ensureFrontendEnv() {
  if (!fs.existsSync(examplePath)) {
    console.warn("[prepare-env] frontend/.env.example not found — skipped.");
    return;
  }

  if (fs.existsSync(localPath)) {
    console.log("[prepare-env] frontend/.env.local already exists — left unchanged.");
    return;
  }

  fs.copyFileSync(examplePath, localPath);
  console.log("[prepare-env] Created frontend/.env.local from .env.example");
  console.log(
    "[prepare-env] Placeholder NEXT_PUBLIC_WC_PROJECT_ID is fine for local MetaMask."
  );
}

console.log("[prepare-env] Preparing frontend env…");
ensureFrontendEnv();
console.log("[prepare-env] Done.");
