/* Real 3×3 row reduction for aggregate ticket reports.
   Forward elimination produces REF; back elimination produces RREF. */
function solveTicketMatrix(input) {
  const {total, revenue, luggage, prices = [5, 3, 8], allowances = [10, 5, 20]} = input;
  const p = prices.map(Number);
  const a = allowances.map(Number);
  const b = [+total, +revenue, +luggage];
  const eps = 1e-9;
  if (![...b, ...p, ...a].every(Number.isFinite)) throw Error('Please enter valid numbers.');
  if (b.some(v => v < 0) || p.some(v => v <= 0) || a.some(v => v <= 0)) throw Error('Totals must be non-negative, and prices and luggage allowances must be positive.');
  const m = [[1, 1, 1, b[0]], [p[0], p[1], p[2], b[1]], [a[0], a[1], a[2], b[2]]];
  const steps = [];
  const clean = v => Math.abs(v) < eps ? 0 : v;
  const record = (label, phase) => steps.push({label, phase, matrix: m.map(row => row.map(clean))});
  const fmt = v => Number(v.toPrecision(10)).toString();
  const eliminate = (r, c, phase) => {
    const factor = m[r][c];
    if (Math.abs(factor) < eps) return;
    for (let j = 0; j < 4; j++) m[r][j] = clean(m[r][j] - factor * m[c][j]);
    record(`R${r+1} ← R${r+1} ${factor < 0 ? '+' : '−'} ${fmt(Math.abs(factor))} × R${c+1}`, phase);
  };
  record('Original augmented matrix', 'Input');
  for (let c = 0; c < 3; c++) {
    if (Math.abs(m[c][c]) < eps) {
      let pivot = c + 1;
      while (pivot < 3 && Math.abs(m[pivot][c]) < eps) pivot++;
      if (pivot === 3) throw Error('Report does not determine a unique ticket breakdown.');
      [m[c], m[pivot]] = [m[pivot], m[c]];
      record(`R${c+1} ↔ R${pivot+1}`, 'Forward elimination');
    }
    const divisor = m[c][c];
    if (Math.abs(divisor - 1) >= eps) {
      for (let j = 0; j < 4; j++) m[c][j] = clean(m[c][j] / divisor);
      record(`R${c+1} ← R${c+1} ÷ (${fmt(divisor)})`, 'Forward elimination');
    }
    for (let r = c + 1; r < 3; r++) eliminate(r, c, 'Forward elimination');
  }
  record('Row echelon form (REF)', 'REF');
  for (let c = 2; c >= 0; c--) {
    for (let r = c - 1; r >= 0; r--) eliminate(r, c, 'Back elimination');
  }
  record('Reduced row echelon form (RREF)', 'RREF');
  const answer = m.map(row => row[3]);
  if (answer.some(v => v < -1e-8 || Math.abs(v - Math.round(v)) > 1e-7)) throw Error('Report is inconsistent with whole, non-negative ticket counts.');
  const counts = answer.map(Math.round);
  if (
    Math.abs(counts.reduce((sum, v) => sum + v, 0) - b[0]) > 1e-7 ||
    Math.abs(counts.reduce((sum, v, i) => sum + v * p[i], 0) - b[1]) > 1e-7 ||
    Math.abs(counts.reduce((sum, v, i) => sum + v * a[i], 0) - b[2]) > 1e-7
  ) {
    throw Error('Ticket report could not be verified.');
  }
  return {standard: counts[0], student: counts[1], vip: counts[2], total: b[0], revenue: b[1], luggage: b[2], steps, operations: steps.filter(s => s.phase.endsWith('elimination')).map(s => s.label)};
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { solveTicketMatrix };
}
