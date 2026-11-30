import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile('public/aura/app.js', 'utf8');
const calcStart = source.indexOf('function calc(r){');
const calcEnd = source.indexOf('\nconst patient=', calcStart);
const overrideStart = source.indexOf('const originalCalc=calc;');
const overrideEnd = source.indexOf('\nconst originalReadCalc=', overrideStart);
assert.ok(calcStart >= 0 && calcEnd > calcStart && overrideStart > calcEnd && overrideEnd > overrideStart);

const sandbox = {};
vm.runInNewContext(
 source.slice(calcStart, calcEnd) + '\n' + source.slice(overrideStart, overrideEnd) + '\nthis.calc = calc;',
 sandbox
);
const {calc} = sandbox;

// Exact decimal-scaled simulation of PostgreSQL numeric round(..., 2) half-away-from-zero.
const toCents = n => Math.round(n * 100);
const pgMulPercentCents = (cents, pct) => {
 const scaled = cents * Math.round(pct * 100); // units of 1/10000 of a cent -> divide by 10000
 const sign = scaled < 0 ? -1 : 1;
 return sign * Math.floor((Math.abs(scaled) + 5000) / 10000);
};
function sqlRecipient(r) {
 const t = toCents(r.price) - toCents(r.discount);
 const c1 = toCents(r.cost1), c2 = toCents(r.cost2);
 const base = r.mode === 'reimburse' ? t - c1 - c2 : t;
 const a = pgMulPercentCents(base, r.percent) + (r.mode === 'reimburse' ? c1 : 0);
 const f = pgMulPercentCents(t, r.fee);
 const fPart = pgMulPercentCents(f, r.percent);
 const rec = String(r.collector) === '0'
  ? t - a - (r.feeOwner === '1' ? f : r.feeOwner === 'split' ? f - fPart : 0)
  : a - (r.feeOwner === '0' ? f : r.feeOwner === 'split' ? fPart : 0);
 return rec / 100;
}
function uiRecipient(r) {
 const c = calc(r);
 const i = (+r.collector || 0) ? 0 : 1;
 const fee = c.fee;
 const own = r.feeOwner === String(i) ? fee : r.feeOwner === 'split' ? (i ? Math.round((fee - Math.round(fee * r.percent) / 100) * 100) / 100 : Math.round(fee * r.percent) / 100) : 0;
 return Math.round(((i ? c.b : c.a) - own) * 100) / 100;
}

const cases = [
 {price: 1000, discount: 0, percent: 70, cost1: 250, cost2: 50, fee: 3.5, feeOwner: 'split', mode: 'gross', collector: 0},
 {price: 1000, discount: 0, percent: 70, cost1: 250, cost2: 50, fee: 3.5, feeOwner: 'split', mode: 'reimburse', collector: 0},
 {price: 100, discount: 0, percent: 70, cost1: 33.33, cost2: 33.33, fee: 2.99, feeOwner: 'split', mode: 'reimburse', collector: 0},
 {price: 100, discount: 0, percent: 50, cost1: 60.01, cost2: 40, fee: 0, feeOwner: '0', mode: 'reimburse', collector: 0}, // negative pool (-0.01 * 50% = -0.005 -> -0.01)
 {price: 100, discount: 0, percent: 50, cost1: 60.01, cost2: 40, fee: 0, feeOwner: '0', mode: 'reimburse', collector: 1},
 {price: 333.33, discount: 10.11, percent: 65.5, cost1: 120.45, cost2: 19.99, fee: 4.25, feeOwner: '1', mode: 'reimburse', collector: 0}
];

for (const r of cases) {
 const c = calc(r);
 assert.equal(Math.round((c.a + c.b) * 100), Math.round(c.total * 100), 'a + b must equal total');
 assert.equal(uiRecipient(r), sqlRecipient(r), 'UI recipient must match SQL assert_state: ' + JSON.stringify(r));
}
console.log('PASS: calc() gross/reimburse parity with SQL assert_state across ' + cases.length + ' cent-edge and negative-pool cases.');
