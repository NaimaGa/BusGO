# BusGo Update Plan

1. **Matrix Solver (`matrixSolver.js`)**: Replace the third constraint (`x + y = standardStudent`) with total luggage allowance (`10x + 5y + 20z = luggage`, configurable via `allowances = [10, 5, 20]`). Preserve Gauss–Jordan forward/back elimination, REF/RREF step recording, uniqueness checks, non-negative integer validation, and 3-equation verification.
2. **Dashboards & Reports (`app.js`)**:
   - Update default report A (`total: 10, revenue: 54, luggage: 120` → Standard 2, Student 4, VIP 4) and preset report B (`total: 12, revenue: 57, luggage: 120` → Standard 3, Student 6, VIP 3).
   - Migrate any legacy `localStorage` company reports that only stored `standardStudent`.
   - Update Company Admin inputs (`Total passengers`, `Total revenue ($)`, `Total luggage allowance (kg)`), `View Row Operations` trace verification notice, CSV export, and Super Admin `Matrix reports` table.
3. **Tests & Docs (`tests/matrix.test.cjs`, `README.md`)**: Update automated tests for 343 valid luggage-based reports and invalid/singular cases, and update `README.md` equations and report notes.
4. **Verification**: Run `node tests/matrix.test.cjs` and verify all existing flows in `app.js` remain intact.
