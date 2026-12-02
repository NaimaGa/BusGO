const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../matrixSolver.js'), 'utf8'), ctx);
const solve = ctx.solveTicketMatrix;

const reportA = solve({total: 10, revenue: 54, luggage: 120});
assert.equal(reportA.standard, 2);
assert.equal(reportA.student, 4);
assert.equal(reportA.vip, 4);
assert.equal(reportA.luggage, 120);
assert.ok(reportA.steps.some(x => x.phase === 'REF'));
assert.ok(reportA.steps.some(x => x.phase === 'RREF'));

const reportB = solve({total: 12, revenue: 57, luggage: 120});
assert.equal(reportB.standard, 3);
assert.equal(reportB.student, 6);
assert.equal(reportB.vip, 3);

for (let a = 0; a <= 6; a++) {
  for (let b = 0; b <= 6; b++) {
    for (let c = 0; c <= 6; c++) {
      const r = solve({total: a + b + c, revenue: 5 * a + 3 * b + 8 * c, luggage: 10 * a + 5 * b + 20 * c});
      assert.equal(r.standard, a);
      assert.equal(r.student, b);
      assert.equal(r.vip, c);
      assert.ok(r.steps.some(x => x.phase === 'REF'));
      assert.ok(r.steps.some(x => x.phase === 'RREF'));
    }
  }
}

assert.throws(() => solve({total: 10, revenue: 1, luggage: 120}));
assert.throws(() => solve({total: 10, revenue: 54, luggage: 120, prices: [5, 5, 8], allowances: [10, 10, 20]}));
assert.throws(() => solve({total: -1, revenue: 0, luggage: 0}));
assert.throws(() => solve({total: 10, revenue: 54}));
console.log('Report A, Report B, 343 valid reports, and 4 invalid cases passed');
