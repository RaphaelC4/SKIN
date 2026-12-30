// SKIN Creator Passport — second launch, designed to SURVIVE.
// X Layer testnet ONLY (chain 1952). Same vault/token/PQ identity as
// evidence/testnet-loop.md so historyOf shows 2 launches, 1 rugged, 1 survived.
// Private keys are never printed.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import solc from 'solc';
import { createPublicClient, createWalletClient, http, defineChain, parseEther,
  formatEther, keccak256, encodeAbiParameters, toHex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const RPC = 'https://testrpc.xlayer.tech/terigon';
const VAULT = '0x685abe606e701c4bb2c98ce04bbb700a695165e2';
const TOKEN = '0xa1b636abcf54dca5008d1d8c732b692508eca48a';
const chain = defineChain({ id: 1952, name: 'X Layer Testnet',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: { default: { http: [RPC] } }, testnet: true });
const pub = createPublicClient({ chain, transport: http(RPC) });
const now = () => new Date().toISOString();
const lines = []; const log = (s='') => { lines.push(s); console.log(s); };
function writeEvidence(status) {
  mkdirSync(join(root,'evidence'),{recursive:true});
  writeFileSync(join(root,'evidence','passport.md'),
    `# SKIN Creator Passport — ${status}\n\nUpdated: ${now()}\n\n` + lines.join('\n') + '\n');
}
const wallets = JSON.parse(readFileSync(join(root,'.keys','testnet-wallets.json'),'utf8'));
const creator = privateKeyToAccount(wallets.creator);
const buyer = privateKeyToAccount(wallets.buyer);
const cw = createWalletClient({ account: creator, chain, transport: http(RPC) });
const bw = createWalletClient({ account: buyer, chain, transport: http(RPC) });
const BOND = parseEther('0.01'), BUY = parseEther('0.02');
const ALLOCATION = parseEther('1'), SALE_SUPPLY = parseEther('1');

async function main() {
  const chainId = await pub.getChainId();
  if (chainId !== 1952) throw new Error(`ABORT chainId ${chainId}`);
  log('## Second launch on same vault — designed to SURVIVE (testnet only)');
  log(`- Vault: ${VAULT}\n- Token: ${TOKEN}\n- Creator: ${creator.address}\n- Buyer: ${buyer.address}`);
  let cBal = await pub.getBalance({address: creator.address});
  let bBal = await pub.getBalance({address: buyer.address});
  log(`- Balances: creator ${formatEther(cBal)}, buyer ${formatEther(bBal)} test OKB`);
  if (bBal < parseEther('0.025')) {
    const hash = await cw.sendTransaction({ to: buyer.address, value: parseEther('0.025') });
    const rc = await pub.waitForTransactionReceipt({hash});
    log(`- Creator -> buyer top-up 0.025 OKB: tx ${hash} block ${rc.blockNumber} status ${rc.status} ${now()}`);
    for (let i=0;i<30;i++){ bBal = await pub.getBalance({address:buyer.address}); if (bBal>=parseEther('0.025')) break; await new Promise(r=>setTimeout(r,3000)); }
    cBal = await pub.getBalance({address: creator.address});
    log(`- Balances after top-up: creator ${formatEther(cBal)}, buyer ${formatEther(bBal)}`);
  }
  if (cBal < parseEther('0.015') || bBal < parseEther('0.025'))
    throw new Error(`insufficient funds creator=${formatEther(cBal)} buyer=${formatEther(bBal)}`);

  const sources = {};
  for (const f of ['contracts/SkinVault.sol','contracts/MockToken.sol'])
    sources[f] = { content: readFileSync(join(root,f),'utf8') };
  const out = JSON.parse(solc.compile(JSON.stringify({ language:'Solidity', sources,
    settings:{ viaIR:true, optimizer:{enabled:true,runs:200},
      outputSelection:{'*':{'*':['abi']}} } })));
  const vaultAbi = out.contracts['contracts/SkinVault.sol'].SkinVault.abi;
  const tokenAbi = out.contracts['contracts/MockToken.sol'].MockToken.abi;
  const gasPrice = await pub.getGasPrice();
  async function send(label, fn) {
    const hash = await fn();
    const rc = await pub.waitForTransactionReceipt({hash});
    log(`- ${label}: tx ${hash} block ${rc.blockNumber} status ${rc.status} gasUsed ${rc.gasUsed} ${now()}`);
    writeEvidence('IN PROGRESS');
    if (rc.status !== 'success') throw new Error(`${label} reverted`);
    return {hash, rc};
  }
  const write = (w,address,abi,functionName,args,value) =>
    w.writeContract({address,abi,functionName,args,...(value?{value}:{})});

  await send('mint 10 SKINT to creator', () => write(cw,TOKEN,tokenAbi,'mint',[creator.address,parseEther('10')]));
  await send('approve vault allocation+saleSupply', () => write(cw,TOKEN,tokenAbi,'approve',[VAULT,ALLOCATION+SALE_SUPPLY]));

  const head = await pub.getBlock();
  const lockUntil = head.timestamp + 90n;
  const termsHash = keccak256(encodeAbiParameters(
    [{type:'address'},{type:'address'},{type:'uint256'},{type:'uint256'},
     {type:'uint256'},{type:'uint16'},{type:'uint16'},{type:'uint64'},{type:'uint256'}],
    [creator.address,TOKEN,ALLOCATION,SALE_SUPPLY,1n,5000,1000,lockUntil,BOND]));
  const pq = JSON.parse(readFileSync(join(root,'.keys','throwaway-test-creator.json'),'utf8'));
  const pqPk = Uint8Array.from(Buffer.from(pq.publicKey.slice(2),'hex'));
  const pqSk = Uint8Array.from(Buffer.from(pq.secretKey.slice(2),'hex'));
  const msg = Uint8Array.from(Buffer.from(termsHash.slice(2),'hex'));
  const sig = ml_dsa65.sign(msg, pqSk);
  const pqKeyHash = keccak256(toHex(pqPk));
  log(`- Terms: bond 0.01 OKB, coverageBps 5000, maxSellBps 1000, lockUntil ${lockUntil} (${new Date(Number(lockUntil)*1000).toISOString()})`);
  log(`- pqKeyHash ${pqKeyHash} (same identity as rugged launch 1)`);

  await send('createLaunch #2 (bond 0.01 OKB, PQ-signed)', () =>
    write(cw,VAULT,vaultAbi,'createLaunch',[{ token:TOKEN, allocation:ALLOCATION,
      saleSupply:SALE_SUPPLY, tokensPerWei:1n, coverageBps:5000, maxSellBps:1000,
      lockUntil, pqPublicKey:toHex(pqPk), pqSignature:toHex(sig) }], BOND));
  let launchId = 0n;
  for (let i=0;i<30;i++){
    launchId = await pub.readContract({address:VAULT,abi:vaultAbi,functionName:'launchCount'});
    if (launchId >= 2n) break; await new Promise(r=>setTimeout(r,3000));
  }
  log(`- Launch id ${launchId}`);
  await send('buyer buy 0.02 OKB (fills 50%-coverage capacity)', () =>
    write(bw,VAULT,vaultAbi,'buy',[launchId],BUY));
  log('- Creator does NOT dump. Waiting past lockUntil...');
  for (;;) {
    const b = await pub.getBlock();
    if (b.timestamp >= lockUntil) break;
    await new Promise(r=>setTimeout(r,5000));
  }
  await send('finalizeSurvived', () => write(cw,VAULT,vaultAbi,'finalizeSurvived',[launchId]));
  let hist;
  for (let i=0;i<30;i++){
    hist = await pub.readContract({address:VAULT,abi:vaultAbi,functionName:'historyOf',args:[pqKeyHash]});
    if (Number(hist[2])===1) break; await new Promise(r=>setTimeout(r,3000));
  }
  log(`- historyOf(pqKeyHash): launches=${hist[0]} rugged=${hist[1]} survived=${hist[2]} (expect 2/1/1)`);
  const pass = Number(hist[0])===2 && Number(hist[1])===1 && Number(hist[2])===1;
  log(`\n## RESULT: ${pass?'PASS — history follows creator: 2 launches, 1 rugged, 1 survived':'FAIL'}`);
  writeEvidence(pass?'PASS':'FAIL');
  if (!pass) process.exit(1);
}
main().catch(e=>{ log(`\n## ERROR: ${e.shortMessage||e.message}`); writeEvidence('ERROR'); console.error(e); process.exit(1); });
