/**
 * Fast local bootstrap: env file, Hardhat chain, deploy only when needed.
 *
 * Used by `npm run setup` (and optionally postinstall — prefer env-only there).
 *
 * Skips:
 * - Starting chain if RPC already answers
 * - Redeploy if deployed contracts still have code on the running chain
 *
 * Force a full redeploy: FORCE_SETUP=1 npm run setup
 * Skip chain/deploy:     CI=true or PROPSHARE_SKIP_CHAIN=1
 */
const fs = require("fs");
const path = require("path");
const { spawn, execSync } = require("child_process");
const http = require("http");

const root = path.join(__dirname, "..");
const examplePath = path.join(root, "frontend", ".env.example");
const localPath = path.join(root, "frontend", ".env.local");
const deploymentsPath = path.join(
  root,
  "frontend",
  "src",
  "contracts",
  "deployments.json"
);
const pidPath = path.join(root, ".hardhat-node.pid");
const logPath = path.join(root, ".hardhat-node.log");
const RPC_HOST = "127.0.0.1";
const RPC_PORT = 8545;
const RPC_URL = `http://${RPC_HOST}:${RPC_PORT}`;

function log(msg) {
  console.log(`[setup-local] ${msg}`);
}

function warn(msg) {
  console.warn(`[setup-local] ${msg}`);
}

function shouldSkipChain() {
  return process.env.CI === "true" || process.env.PROPSHARE_SKIP_CHAIN === "1";
}

function forceSetup() {
  return process.env.FORCE_SETUP === "1";
}

function ensureFrontendEnv() {
  if (!fs.existsSync(examplePath)) {
    warn("frontend/.env.example not found — skipped env copy.");
    return;
  }

  if (fs.existsSync(localPath)) {
    log("frontend/.env.local already exists — left unchanged.");
    return;
  }

  fs.copyFileSync(examplePath, localPath);
  log("Created frontend/.env.local from .env.example");
}

function rpcRequest(method, params = []) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params,
    });
    const req = http.request(
      {
        host: RPC_HOST,
        port: RPC_PORT,
        path: "/",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
        timeout: 1500,
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => {
          try {
            resolve(JSON.parse(data));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("RPC timeout"));
    });
    req.write(body);
    req.end();
  });
}

async function rpcReady() {
  try {
    const res = await rpcRequest("eth_chainId");
    return Boolean(res && res.result);
  } catch {
    return false;
  }
}

async function waitForRpc(timeoutMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await rpcReady()) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Hardhat RPC not ready at ${RPC_URL} within ${timeoutMs}ms`);
}

function startChainInBackground() {
  log("Starting Hardhat chain in background…");

  const contractsDir = path.join(root, "contracts");
  const hardhatCli = require.resolve("hardhat/internal/cli/bootstrap.js", {
    paths: [root, contractsDir],
  });
  const out = fs.openSync(logPath, "a");

  const child = spawn(process.execPath, [hardhatCli, "node"], {
    cwd: contractsDir,
    detached: true,
    stdio: ["ignore", out, out],
    windowsHide: true,
    env: process.env,
  });

  child.on("error", (err) => {
    warn(`Background chain spawn error: ${err.message}`);
  });

  fs.writeFileSync(pidPath, String(child.pid), "utf8");
  child.unref();
  log(`Hardhat node pid ${child.pid} (log: .hardhat-node.log)`);
}

async function ensureChain() {
  if (await rpcReady()) {
    log(`Chain already running at ${RPC_URL} — skip start`);
    return { started: false };
  }
  startChainInBackground();
  await waitForRpc();
  log(`Chain ready at ${RPC_URL}`);
  return { started: true };
}

function readDeployedAddresses() {
  if (!fs.existsSync(deploymentsPath)) return null;
  try {
    const json = JSON.parse(fs.readFileSync(deploymentsPath, "utf8"));
    const usdc = json?.MockUSDC?.address;
    const shares = json?.PropertyShares?.address;
    if (!usdc || !shares) return null;
    return { usdc, shares };
  } catch {
    return null;
  }
}

async function contractsStillLive() {
  const addrs = readDeployedAddresses();
  if (!addrs) return false;

  try {
    const [usdcCode, sharesCode] = await Promise.all([
      rpcRequest("eth_getCode", [addrs.usdc, "latest"]),
      rpcRequest("eth_getCode", [addrs.shares, "latest"]),
    ]);
    const live =
      typeof usdcCode?.result === "string" &&
      usdcCode.result !== "0x" &&
      typeof sharesCode?.result === "string" &&
      sharesCode.result !== "0x";
    return live;
  } catch {
    return false;
  }
}

function hardhatCliPath() {
  return require.resolve("hardhat/internal/cli/bootstrap.js", {
    paths: [root, path.join(root, "contracts")],
  });
}

function runHardhat(args) {
  const contractsDir = path.join(root, "contracts");
  execSync(`"${process.execPath}" "${hardhatCliPath()}" ${args.join(" ")}`, {
    cwd: contractsDir,
    stdio: "inherit",
    env: process.env,
  });
}

function runDeploy() {
  log("Deploying contracts (Hardhat reuses compile cache when unchanged)…");
  runHardhat(["run", "scripts/deploy.ts", "--network", "localhost"]);
  log("Deployed — frontend/src/contracts/deployments.json updated.");
}

async function main() {
  const t0 = Date.now();
  log("Preparing local environment…");
  ensureFrontendEnv();

  if (shouldSkipChain()) {
    log("Skipping chain/deploy (CI or PROPSHARE_SKIP_CHAIN=1).");
    log(`Done in ${Date.now() - t0}ms. Later: npm run setup && npm run dev`);
    return;
  }

  try {
    const { started } = await ensureChain();

    if (!forceSetup() && !started && (await contractsStillLive())) {
      log("Deployments still live on chain — skip redeploy");
    } else if (!forceSetup() && started) {
      // Fresh chain always needs a deploy (state was empty).
      runDeploy();
    } else if (forceSetup()) {
      log("FORCE_SETUP=1 — redeploying");
      runDeploy();
    } else {
      runDeploy();
    }
  } catch (err) {
    console.error(`[setup-local] Failed: ${err.message || err}`);
    process.exitCode = 1;
    return;
  }

  log(`Done in ${Date.now() - t0}ms. Run: npm run dev`);
  log("Force redeploy: FORCE_SETUP=1 npm run setup");
}

main();
