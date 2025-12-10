# English Auction DApp — README

A minimal, demo-ready English Auction DApp that includes:

* Solidity smart contract (Sepolia testnet compatible)
* Node scripts to compile & deploy (uses `ethers` / Alchemy)
* React + Vite frontend that connects to MetaMask (dev server & Vercel-ready)
* UI with transaction toasts and state display

This README explains how the project works, how to run it locally, how to redeploy a fresh auction, how to demo with two MetaMask accounts, and common troubleshooting steps.

---

## Table of Contents

* Project Overview
* Prerequisites
* Repository Layout
* Environment Variables
* Compile & Deploy (Sepolia)
* Wire Frontend to Deployed Contract
* Run Frontend Locally
* Deploy Frontend to Vercel
* Demo Script (Two-Account Bidding)
* Verify Transactions on Etherscan
* Common Errors & Fixes
* Security & Housekeeping
* Useful Commands

---

# Project Overview

This project demonstrates a simple on-chain English auction:

* `EnglishAuction.sol` — seller deploys, bidders call `bid()` with ETH; outbid bidders get stored refunds; `withdraw()` returns refunds; `endAuction()` finalizes sale.
* `scripts/` — compile and deploy scripts.
* `frontend/` — React (Vite) UI using `ethers v6`.

---

# Prerequisites

* Node.js v18+ and npm
* MetaMask (Chrome/Brave/Firefox)
* Sepolia RPC (Alchemy recommended)
* Sepolia test ETH
* Two MetaMask accounts for bidding demo

---

# Repository Layout

```
english-auction/
├─ contracts/Auction.sol
├─ scripts/compile.js
├─ scripts/deploy.js
├─ artifacts/
├─ frontend/
│  ├─ src/
│  │  ├─ App.jsx
│  │  ├─ AuctionABI.json
│  │  └─ index.css
│  ├─ package.json
│  └─ .env
└─ .env
```

---

# Environment Variables

Root `.env`:

```
ALCHEMY_URL=https://eth-sepolia.g.alchemy.com/v2/<KEY>
DEPLOYER_PRIVATE_KEY=0x<PRIVATE_KEY>
```

Frontend `.env`:

```
VITE_REACT_APP_CONTRACT_ADDRESS=0x<DEPLOYED_CONTRACT>
```

---

# Compile & Deploy (Sepolia)

```powershell
npm install
npm run compile
npm run deploy
```

Deployment prints:

* deployer address
* contract address
* writes `frontend/.env.production`

---

# Wire Frontend to Deployed Contract

```powershell
copy frontend\.env.production frontend\.env
copy artifacts\EnglishAuction.json frontend\src\AuctionABI.json
```

---

# Run Frontend Locally

```powershell
cd frontend
npm install
npm run dev
```

Visit: `http://localhost:5173`

---

# Deploy to Vercel

1. Push repo to GitHub
2. Import into Vercel
3. Root directory = `frontend`
4. Build: `npm run build`
5. Output: `dist`
6. Add env variable: `VITE_REACT_APP_CONTRACT_ADDRESS`

---

# Demo Script (Two-Account Bidding)

### Step 1 — Account A bid

* Connect MetaMask Account A
* Place bid (e.g., 0.001 ETH)

### Step 2 — Account B higher bid

* Connect Account B
* Bid 0.002 ETH
* Account A is outbid and can withdraw

### Step 3 — Account A withdrawal

* Switch to Account A
* Click **Withdraw Refunds**

### Step 4 — Seller ends auction

* Switch to deployer account
* Click **End Auction**

---

# Verify on Etherscan

* Contract: `https://sepolia.etherscan.io/address/<CONTRACT>`
* Refunds appear under **Internal Transactions**

---

# Common Errors & Fixes

**Auction already ended**

* Redeploy contract

**MetaMask auto-connects wrong account**

* Disconnect site in MetaMask's Connected Sites

**Missing script "dev"**

* Fix malformed `frontend/package.json`

**Unstyled UI**

* Ensure correct index.css or Tailwind configuration

---

# Security & Housekeeping

* Never commit private keys
* Use test accounts on Sepolia
* Use environment secrets for deployment

---

# Useful Commands

```powershell
npm run compile
npm run deploy
copy artifacts\EnglishAuction.json frontend\src\AuctionABI.json
copy frontend\.env.production frontend\.env
cd frontend
npm run dev
```

---

This README is fully formatted and ready to commit as `README.md` in your repo.
