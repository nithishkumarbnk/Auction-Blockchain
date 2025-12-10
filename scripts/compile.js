// scripts/compile.js
const path = require("path");
const fs = require("fs");
const solc = require("solc");

const contractPath = path.resolve(__dirname, "../contracts/Auction.sol");
const source = fs.readFileSync(contractPath, "utf8");

const input = {
  language: "Solidity",
  sources: { "Auction.sol": { content: source } },
  settings: {
    outputSelection: { "*": { "*": ["abi", "evm.bytecode.object"] } },
  },
};

const output = JSON.parse(solc.compile(JSON.stringify(input)));

if (output.errors) {
  const errors = output.errors.filter((e) => e.severity === "error");
  console.log(output.errors.map((e) => e.formattedMessage).join("\n"));
  if (errors.length) {
    throw new Error("Compilation failed with errors");
  }
}

const contractFile = output.contracts["Auction.sol"];
const contractName = Object.keys(contractFile)[0];
const compiled = contractFile[contractName];

const artifactsDir = path.resolve(__dirname, "../artifacts");
if (!fs.existsSync(artifactsDir)) fs.mkdirSync(artifactsDir);

const out = {
  abi: compiled.abi,
  bytecode: compiled.evm.bytecode.object,
};

fs.writeFileSync(
  path.resolve(artifactsDir, `${contractName}.json`),
  JSON.stringify(out, null, 2)
);
console.log(`Compiled ${contractName} -> artifacts/${contractName}.json`);
