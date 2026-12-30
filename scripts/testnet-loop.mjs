// SKIN testnet loop — X Layer testnet ONLY (chain 1952). No mainnet.
// Run: node scripts/testnet-loop.mjs
// - Generates/reuses throwaway creator+buyer wallets in .keys/ (0600, gitignored).
// - Read-only precompile check, balance check. If unfunded: writes blocked
//   evidence with faucet instructions and exits 2 (no tx sent).
// - If funded: deploy MockToken + SkinVault(pqRequired=true), PQ-signed
//   createLaunch, buy to full capacity, near-miss at floor (slash reverts),
//   dump beyond maxSell, slash, claim, historyOf. Writes evidence/testnet-loop.md.
// Private keys are never printed.
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import solc from 'solc';
import {
  createPublicClient, createWalletClient, http, defineChain, parseEther,
  formatEther, keccak256, encodeAbiParameters, encodeFunctionData, toHex, decodeEventLog,
} from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const RPC = 'https://testrpc.xlayer.tech/terigon';
const PRECOMPILE = '0x786c617965720000000000000000000000000100';
const FAUCET = 'https://web3.okx.com/xlayer/faucet';
const chain = defineChain({
  id: 1952, name: 'X Layer Testnet',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
  blockExplorers: { default: { name: 'OKX Explorer', url: 'https://www.okx.com/web3/explorer/xlayer-test' } },
  testnet: true,
});
const pub = createPublicClient({ chain, transport: http(RPC) });
const now = () => new Date().toISOString();
const lines = [];
const log = (s = '') => { lines.push(s); console.log(s); };
function writeEvidence(status) {
  mkdirSync(join(root, 'evidence'), { recursive: true });
  writeFileSync(join(root, 'evidence', 'testnet-loop.md'),
    `# SKIN testnet loop — ${status}\n\nUpdated: ${now()}\n\n` + lines.join('\n') + '\n');
}

// --- wallets (throwaway, testnet only) ---
const walletPath = join(root, '.keys', 'testnet-wallets.json');
let wallets;
if (existsSync(walletPath)) {
  wallets = JSON.parse(readFileSync(walletPath, 'utf8'));
} else {
  mkdirSync(dirname(walletPath), { recursive: true });
  wallets = {
    warning: 'THROWAWAY X Layer TESTNET (chain 1952) wallets for SKIN loop. Never fund on mainnet, never reuse.',
    creator: generatePrivateKey(), buyer: generatePrivateKey(),
  };
  writeFileSync(walletPath, JSON.stringify(wallets, null, 2) + '\n', { mode: 0o600 });
  chmodSync(walletPath, 0o600);
}
const creator = privateKeyToAccount(wallets.creator);
const buyer = privateKeyToAccount(wallets.buyer);
const creatorWallet = createWalletClient({ account: creator, chain, transport: http(RPC) });
const buyerWallet = createWalletClient({ account: buyer, chain, transport: http(RPC) });

// --- loop parameters (tiny testnet amounts) ---
const BOND = parseEther('0.01');          // creator bond
const COVERAGE_BPS = 5000;                // 50%
const BUY = parseEther('0.02');           // fills capacity exactly: bond*10000/5000
const EXPECTED_PAYOUT = parseEther('0.01'); // 50% of contribution
const ALLOCATION = parseEther('1');       // token units locked
const SALE_SUPPLY = parseEther('1');
const TOKENS_PER_WEI = 1n;
const MAX_SELL_BPS = 1000;                // 10% side-balance drop allowed
const MINT = parseEther('10');            // creator total; side start = 8 after pull
const SIDE_START = MINT - ALLOCATION - SALE_SUPPLY;            // 8
const FLOOR = SIDE_START * BigInt(10000 - MAX_SELL_BPS) / 10000n; // 7.2
const NEAR_MISS_TRANSFER = SIDE_START - FLOOR;                 // 0.8 -> exactly floor
const DUMP_TRANSFER = parseEther('0.1');                       // -> 7.1 < floor
const DEAD = '0x000000000000000000000000000000000000dEaD';
const CREATOR_NEED = parseEther('0.04');  // bond + gas (+ buyer top-up if sole funded)
const BUYER_NEED = parseEther('0.025');   // buy + gas

