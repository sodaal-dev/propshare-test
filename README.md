# PropShare Lite

Hiring test template: tokenize one property into ERC-20 shares, sell them for mock USDC, and distribute rent pro-rata.

**Implementation requirements:** see [REQUIREMENTS.md](./REQUIREMENTS.md) (what to build).  
**This README:** how to install, run Hardhat, and use the local stack.

## Scenario

A single property is represented by **1,000** `PropertyShares` tokens (`PSMS`, 0 decimals). Investors buy shares with **Mock USDC** (`mUSDC`, 6 decimals) at a fixed price. A **manager** deposits rent in mUSDC. Holders claim their share of rent based on how many shares they held when each deposit landed — transfers must not move rent already earned.

## Prerequisites

- Node.js **20+**
- MetaMask (or another injected wallet)
- A [WalletConnect Cloud](https://cloud.walletconnect.com) project id (optional for local injected wallets; still set in `.env`)

## Quick start

Install stays fast. Hardhat (chain + deploy) runs only when you start the app or call setup.

```bash
npm install    # workspaces + frontend/.env.local if missing (no chain/deploy)
npm start      # smart Hardhat setup if needed, then Next.js
```

Open [http://localhost:3000](http://localhost:3000).

Equivalent step-by-step:

```bash
npm run setup  # env + Hardhat chain (background) + deploy only if needed
npm run dev    # frontend only
```

A placeholder `NEXT_PUBLIC_WC_PROJECT_ID` is enough for MetaMask on localhost.

## How Hardhat fits in

| Piece | Role |
| --- | --- |
| Hardhat node | Local chain at `http://127.0.0.1:8545` (chain id `31337`) |
| Deploy | Puts `MockUSDC` + `PropertyShares` on that chain and writes `frontend/src/contracts/deployments.json` |
| Frontend | Reads those addresses and talks to the local chain |

`npm run setup` / `npm start` are incremental:

- **Chain already up** → do not start another node  
- **Contracts still live** at addresses in `deployments.json` → skip redeploy  
- **Fresh / restarted chain** → deploy automatically (empty state has no code)

Leave `contracts/cache` and `contracts/artifacts` in place after the first compile so later runs stay fast.

### After you change Solidity

Redeploy so the frontend picks up new bytecode/ABIs:

```bash
FORCE_SETUP=1 npm run setup
# or, if the chain is already running:
npm run deploy
```

Then refresh the app (`npm run dev` if it is not already running).

### Common Hardhat commands

All of these run from the **repo root** (workspace scripts → `contracts/`):

```bash
npm run chain      # Hardhat node in the foreground (leave this terminal open)
npm run compile    # compile Solidity (uses cache when unchanged)
npm run deploy     # always redeploy + refresh deployments.json
npm run test       # contract tests
npm run setup      # smart bootstrap: chain if down, deploy if missing
```

Force a clean bootstrap anytime:

```bash
FORCE_SETUP=1 npm run setup
```

**Important:** restarting the Hardhat chain resets state. Run `npm run setup` (or `npm run deploy` if the node is already up). In MetaMask use “Clear activity tab data” (or reset the account) if transactions get stuck on a bad nonce.

### MetaMask: local network

| Field | Value |
| --- | --- |
| Network name | Hardhat Local |
| RPC URL | `http://127.0.0.1:8545` |
| Chain ID | `31337` |
| Currency symbol | `ETH` |

### MetaMask: import Hardhat accounts

Hardhat exposes well-known test keys. Import accounts **#0–#4** (Settings → Security & privacy → Import account → private key).

Default Hardhat mnemonic: `test test test test test test test test test test test junk`

| Account | Role | Address (default Hardhat) |
| --- | --- | --- |
| #0 | Deployer / owner | `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` |
| #1 | **Manager** (can `depositRent`) | `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` |
| #2 | Alice (investor) | `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` |
| #3 | Bob (investor) | `0x90F79bf6EB2c4f870365E785982E1f101E93b906` |
| #4 | Carol (investor) | `0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65` |

Private keys (local test only — never use on mainnet):

```
#0  0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
#1  0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d
#2  0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a
#3  0x7c852118294e51e653532a3d99f14762bfe89b5fe848fd6c37f91e6e9a2e0b3c
#4  0x47e179ec197488593b187f80a00eb0da91f1b9d0b13f8733639f19c30a34926a
```

After a successful deploy (`npm run setup` / `npm run deploy`), each of these accounts has **1,000,000 mUSDC**. Connect with account #1 to see the manager deposit UI.

## What to implement

Full task list, acceptance criteria, frontend TODOs, deliverables, bonus, and evaluation criteria: **[REQUIREMENTS.md](./REQUIREMENTS.md)**.

Quick check after you finish contracts:

```bash
npm run test   # all existing tests must pass
```

## Useful scripts

| Script | Description |
| --- | --- |
| `npm install` | Install workspaces + create `.env.local` if missing (fast; no Hardhat) |
| `npm start` | `setup` + start frontend |
| `npm run setup` | Env + background Hardhat chain if needed + deploy only if needed |
| `npm run prepare:env` | Env file prep only |
| `npm run chain` | Start Hardhat node in the foreground |
| `npm run deploy` | Always redeploy / refresh `deployments.json` |
| `npm run compile` | Compile Solidity |
| `npm run test` | Run contract tests |
| `npm run dev` | Start the frontend only |
| `npm run build` | Production build of the frontend |
| `FORCE_SETUP=1 npm run setup` | Force chain check + full redeploy |
