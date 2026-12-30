// JS mirror of SkinVault economics. Run: node test/skin-logic.test.mjs
const capacity = (bond, coverageBps) => Math.floor(bond * 10000 / coverageBps);
const payout = (paid, bond, totalBought) => Math.min(paid, Math.floor(paid * bond / totalBought));
const termsBroken = (start, now, maxSellBps, inWindow) =>
  inWindow && start > 0 && now < Math.floor(start * (10000 - maxSellBps) / 10000);

let pass = 0, fail = 0;
const eq = (name, got, want) => { got === want ? pass++ : (fail++, console.log(`FAIL ${name}: got ${got} want ${want}`)); };

// CATFI replay table: $1,000 buyer, 50% coverage bond
eq('capacity 50%', capacity(500, 5000), 1000);
eq('capacity 100%', capacity(1000, 10000), 1000);
eq('capacity 20%', capacity(200, 2000), 1000);
// two buyers 600/400, bond 500 -> 300/200 back (50% each)
eq('payout A', payout(600, 500, 1000), 300);
eq('payout B', payout(400, 500, 1000), 200);
// bond bigger than inflow: capped at contribution, never profit
eq('payout capped', payout(100, 5000, 1000), 100);
// break detection: start 1000, maxSell 10% -> floor 900
eq('near miss quiet', termsBroken(1000, 900, 1000, true), false);
eq('dump triggers', termsBroken(1000, 899, 1000, true), true);
eq('full dump triggers', termsBroken(1000, 0, 1000, true), true);
eq('after window quiet', termsBroken(1000, 0, 1000, false), false);
eq('no side balance no trigger', termsBroken(0, 0, 1000, true), false);

console.log(`${pass}/${pass + fail} skin-logic checks passed`);
process.exit(fail ? 1 : 0);