async function main() {
  log('## Network (testnet only)');
  const chainId = await pub.getChainId();
  const block = await pub.getBlockNumber();
  const gasPrice = await pub.getGasPrice();
  log(`- RPC: ${RPC} (official docs: testrpc.xlayer.tech/terigon, chain 1952)`);
  log(`- eth_chainId: ${chainId} (0x${chainId.toString(16)}), block ${block}, gasPrice ${gasPrice} wei`);
  if (chainId !== 1952) throw new Error(`ABORT: chainId ${chainId} != 1952 testnet`);

  log('\n## ML-DSA-65 precompile read-only check (eth_call, no tx)');
  const bundle = JSON.parse(readFileSync(join(root, 'evidence', 'day2-signature.json'), 'utf8'));
  const validRet = await pub.call({ to: PRECOMPILE, data: bundle.packedInput });
  const tampered = Buffer.from(bundle.packedInput.slice(2), 'hex'); tampered[1952] ^= 1;
  const tamRet = await pub.call({ to: PRECOMPILE, data: '0x' + tampered.toString('hex') });
  log(`- Precompile: ${PRECOMPILE}, packed input ${(bundle.packedInput.length - 2) / 2} bytes (pk1952||sig3309||msg32)`);
  log(`- Valid signature result: ${validRet.data} (expect ...01)`);
  log(`- Tampered signature result: ${tamRet.data} (expect ...00)`);
  const pqOk = BigInt(validRet.data) === 1n && BigInt(tamRet.data) === 0n;
  log(`- pqRequired decision: **${pqOk}** (true only because precompile verified live on testnet)`);
  if (!pqOk) throw new Error('Precompile did not verify; refusing pqRequired=true deploy');

  log('\n## Throwaway testnet wallets (keys in .keys/testnet-wallets.json, 0600, never printed)');
  let cBal = await pub.getBalance({ address: creator.address });
  let bBal = await pub.getBalance({ address: buyer.address });
  log(`- Creator: ${creator.address} — ${formatEther(cBal)} test OKB`);
  log(`- Buyer:   ${buyer.address} — ${formatEther(bBal)} test OKB`);
  log(`- Needed: creator >= ${formatEther(CREATOR_NEED)} OKB (0.01 bond + gas + optional buyer top-up), buyer >= ${formatEther(BUYER_NEED)} OKB (0.02 buy + gas). One 0.2 OKB faucet claim to the creator covers everything; script tops buyer up from creator.`);

  // If creator is sole-funded, top buyer up (testnet only).
  if (cBal >= CREATOR_NEED + BUYER_NEED && bBal < BUYER_NEED) {
    const hash = await creatorWallet.sendTransaction({ to: buyer.address, value: BUYER_NEED });
    const rc = await pub.waitForTransactionReceipt({ hash });
    log(`- Creator -> buyer top-up ${formatEther(BUYER_NEED)} OKB: tx ${hash} block ${rc.blockNumber} status ${rc.status} ${now()}`);
    for (let i = 0; i < 30; i++) {
      cBal = await pub.getBalance({ address: creator.address });
      bBal = await pub.getBalance({ address: buyer.address });
      if (bBal >= BUYER_NEED) break;
      await new Promise((res) => setTimeout(res, 3000));
    }
    log(`- Balances after top-up: creator ${formatEther(cBal)}, buyer ${formatEther(bBal)} test OKB`);
  }

  if (cBal < parseEther('0.015') || bBal < BUYER_NEED) {
    log('\n## BLOCKED: insufficient test OKB — deploy leg stopped cleanly, no tx sent by this run (except any top-up above)');
    log(`- Official faucet: ${FAUCET} (claim page: ${FAUCET}/xlayerfaucet)`);
    log('- Official docs (okx/xlayer-docs, get-testnet-okb-from-faucet): max 0.2 OKB per user per day; head to faucet, click Get for "Get OKB from X Layer testnet", input wallet address, click "Get 0.2 OKB".');
    log('- Why not claimed programmatically: the faucet is a JS web app (OKX Wallet); no documented public API/form endpoint was found, and OKX faucet pages require connecting an OKX Wallet / completing claim tasks in a browser (human step). No captcha/account bypass attempted, no user credentials used.');
    log(`- Human action: claim 0.2 test OKB to creator ${creator.address} (that alone suffices), then re-run: node scripts/testnet-loop.mjs`);
    log(`- Amounts: bond ${formatEther(BOND)} + buy ${formatEther(BUY)} OKB; gas at ${gasPrice} wei is negligible (~0.0001 OKB total estimated).`);
    writeEvidence('BLOCKED on faucet funding');
    process.exit(2);
  }

  // --- compile ---
  log('\n## Compile (solc 0.8.26, viaIR, optimizer 200)');
  const sources = {};
  for (const f of ['contracts/SkinVault.sol', 'contracts/MockToken.sol'])
    sources[f] = { content: readFileSync(join(root, f), 'utf8') };
  const out = JSON.parse(solc.compile(JSON.stringify({
    language: 'Solidity', sources,
    settings: { viaIR: true, optimizer: { enabled: true, runs: 200 },
      outputSelection: { '*': { '*': ['evm.bytecode.object', 'abi'] } } },
  })));
  for (const e of out.errors || []) log(`- solc ${e.severity}: ${e.message}`);
  if ((out.errors || []).some(e => e.severity === 'error')) throw new Error('compile failed');
  const vaultArt = out.contracts['contracts/SkinVault.sol'].SkinVault;
  const tokenArt = out.contracts['contracts/MockToken.sol'].MockToken;
  log(`- SkinVault bytecode ${vaultArt.evm.bytecode.object.length / 2} bytes; MockToken ${tokenArt.evm.bytecode.object.length / 2} bytes`);

  const txs = [];
  async function send(label, wallet, fn) {
    const hash = await fn();
    const rc = await pub.waitForTransactionReceipt({ hash });
    const gasCost = rc.gasUsed * (rc.effectiveGasPrice ?? gasPrice);
    log(`- ${label}: tx ${hash} block ${rc.blockNumber} status ${rc.status} gasUsed ${rc.gasUsed} gasCost ${formatEther(gasCost)} OKB ${now()}`);
    txs.push({ label, hash, block: String(rc.blockNumber), status: rc.status });
    writeEvidence('IN PROGRESS');
    return { hash, rc, gasCost };
  }
  const write = (wallet, address, abi, functionName, args, value) =>
    wallet.writeContract({ address, abi, functionName, args, ...(value ? { value } : {}) });

  log('\n## Deploy + loop (all amounts tiny testnet OKB)');
  let r = await send('deploy MockToken', creatorWallet, () =>
    creatorWallet.deployContract({ abi: tokenArt.abi, bytecode: '0x' + tokenArt.evm.bytecode.object }));
  const token = r.rc.contractAddress;
  log(`  MockToken: ${token}`);
  r = await send('deploy SkinVault(pqRequired=true)', creatorWallet, () =>
    creatorWallet.deployContract({ abi: vaultArt.abi, bytecode: '0x' + vaultArt.evm.bytecode.object, args: [true] }));
  const vault = r.rc.contractAddress;
  log(`  SkinVault: ${vault}`);
  await send(`mint ${formatEther(MINT)} SKINT to creator`, creatorWallet, () =>
    write(creatorWallet, token, tokenArt.abi, 'mint', [creator.address, MINT]));
  await send('approve vault allocation+saleSupply', creatorWallet, () =>
    write(creatorWallet, token, tokenArt.abi, 'approve', [vault, ALLOCATION + SALE_SUPPLY]));

  // PQ-signed terms, exactly as SkinVault.createLaunch computes termsHash.
  const head = await pub.getBlock();
  const lockUntil = head.timestamp + 3600n;
  const termsHash = keccak256(encodeAbiParameters(
    [{ type: 'address' }, { type: 'address' }, { type: 'uint256' }, { type: 'uint256' },
     { type: 'uint256' }, { type: 'uint16' }, { type: 'uint16' }, { type: 'uint64' }, { type: 'uint256' }],
    [creator.address, token, ALLOCATION, SALE_SUPPLY, TOKENS_PER_WEI,
     COVERAGE_BPS, MAX_SELL_BPS, lockUntil, BOND]));
  const pq = JSON.parse(readFileSync(join(root, '.keys', 'throwaway-test-creator.json'), 'utf8'));
  const pqPk = Uint8Array.from(Buffer.from(pq.publicKey.slice(2), 'hex'));
  const pqSk = Uint8Array.from(Buffer.from(pq.secretKey.slice(2), 'hex'));
  const msg = Uint8Array.from(Buffer.from(termsHash.slice(2), 'hex'));
  const sig = ml_dsa65.sign(msg, pqSk); // pure ML-DSA, empty context, no prehash
  const pqKeyHash = keccak256(toHex(pqPk));
  log(`- Terms: allocation ${formatEther(ALLOCATION)}, saleSupply ${formatEther(SALE_SUPPLY)}, tokensPerWei ${TOKENS_PER_WEI}, coverageBps ${COVERAGE_BPS}, maxSellBps ${MAX_SELL_BPS}, lockUntil ${lockUntil} (${new Date(Number(lockUntil) * 1000).toISOString()}), bond ${formatEther(BOND)} OKB`);
  log(`- termsHash ${termsHash}; pqKeyHash ${pqKeyHash}; local ML-DSA verify ${ml_dsa65.verify(sig, msg, pqPk)}`);
  const packed = '0x' + Buffer.concat([Buffer.from(pqPk), Buffer.from(sig), Buffer.from(msg)]).toString('hex');
  const pre = await pub.call({ to: PRECOMPILE, data: packed });
  log(`- Precompile eth_call on actual launch terms: ${pre.data} (expect ...01)`);
  if (BigInt(pre.data) !== 1n) throw new Error('precompile rejected launch terms signature');

  await send('createLaunch (bond 0.01 OKB, PQ-signed)', creatorWallet, () =>
    write(creatorWallet, vault, vaultArt.abi, 'createLaunch', [{
      token, allocation: ALLOCATION, saleSupply: SALE_SUPPLY, tokensPerWei: TOKENS_PER_WEI,
      coverageBps: COVERAGE_BPS, maxSellBps: MAX_SELL_BPS, lockUntil,
      pqPublicKey: toHex(pqPk), pqSignature: toHex(sig),
    }], BOND));
  let launchId = 0n;
  for (let i = 0; i < 30 && launchId === 0n; i++) {
    launchId = await pub.readContract({ address: vault, abi: vaultArt.abi, functionName: 'launchCount' });
    if (launchId === 0n) await new Promise((res) => setTimeout(res, 3000));
  }
  const sideBal = await pub.readContract({ address: token, abi: tokenArt.abi, functionName: 'balanceOf', args: [creator.address] });
  log(`- Launch id ${launchId}; creator side balance ${formatEther(sideBal)} SKINT (expect ${formatEther(SIDE_START)}); floor ${formatEther(FLOOR)}`);

  await send('buyer buy 0.02 OKB (fills 50%-coverage capacity)', buyerWallet, () =>
    write(buyerWallet, vault, vaultArt.abi, 'buy', [launchId], BUY));

  log('\n## Near-miss: sell exactly to floor');
  await send(`creator side transfer ${formatEther(NEAR_MISS_TRANSFER)} SKINT to dead address (= exactly floor)`, creatorWallet, () =>
    write(creatorWallet, token, tokenArt.abi, 'transfer', [DEAD, NEAR_MISS_TRANSFER]));
  let broken = await pub.readContract({ address: vault, abi: vaultArt.abi, functionName: 'termsBroken', args: [launchId] });
  log(`- termsBroken at exactly floor: ${broken} (expect false)`);
  // Force a real slash tx (explicit gas, no simulation) so revert is on-chain.
  const slashData = encodeFunctionData({ abi: vaultArt.abi, functionName: 'slash', args: [launchId] });
  r = await send('buyer slash attempt at floor (expect REVERT TermsNotBroken)', buyerWallet, () =>
    buyerWallet.sendTransaction({ to: vault, data: slashData, gas: 200000n }));
  log(`- Slash-at-floor receipt status: ${r.rc.status} (expect reverted)`);
  if (broken !== false || r.rc.status !== 'reverted') throw new Error('near-miss check failed');

  log('\n## Break: dump beyond maxSell');
  await send(`creator side transfer extra ${formatEther(DUMP_TRANSFER)} SKINT (below floor)`, creatorWallet, () =>
    write(creatorWallet, token, tokenArt.abi, 'transfer', [DEAD, DUMP_TRANSFER]));
  // Testnet RPC reads can lag receipts by a few blocks; poll up to 90s.
  for (let i = 0; i < 30; i++) {
    broken = await pub.readContract({ address: vault, abi: vaultArt.abi, functionName: 'termsBroken', args: [launchId] });
    if (broken === true) break;
    await new Promise((res) => setTimeout(res, 3000));
  }
  log(`- termsBroken after dump: ${broken} (expect true)`);
  if (broken !== true) throw new Error('termsBroken should be true after dump');

  await send('buyer slash', buyerWallet, () =>
    write(buyerWallet, vault, vaultArt.abi, 'slash', [launchId]));
  const before = await pub.getBalance({ address: buyer.address });
  r = await send('buyer claim', buyerWallet, () =>
    write(buyerWallet, vault, vaultArt.abi, 'claim', [launchId]));
  const after = await pub.getBalance({ address: buyer.address });
  // Exact payout from the Claimed event (balance reads can lag on testnet RPC).
  let payout = 0n;
  for (const lg of r.rc.logs) {
    try {
      const ev = decodeEventLog({ abi: vaultArt.abi, data: lg.data, topics: lg.topics });
      if (ev.eventName === 'Claimed') payout = ev.args.payout;
    } catch {}
  }
  log(`- Buyer balance before claim ${formatEther(before)}, after ${formatEther(after)}, claim gas ${formatEther(r.gasCost)} OKB`);
  log(`- Payout (Claimed event): ${formatEther(payout)} OKB; expected ${formatEther(EXPECTED_PAYOUT)} = ${COVERAGE_BPS / 100}% of ${formatEther(BUY)} contribution; match: ${payout === EXPECTED_PAYOUT}`);

  const hist = await pub.readContract({ address: vault, abi: vaultArt.abi, functionName: 'historyOf', args: [pqKeyHash] });
  log(`- historyOf(pqKeyHash): launches=${hist[0]} rugged=${hist[1]} survived=${hist[2]} (expect 1/1/0)`);
  log(`- Final balances: creator ${formatEther(await pub.getBalance({ address: creator.address }))}, buyer ${formatEther(after)} test OKB`);
  log(`- Explorer: https://www.okx.com/web3/explorer/xlayer-test (search tx hashes / addresses above)`);
  const pass = payout === EXPECTED_PAYOUT && Number(hist[1]) === 1;
  log(`\n## RESULT: ${pass ? 'PASS — full testnet loop completed' : 'FAIL — see checks above'}`);
  writeEvidence(pass ? 'PASS' : 'FAIL');
  if (!pass) process.exit(1);
}

main().catch((e) => {
  log(`\n## ERROR: ${e.shortMessage || e.message}`);
  if (e.cause?.message) log(`- Cause: ${e.cause.message}`);
  writeEvidence('ERROR / BLOCKED');
  console.error(e);
  process.exit(1);
});
