// scripts/deploy.js (ethers v6 compatible)
require("dotenv").config();
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");

async function main() {
  const ALCHEMY_URL = process.env.ALCHEMY_URL;
  const PRIV_KEY = process.env.DEPLOYER_PRIVATE_KEY;

  if (!ALCHEMY_URL || !PRIV_KEY) {
    throw new Error("Missing ALCHEMY_URL or DEPLOYER_PRIVATE_KEY in .env");
  }

  // ETHERS v6 PROVIDER
  const provider = new ethers.JsonRpcProvider(ALCHEMY_URL);

  // Wallet + provider
  const wallet = new ethers.Wallet(PRIV_KEY, provider);

  // Load compiled artifact
  const artifactPath = path.resolve(
    __dirname,
    "../artifacts/EnglishAuction.json"
  );
  const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));

  // ContractFactory (v6)
  const factory = new ethers.ContractFactory(
    artifact.abi,
    artifact.bytecode,
    wallet
  );

  console.log("Deploying from:", wallet.address);

  const contract = await factory.deploy(); // deploy transaction
  console.log("Deployment tx:", contract.deploymentTransaction().hash);

  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("Contract deployed at:", address);

  // Write to frontend .env
  const frontendEnv = path.resolve(__dirname, "../frontend/.env.production");
  fs.writeFileSync(frontendEnv, `VITE_REACT_APP_CONTRACT_ADDRESS=${address}\n`);

  console.log("Saved frontend/.env.production");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
