# BusGo — Clickable Design Prototype

A self-contained HTML/CSS/JavaScript prototype based on the user's Lovable video design reference: warm black, yellow, white, large travel imagery, clean cards and forms.

## Open

Double-click `index.html` to open in a modern web browser. No installation or account needed. If your browser restricts local files, run `python -m http.server 8000` inside this folder and visit http://localhost:8000.

## Explore

- Home → search available sample routes
- Choose a sample bus → pick Standard/Student/VIP category and an available seat
- Passenger details → sandbox checkout → demo ticket and printable booking reference
- My Bookings → view or cancel demo tickets
- Driver console → verify a test booking reference
- Admin dashboard → sample analytics, local bookings, and aggregate report examples
- Support → FAQ and local-only demo contact form

### Linear Algebra

`matrixSolver.js` contains a real 3×3 Gauss–Jordan RREF implementation with pivoting and input validation. The demo report uses:

```
x + y + z = 10
5x + 3y + 8z = 54
10x + 5y + 20z = 120
```

Result: Standard 2, Student 4, VIP 4. Admin dashboard displays the calculated counts, not the row operations. Report B is another valid dataset: 12 total passengers, $57 revenue, 120 kg total luggage allowance → 3, 6, 3.

**Full-Stack Architecture:** The Express + Mongoose backend (`server.js`, `src/`) serves this frontend and provides REST APIs (`/api/auth`, `/api/public`, `/api/bookings`, `/api/admin`, `/api/owner`) with `bcrypt` password hashing, `HttpOnly` JWT cookies, role-based access control, company isolation, and atomic MongoDB seat locking. Run `npm install`, configure `.env` from `.env.example`, and run `npm start` (with MongoDB running) or `npm test` to run unit and integration tests.

## What's real in the prototype

Clickable routing, forms, search, seat selection, local booking persistence (localStorage), cancellation, a test checkout flow, printable ticket, booking-reference check-in, and dynamic matrix reports.

## What's not connected

No real transportation operators or schedules, real mobile-money payments, database/server login, email, scanned QR codes, or permanent reservations. All prices, operators, departures and sample users are illustrative. No real money is charged. No user data is uploaded by this prototype.

## Images

Images were extracted from the user's supplied Lovable walkthrough video and are embedded as local assets, preserving the visible look of the design. They may not be identical in resolution or licensing to the original Lovable source assets.


## Separate demo logins
Passenger: user@busgo.com / User123 (or sign up). Admin: admin@busgo.com / Admin123 via Admin login in footer. Routes are guarded in JavaScript only; credentials and local data are not secure. Backend authentication and per-user booking isolation are future work.

## Admin matrix inspection
Log in as admin, then open Sales reports. Row Operations shows the actual augmented matrix and each recorded operation, including REF and RREF. The solver source is in matrixSolver.js; open it in VS Code. Row operations update with Report A/B or custom valid inputs. This panel is restricted by the demo's client-side role guard; this is not server-side security. Reports remain illustrative aggregate inputs, independent of local passenger bookings.

## Frontend polish
- Admin dashboard: View Row Operations expands the live solver trace; it starts collapsed. The trace includes REF, RREF and arithmetic verification. Source code remains in VS Code.
- CSV export for the current sample matrix report, recent booking search, cancellation confirmation dialog, accessible form labels and focus, responsive matrix cards, reduced-motion support and ticket print styling.
- Run `node tests/matrix.test.cjs` to check 343 valid reports and three invalid inputs.
- This remains a frontend-only demo with illustrative reports, localStorage accounts and no real payments. No backend was added.

## Multi-company demo
- Super Admin: admin@busgo.com / Admin123 (footer Super Admin login).
- Company Admin: company@busgo.com / Company123 (footer Company login; Sahal Transport Group).
- Passenger: user@busgo.com / User123.
- Become a partner registers a pending company; the owner approves it. Approved companies can add departures. Passengers can filter by company after route search. Each company has its own stored aggregate matrix report; sample reports are not live booking aggregates. Fares remain fixed at $5/$3/$8. Data and credentials are localStorage demo data, not secure authentication or tenant isolation. Old bookings without owner identifiers are not shown to passenger accounts.

## Somaliland company examples
Sahal Transport Group, Sacaada Transportation, Super Transportation, Nabad-Gale Transportation and Star Bus are real-world names used solely for the classroom prototype. No partnership or actual schedule, fare or booking is represented. Demo accounts are fictional. Use a fresh browser profile if older localStorage company names persist.
