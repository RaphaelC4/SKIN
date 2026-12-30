// Compile check: npm i -D solc@0.8.26 && node scripts/compile.mjs
import fs from 'fs';
import solc from 'solc';
const files = ['contracts/SkinVault.sol', 'test/SkinVault.t.sol'];
const sources = {};
for (const f of files) sources[f] = { content: fs.readFileSync(f, 'utf8') };
const input = { language: 'Solidity', sources,
  settings: { viaIR: true, optimizer: { enabled: true, runs: 200 },
    outputSelection: { '*': { '*': ['evm.bytecode.object', 'abi'] } } } };
const out = JSON.parse(solc.compile(JSON.stringify(input)));
let bad = false;
for (const e of out.errors || []) { console.log(e.severity + ': ' + e.message); if (e.severity === 'error') bad = true; }
const c = out.contracts?.['contracts/SkinVault.sol']?.SkinVault;
if (!c || bad) { console.error('COMPILE FAILED'); process.exit(1); }
console.log('COMPILED SkinVault bytecode bytes:', c.evm.bytecode.object.length / 2);
