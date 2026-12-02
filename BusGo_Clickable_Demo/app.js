const app = document.getElementById('app');
const cities = ['Hargeisa', 'Berbera', 'Borama', 'Burco', 'Ceerigaabo', 'Gabiley'];
const defaultPrices = { Standard: 5, Student: 3, VIP: 8 };
const defaultReport = { total: 10, revenue: 54, luggage: 120, prices: [5, 3, 8], allowances: [10, 5, 20] };
const reportB = { total: 12, revenue: 57, luggage: 120, prices: [5, 3, 8], allowances: [10, 5, 20] };

const state = {
  route: 'home',
  from: 'Hargeisa',
  to: 'Berbera',
  date: tomorrow(),
  companyFilter: '',
  trip: null,
  seat: null,
  bookedSeats: [],
  type: 'Standard',
  passenger: '',
  phone: '',
  method: 'ZAAD',
  account: null,
  company: null,
  publicCompanies: [],
  trips: [],
  bookings: [],
  adminBuses: [],
  adminTrips: [],
  adminBookings: [],
  report: { ...defaultReport },
  adminMatrix: null,
  ownerOverview: null,
  initialized: false
};

function tomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = v => {
  const d = new Date((v || tomorrow()) + 'T12:00:00');
  return isNaN(+d) ? String(v) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.style.display = 'block';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.style.display = 'none'; }, 3500);
}

function go(page) {
  location.hash = page;
}

function pageTop() {
  window.scrollTo({ top: 0, behavior: 'instant' });
  app.focus({ preventScroll: true });
}

const btn = (txt, page, cls = 'btn-yellow') => `<button class="btn ${cls}" data-go="${page}">${txt}</button>`;

function sectionHeading(kicker, title, subtitle) {
  return `<div class="page-heading"><div class="kicker">${kicker}</div><h1>${title}</h1><p class="subtitle">${subtitle}</p></div>`;
}

function options(selected) {
  return cities.map(c => `<option value="${c}" ${c === selected ? 'selected' : ''}>${c}</option>`).join('');
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(path, {
    credentials: 'include',
    ...options,
    headers
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data;
}

function tripPrices(trip) {
  return trip?.prices || defaultPrices;
}

function selectedTrip() {
  return state.trip || state.trips[0] || null;
}

async function loadPublicData() {
  const [compRes, tripsRes] = await Promise.all([
    api('/api/public/companies'),
    api('/api/public/trips')
  ]);
  state.publicCompanies = compRes.companies || [];
  state.trips = tripsRes.trips || [];
}

async function loadSeatAvailability(tripId, date) {
  if (!tripId) {
    state.bookedSeats = [];
    return;
  }
  const data = await api(`/api/public/trips/${encodeURIComponent(tripId)}/seats?date=${encodeURIComponent(date)}`);
  state.bookedSeats = data.bookedSeats || [];
}

async function loadPassengerBookings() {
  const data = await api('/api/bookings');
  state.bookings = data.bookings || [];
}

async function loadAdminOverview() {
  const data = await api('/api/admin/overview');
  state.company = data.company;
  state.adminBuses = data.buses || [];
  state.adminTrips = data.trips || [];
  state.adminBookings = data.bookings || [];
  state.report = data.report || { ...defaultReport };
  state.adminMatrix = data.matrix || null;
}

async function loadOwnerOverview() {
  state.ownerOverview = await api('/api/owner/overview');
}

async function refreshRoleData() {
  if (state.account?.role === 'passenger') {
    await loadPassengerBookings();
  } else if (state.account?.role === 'admin') {
    await loadAdminOverview();
  } else if (state.account?.role === 'owner') {
    await loadOwnerOverview();
  }
}

async function bootstrap() {
  try {
    const me = await api('/api/auth/me');
    state.account = me.user || null;
    state.company = me.company || null;
    await loadPublicData();
    await refreshRoleData();
  } catch (err) {
    toast(err.message || 'Unable to connect to BusGo server.');
  } finally {
    state.initialized = true;
    render();
  }
}

function searchForm(hero = false) {
  return `<form id="searchForm" class="${hero ? 'hero-form' : 'content-box form-grid'}"><div class="field"><label for="from">From</label><select id="from" name="from">${options(state.from)}</select></div><div class="field"><label for="to">To</label><select id="to" name="to">${options(state.to)}</select></div><div class="field"><label for="date">Travel date</label><input type="date" name="date" id="date" value="${state.date}" min="${tomorrow()}" required></div><button class="btn btn-yellow" type="submit">⌕ &nbsp; Search buses</button></form>`;
}

function home() {
  return `<section class="hero"><div class="hero-inner"><div class="kicker" style="color:#ffdc73">Your journey, made effortless</div><h1>Travel the country,<br><span class="accent">seat secured.</span></h1><p>Discover beautiful destinations and book intercity bus journeys across Somaliland and Somalia in just a few simple steps.</p></div></section>${searchForm(true)}<section class="section wrap"><div class="section-top"><div><div class="kicker">Explore our destinations</div><h2>Where will you go next?</h2><p class="subtitle">Beautiful places are closer than you think. Explore popular routes from Hargeisa.</p></div><a class="link" href="#routes">Explore routes ↗</a></div><div class="cards"><article class="card"><img src="assets/berbera.jpg" alt="Berbera coastal landscape"><div class="card-pad"><div class="kicker">Coastal escape</div><h3>Berbera</h3><p>Where golden sands meet the sea.</p><p style="margin-top:16px"><a class="link" href="#routes" data-preset="Berbera">Discover route →</a></p></div></article><article class="card"><img src="assets/borama.jpg" alt="Scenic green hills near Borama"><div class="card-pad"><div class="kicker">Western highlands</div><h3>Borama</h3><p>Rolling hills, beautiful horizons.</p><p style="margin-top:16px"><a class="link" href="#routes" data-preset="Borama">Discover route →</a></p></div></article><article class="card"><img src="assets/burco.jpg" alt="Scenic road through the countryside near Burco"><div class="card-pad"><div class="kicker">Discover the road</div><h3>Burco</h3><p>Unforgettable journeys across the country.</p><p style="margin-top:16px"><a class="link" href="#routes" data-preset="Burco">Discover route →</a></p></div></article></div></section><section id="how-section" class="section" style="background:#f2efe8"><div class="wrap"><div class="section-top"><div><div class="kicker">Simple from start to finish</div><h2>Three steps to the open road.</h2></div></div><div class="feature-row"><div class="feature"><div class="step-num">01</div><h3>Find your route</h3><p>Enter your departure point, destination and preferred travel day.</p></div><div class="feature"><div class="step-num">02</div><h3>Choose your seat</h3><p>Select your ticket type and a comfortable seat before checkout.</p></div><div class="feature"><div class="step-num">03</div><h3>Get your ticket</h3><p>Complete your booking and receive your digital booking reference.</p></div></div></div></section><section class="section wrap"><div class="support-strip"><div class="support-copy"><div class="kicker">Travel, confidently</div><h2>More than a ticket.<br><span class="accent">A better journey.</span></h2><p>A focused experience for booking, seat selection and trip management, designed around how people travel here.</p>${btn('Explore available journeys →', 'routes')}</div><img src="assets/bus.png" alt="Passenger bus in BusGo design"></div></section>`;
}

function tripList() {
  const filtered = state.trips.filter(t => t.from === state.from && t.to === state.to && (!state.companyFilter || t.operator === state.companyFilter));
  return filtered.length
    ? filtered.map(t => {
        const minFare = Math.min(...Object.values(tripPrices(t)));
        return `<article class="trip-card"><img class="trip-photo" src="${esc(t.image)}" alt="Destination landscape"><div><div class="flex-between"><h3>${esc(t.operator)}</h3><span class="pill light-pill">${esc(t.type)}</span></div><div><b>${esc(t.time)}</b> &nbsp;→&nbsp; <b>${esc(t.arrival)}</b></div><div class="trip-meta"><span>◷ ${esc(t.duration)}</span><span>▣ ${t.seats} seats</span><span>${esc(t.from)} → ${esc(t.to)}</span></div></div><div class="trip-price"><div><div class="small">Tickets from</div><strong>$${minFare}</strong></div><button class="btn btn-yellow btn-sm" data-trip="${esc(t.id)}">Select seats →</button></div></article>`;
      }).join('')
    : `<div class="empty">No routes match this search.<br>Try Hargeisa → Berbera, Borama or Burco.</div>`;
}

function routes() {
  const routeOperators = state.publicCompanies.filter(c => state.trips.some(t => t.operator === c.name && t.from === state.from && t.to === state.to));
  return `<div class="wrap">${sectionHeading('Journeys / Search', 'Find your next journey.', 'Compare available departures from approved transport companies and choose the seat that feels right.')}${searchForm()}<div class="search-layout" style="margin-top:26px"><aside class="filter-box"><h3>Quick filters</h3><p class="muted">Filter by approved transport company.</p><div class="divider"></div><div class="field"><label for="companyFilter">Transport company</label><select id="companyFilter"><option value="">All companies</option>${routeOperators.map(c => `<option value="${esc(c.name)}" ${state.companyFilter === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div><div class="divider"></div><div class="mini-title">Ticket types</div><label>✓ Standard</label><label>✓ Student</label><label>✓ VIP</label><div class="divider"></div><div class="notice">Real-time seat availability and company schedules served from the BusGo database.</div></aside><div><div class="flex-between" style="margin-bottom:17px"><h3>${esc(state.from)} → ${esc(state.to)}</h3><span class="pill">${fmtDate(state.date)}</span></div><div class="trip-list">${tripList()}</div></div></div></div>`;
}

async function pickTrip(id) {
  const trip = state.trips.find(t => t.id === id);
  if (!trip) return;
  state.trip = trip;
  state.seat = null;
  try {
    await loadSeatAvailability(trip.id, state.date);
  } catch (err) {
    toast(err.message);
  }
  go('seats');
}

function seatMap() {
  const t = selectedTrip();
  if (!t) return '';
  const used = new Set(state.bookedSeats || []);
  const rows = Math.ceil(t.seats / 4);
  let html = '';
  for (let r = 0; r < rows; r++) {
    const letter = String.fromCharCode(65 + r);
    for (let c = 1; c <= 4; c++) {
      if (c === 3) html += '<div class="aisle"></div>';
      const sn = letter + c;
      if (r * 4 + c > t.seats) {
        html += '<div></div>';
        continue;
      }
      html += `<button type="button" aria-pressed="${state.seat === sn}" class="seat ${state.seat === sn ? 'selected' : ''}" data-seat="${sn}" ${used.has(sn) ? 'disabled' : ''} aria-label="Seat ${sn}${used.has(sn) ? ', reserved' : ''}">${sn}</button>`;
    }
  }
  return `<div class="seat-grid">${html}</div>`;
}

function summary(extra = '') {
  const t = selectedTrip();
  if (!t) return '';
  const p = tripPrices(t);
  return `<div class="summary-list"><div><span>Route</span><strong>${esc(t.from)} → ${esc(t.to)}</strong></div><div><span>Travel date</span><strong>${fmtDate(state.date)}</strong></div><div><span>Departure</span><strong>${esc(t.time)}</strong></div><div><span>Ticket type</span><strong>${esc(state.type)}</strong></div><div><span>Seat</span><strong>${esc(state.seat || 'Not selected')}</strong></div><div><span>Total</span><strong>$${p[state.type]}</strong></div>${extra}</div>`;
}

function seats() {
  const t = selectedTrip();
  if (!t) return routes();
  const p = tripPrices(t);
  return `<div class="wrap">${sectionHeading('Booking / Step 1 of 3', 'Choose your seat.', 'A simple, comfortable booking experience from search to confirmation.')}<div class="booking-layout"><section class="content-box"><div class="progress"><b>01 Select seat</b> — 02 Passenger details — 03 Checkout</div><h3>${esc(t.from)} → ${esc(t.to)}</h3><p class="muted">${esc(t.operator)} · ${fmtDate(state.date)} · ${esc(t.time)}</p><div class="field" style="max-width:280px"><label>Ticket category</label><select id="ticketType">${Object.keys(p).map(k => `<option value="${k}" ${k === state.type ? 'selected' : ''}>${k} ($${p[k]})</option>`).join('')}</select></div><div class="seat-legend" style="margin-top:25px"><span><i class="dot"></i> Available</span><span><i class="dot yellow"></i> Selected</span><span><i class="dot gray"></i> Booked</span></div><div id="seatMap">${seatMap()}</div><p class="center muted small">Live seat availability from MongoDB. Pick one available seat to continue.</p></section><aside class="content-box" style="align-self:start"><h3>Booking summary</h3><div id="seatSummary">${summary()}</div><button class="btn btn-yellow full" id="continueSeat" style="margin-top:23px">Continue →</button><button class="btn btn-outline full" data-go="routes" style="margin-top:10px">← Back to search</button></aside></div></div>`;
}

function details() {
  if (!state.trip || !state.seat) return routes();
  const defaultName = state.passenger || state.account?.name || '';
  const defaultPhone = state.phone || state.account?.phone || '';
  return `<div class="wrap">${sectionHeading('Booking / Step 2 of 3', 'Passenger details.', 'Almost there. Enter the passenger information for your ticket.')}<div class="booking-layout"><form id="detailsForm" class="content-box stack"><div class="progress">01 Seat selected — <b>02 Passenger details</b> — 03 Checkout</div><h3>Who’s travelling?</h3><div class="form-grid"><div class="field"><label>Full name</label><input id="passenger" required minlength="2" value="${esc(defaultName)}" placeholder="Passenger full name"></div><div class="field"><label>Phone number</label><input id="phone" required minlength="6" value="${esc(defaultPhone)}" placeholder="e.g. 63 XXX XXXX"></div></div><p class="muted small">Your booking is persisted securely to your BusGo account.</p><div class="side-actions"><button class="btn btn-outline" type="button" data-go="seats">Back</button><button class="btn btn-yellow" type="submit">Continue to checkout →</button></div></form><aside class="content-box" style="align-self:start"><h3>Your journey</h3>${summary()}</aside></div></div>`;
}

function checkout() {
  if (!state.trip || !state.seat) return routes();
  const p = tripPrices(selectedTrip());
  return `<div class="wrap">${sectionHeading('Booking / Step 3 of 3', 'Simple, secure checkout.', 'Select a payment option to finish your reservation.')}<div class="booking-layout"><section class="content-box"><div class="progress">01 Seat — 02 Passenger — <b>03 Checkout</b></div><h3>Choose payment method</h3><div class="notice" style="margin:18px 0">Sandbox payment UI: ZAAD and eDahab integrations are simulated; your seat reservation is saved in MongoDB.</div><div class="payment-options">${['ZAAD', 'eDahab', 'Demo card'].map(v => `<label class="pay-option"><input type="radio" name="payment" value="${v}" ${state.method === v ? 'checked' : ''}><span><strong>${v}</strong><br><span class="small">Simulated payment — instant confirmation</span></span></label>`).join('')}</div><button id="confirmBooking" class="btn btn-yellow full" style="margin-top:25px">Complete booking · $${p[state.type]} →</button></section><aside class="content-box" style="align-self:start"><h3>Booking summary</h3>${summary()}<div style="margin-top:20px" class="small">Passenger: ${esc(state.passenger)}</div></aside></div></div>`;
}

async function confirmBooking() {
  if (!state.trip || !state.seat || !state.passenger) {
    toast('Please complete your booking details first.');
    go('details');
    return;
  }
  const btnEl = document.getElementById('confirmBooking');
  if (btnEl) btnEl.disabled = true;
  try {
    const res = await api('/api/bookings', {
      method: 'POST',
      body: JSON.stringify({
        tripId: state.trip.id,
        date: state.date,
        seat: state.seat,
        type: state.type,
        passenger: state.passenger,
        phone: state.phone,
        method: state.method
      })
    });
    state.bookings.unshift(res.booking);
    state.seat = null;
    await loadSeatAvailability(state.trip.id, state.date);
    location.hash = 'ticket/' + res.booking.ref;
    toast('Booking confirmed.');
  } catch (err) {
    toast(err.message);
    if (err.message.toLowerCase().includes('seat')) {
      state.seat = null;
      try {
        await loadSeatAvailability(state.trip.id, state.date);
      } catch {}
      go('seats');
    }
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
}

function ticket(ref) {
  const b = state.bookings.find(x => x.ref === ref);
  if (!b) return bookingsPage();
  return `<div class="wrap"><div class="page-heading center"><div class="success-icon">✓</div><div class="kicker" style="margin-top:25px">Booking confirmed</div><h1>Your ticket is ready.</h1><p class="subtitle" style="margin:auto">Your seat reservation is confirmed and stored in your BusGo account.</p></div><div class="ticket-shell"><div class="ticket-head"><strong style="font-size:24px">▣ Bus<span class="accent">Go</span></strong><span>${esc(b.ref)}</span></div><div class="ticket-body"><div class="flex-between"><div><div class="mini-title">Your journey</div><h2 style="font-size:30px;margin:10px 0">${esc(b.from)} → ${esc(b.to)}</h2><p class="muted">${esc(b.operator)}</p></div><span class="pill">${esc(b.type)}</span></div><div class="divider"></div><div class="form-grid"><div><div class="mini-title">Passenger</div><h3>${esc(b.passenger)}</h3></div><div><div class="mini-title">Departure</div><h3>${fmtDate(b.date)} · ${esc(b.time)}</h3></div><div><div class="mini-title">Seat</div><h3>${esc(b.seat)}</h3></div><div><div class="mini-title">Ticket price</div><h3>$${b.price}</h3></div></div><div class="divider"></div><div class="ticket-code">${esc(b.ref)}<div class="small" style="letter-spacing:0;margin-top:7px">Present this booking reference for driver check-in</div></div><div class="side-actions" style="margin-top:20px"><button class="btn btn-yellow" onclick="window.print()">Print ticket</button>${btn('My bookings', 'bookings', 'btn-outline')}</div></div></div></div>`;
}

function bookingsPage() {
  const list = state.bookings;
  return `<div class="wrap">${sectionHeading('Your journeys', 'My bookings.', 'All reservations saved to your account are shown here.')}<div style="padding-bottom:80px">${list.length ? `<div class="content-box table-scroll"><table><thead><tr><th>Reference</th><th>Company</th><th>Route</th><th>Travel date</th><th>Seat</th><th>Type</th><th>Status</th><th></th></tr></thead><tbody>${list.map(b => `<tr><td><b>${esc(b.ref)}</b></td><td>${esc(b.operator)}</td><td>${esc(b.from)} → ${esc(b.to)}</td><td>${fmtDate(b.date)}</td><td>${esc(b.seat)}</td><td>${esc(b.type)}</td><td><span class="tag ${b.status === 'Cancelled' ? 'warn' : ''}">${esc(b.status)}</span></td><td><button class="btn btn-outline btn-sm" data-ticket="${esc(b.ref)}">View</button> ${b.status !== 'Cancelled' ? `<button class="btn btn-outline btn-sm" data-cancel="${esc(b.ref)}">Cancel</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><h3>Your story starts on the road.</h3><p>No bookings yet. Find your first journey and choose a seat.</p>${btn('Explore routes →', 'routes')}</div>`}</div></div>`;
}

function adminLogin() {
  return `<div class="wrap"><div class="auth-wrap"><form id="adminAuth" class="content-box stack"><div class="kicker">BusGo / Company portal</div><h2>Company login</h2><p class="muted">Authorized management accounts only. Approved company required.</p><div class="field"><label>Email</label><input type="email" name="email" required></div><div class="field"><label>Password</label><input type="password" name="password" required></div><button class="btn btn-yellow full">Access company dashboard →</button><a class="link" href="#company-register">Register your company</a></form></div></div>`;
}

function auth(kind) {
  return `<div class="wrap"><div class="auth-wrap"><form id="authForm" data-kind="${kind}" class="content-box stack"><div class="kicker">BusGo / Passenger portal</div><h2>${kind === 'login' ? 'Welcome back.' : 'Let’s get you moving.'}</h2><p class="muted">Sign in with your BusGo passenger account.</p>${kind === 'register' ? `<div class="field"><label>Full name</label><input name="name" required minlength="2" placeholder="Your name"></div><div class="field"><label>Phone number</label><input name="phone" placeholder="e.g. 63 XXX XXXX"></div>` : ''}<div class="field"><label>Email address</label><input name="email" type="email" required placeholder="name@example.com"></div><div class="field"><label>Password</label><input name="password" type="password" minlength="6" required placeholder="At least 6 characters"></div><button class="btn btn-yellow full" type="submit">${kind === 'login' ? 'Log in' : 'Create account'} →</button><p class="center muted small">${kind === 'login' ? 'New to BusGo? <a class="link" href="#register">Sign up</a>' : 'Already have an account? <a class="link" href="#login">Log in</a>'}</p></form></div></div>`;
}

function support() {
  return `<div class="wrap">${sectionHeading('We’re here to help', 'Every journey deserves peace of mind.', 'Explore common questions or send an inquiry.')}<div class="booking-layout"><div class="content-box"><h3>Frequently asked questions</h3>${[['Can I change my booking?', 'You can cancel an active booking in My Bookings and book another seat.'], ['How is seat availability handled?', 'Seat availability is tracked in real time in MongoDB to prevent duplicate bookings.'], ['Where is my ticket?', 'Your confirmed ticket is saved under My Bookings in your account.'], ['How does check-in work?', 'Present your booking reference to the company driver console for verification.']].map(([q, a]) => `<details style="padding:15px 0;border-bottom:1px solid var(--line)"><summary style="cursor:pointer;font-weight:800">${q}</summary><p style="margin:13px 0 0" class="muted">${a}</p></details>`).join('')}</div><form id="supportForm" class="content-box stack"><h3>Send a message</h3><div class="field"><label>Your name</label><input required name="name" placeholder="Full name"></div><div class="field"><label>Email</label><input required type="email" name="email" placeholder="you@example.com"></div><div class="field"><label>Message</label><textarea required name="message" rows="5" placeholder="How can we help?"></textarea></div><button type="submit" class="btn btn-yellow">Send message →</button><p class="small">Local inquiry confirmation.</p></form></div></div>`;
}

function reportView() {
  let r = state.adminMatrix;
  if (!r) {
    try {
      r = solveTicketMatrix(state.report);
    } catch (e) {
      return `<div class="notice alert">${esc(e.message)}</div>`;
    }
  }
  const vals = [['Standard', r.standard], ['Student', r.student], ['VIP', r.vip]];
  return `<div class="stat-grid" style="grid-template-columns:repeat(3,1fr)">${vals.map(([n, v]) => `<div class="stat"><div class="small">${n} tickets</div><b>${v}</b></div>`).join('')}</div><div class="bar-chart">${vals.map(([n, v]) => `<div class="bar-item"><div class="bar" style="--bar:${Math.max(3, v / Math.max(1, r.total) * 195)}px"></div><b>${v}</b><br>${n}</div>`).join('')}</div>${matrixDetails(r)}`;
}

function matrixDetails(result) {
  if (state.account?.role !== 'admin') return '';
  const number = v => esc(Number(v.toPrecision(9)).toString());
  const p = state.report.prices || [5, 3, 8];
  const a = state.report.allowances || [10, 5, 20];
  return `<section class="matrix-details"><div class="divider"></div><h3>Matrix calculation</h3><p class="small">Live calculation from the current aggregate report. Columns: Standard, Student, VIP | total.</p><button type="button" class="btn btn-yellow full" id="toggleMatrix" aria-expanded="false" aria-controls="matrix-steps">View Row Operations <span aria-hidden="true">↓</span></button><div id="matrix-steps" class="matrix-panel" hidden>${result.steps.map((step, i) => `<div class="matrix-step"><div class="matrix-step-heading"><span class="pill light-pill">${esc(step.phase)}</span><span class="small">Step ${i + 1}</span></div><strong>${esc(step.label)}</strong><div class="matrix-scroll"><table class="matrix-table" aria-label="Augmented matrix"><tbody>${step.matrix.map(row => `<tr>${row.map((v, j) => `<td class="${j === 3 ? 'matrix-rhs' : ''}">${number(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`).join('')}<div class="notice">Verified result: Standard ${result.standard}, Student ${result.student}, VIP ${result.vip}.<br>Passengers: ${result.standard} + ${result.student} + ${result.vip} = ${result.total}.<br>Revenue: $${result.standard * p[0]} + $${result.student * p[1]} + $${result.vip * p[2]} = $${result.revenue}.<br>Luggage allowance: ${result.standard * a[0]} + ${result.student * a[1]} + ${result.vip * a[2]} = ${result.luggage} kg.</div></div></section>`;
}

function dashSidebar(active = 'dashboard') {
  return `<aside class="sidebar"><div class="staff-sidebar-label">COMPANY WORKSPACE</div>${[['dashboard', '⌂ Overview'], ['report', '▤ Sales reports'], ['admin-bookings', '▣ Bookings'], ['admin-trips', '▤ Trips & Fleet'], ['driver', '◈ Driver'], ['logout', '↗ Log out']].map(([route, label]) => `<a href="#${route}" class="${route === active ? 'active' : ''}">${label}</a>`).join('')}</aside>`;
}

function dashboard(page = 'dashboard') {
  const sold = state.adminBookings.filter(b => b.status !== 'Cancelled');
  const rev = sold.reduce((a, b) => a + Number(b.price || 0), 0);
  const cp = state.company?.ticketPrices || defaultPrices;
  return `<div class="dashboard-layout">${dashSidebar(page)}<div class="dash-main"><div class="kicker">${esc(state.company?.name)} / Management</div><div class="flex-between"><div><h2 style="margin:0">${page === 'report' ? 'Ticket sales reports' : 'Overview dashboard'}</h2><p class="muted">Live MongoDB company workspace</p></div><span class="pill">Approved</span></div><div class="stat-grid"><div class="stat"><div class="small">Active bookings</div><b>${sold.length}</b></div><div class="stat"><div class="small">Booked revenue</div><b>$${rev}</b></div><div class="stat"><div class="small">Company trips</div><b>${state.adminTrips.length}</b></div><div class="stat"><div class="small">Fleet buses</div><b>${state.adminBuses.length}</b></div></div><div class="report-grid"><div class="content-box"><div class="flex-between"><h3>Ticket sales analytics</h3><span class="pill light-pill">3×3 report</span></div><p class="muted small">Aggregate report uses REF/RREF. Open Row Operations to inspect the live calculation.</p><div id="reportResults">${reportView()}</div></div><div class="content-box"><div class="flex-between"><h3>Recent bookings</h3><button class="btn btn-outline btn-sm" id="exportReport">Export CSV</button></div>${sold.length ? `<div class="table-scroll"><table><thead><tr><th>Passenger</th><th>Route</th><th>Type</th></tr></thead><tbody>${sold.map(b => `<tr><td>${esc(b.passenger)}</td><td>${esc(b.from)} → ${esc(b.to)}</td><td>${esc(b.type)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="muted">No active bookings yet.</p>`}<div class="divider"></div><h3>Sample report controls</h3><p class="small">Update the aggregate report in MongoDB; counts and row operations recalculate via the matrix solver.</p><div class="side-actions"><button class="chip ${state.report.total === 10 && state.report.revenue === 54 && state.report.luggage === 120 ? 'active' : ''}" data-report="a">Report A</button><button class="chip ${state.report.total === 12 && state.report.revenue === 57 && state.report.luggage === 120 ? 'active' : ''}" data-report="b">Report B</button></div><form id="reportForm" class="stack" style="margin-top:17px"><div class="form-grid"><div class="field"><label>Total passengers</label><input type="number" min="0" required name="total" value="${state.report.total}"></div><div class="field"><label>Total revenue ($)</label><input type="number" min="0" step="0.01" required name="revenue" value="${state.report.revenue}"></div><div class="field"><label>Total luggage allowance (kg)</label><input type="number" min="0" step="0.01" required name="luggage" value="${state.report.luggage}"></div></div><button class="btn btn-outline" type="submit">Update aggregate report</button></form><div class="divider"></div><h3>Default ticket prices</h3><form id="companyPricesForm" class="stack"><div class="form-grid"><div class="field"><label>Standard ($)</label><input type="number" min="1" step="0.5" required name="Standard" value="${cp.Standard}"></div><div class="field"><label>Student ($)</label><input type="number" min="1" step="0.5" required name="Student" value="${cp.Student}"></div><div class="field"><label>VIP ($)</label><input type="number" min="1" step="0.5" required name="VIP" value="${cp.VIP}"></div></div><button class="btn btn-outline" type="submit">Save default prices</button></form></div></div></div></div>`;
}

function adminBookings() {
  const list = state.adminBookings;
  return `<div class="dashboard-layout">${dashSidebar('admin-bookings')}<div class="dash-main">${sectionHeading('Management / Bookings', 'Booking management', 'All reservations made for your company.')}<div style="padding-bottom:80px">${list.length ? `<div class="content-box table-scroll"><table><thead><tr><th>Reference</th><th>Passenger</th><th>Route</th><th>Date</th><th>Seat</th><th>Type</th><th>Fare</th><th>Status</th><th></th></tr></thead><tbody>${list.map(b => `<tr><td><b>${esc(b.ref)}</b></td><td>${esc(b.passenger)}</td><td>${esc(b.from)} → ${esc(b.to)}</td><td>${fmtDate(b.date)}</td><td>${esc(b.seat)}</td><td>${esc(b.type)}</td><td>$${b.price}</td><td><span class="tag ${b.status === 'Cancelled' ? 'warn' : ''}">${esc(b.status)}</span></td><td>${b.status !== 'Cancelled' ? `<button class="btn btn-outline btn-sm" data-admin-cancel="${esc(b.ref)}">Cancel</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty"><h3>No bookings yet.</h3><p>Passenger reservations for your company trips will appear here.</p></div>`}</div></div></div>`;
}

function busForm() {
  return `<form id="companyBus" class="content-box stack" style="margin:16px 0"><h3>Add bus to fleet</h3><div class="form-grid"><div class="field"><label>Bus name</label><input name="name" required placeholder="e.g. Sahal Express 2"></div><div class="field"><label>Plate number</label><input name="plateNumber" required placeholder="e.g. SL-204"></div><div class="field"><label>Bus type</label><select name="busType"><option value="Standard">Standard</option><option value="Comfort">Comfort</option><option value="VIP">VIP</option></select></div><div class="field"><label>Seats (4–60)</label><input name="seatCount" type="number" min="4" max="60" value="40" required></div></div><button class="btn btn-yellow">Add bus</button></form>`;
}

function tripForm() {
  const cp = state.company?.ticketPrices || defaultPrices;
  const busSelect = state.adminBuses.length
    ? `<div class="field"><label>Bus</label><select name="busId">${state.adminBuses.filter(b => b.active).map(b => `<option value="${esc(b.id)}">${esc(b.name)} (${esc(b.plateNumber)} · ${b.seatCount} seats)</option>`).join('')}</select></div>`
    : `<div class="field"><label>Seats</label><input name="seats" type="number" min="4" max="60" value="40" required></div>`;
  return `<form id="companyTrip" class="content-box stack" style="margin:16px 0"><h3>Add departure</h3><div class="form-grid"><div class="field"><label>From</label><select name="from">${options('Hargeisa')}</select></div><div class="field"><label>To</label><select name="to">${options('Berbera')}</select></div>${busSelect}<div class="field"><label>Departure</label><input name="time" type="time" required></div><div class="field"><label>Arrival</label><input name="arrival" type="time" required></div><div class="field"><label>Standard ($)</label><input name="priceStandard" type="number" min="1" step="0.5" value="${cp.Standard}" required></div><div class="field"><label>Student ($)</label><input name="priceStudent" type="number" min="1" step="0.5" value="${cp.Student}" required></div><div class="field"><label>VIP ($)</label><input name="priceVIP" type="number" min="1" step="0.5" value="${cp.VIP}" required></div></div><button class="btn btn-yellow">Add departure</button></form>`;
}

function adminTrips() {
  return `<div class="dashboard-layout">${dashSidebar('admin-trips')}<div class="dash-main"><h2>Fleet, routes & departures</h2><p class="muted">Manage your company’s buses, schedules, and ticket prices.</p>${busForm()}<div class="content-box table-scroll" style="margin-bottom:18px"><h3>Company fleet</h3>${state.adminBuses.length ? `<table><thead><tr><th>Name</th><th>Plate</th><th>Type</th><th>Seats</th><th>Status</th></tr></thead><tbody>${state.adminBuses.map(b => `<tr><td>${esc(b.name)}</td><td>${esc(b.plateNumber)}</td><td>${esc(b.busType)}</td><td>${b.seatCount}</td><td><span class="tag">${b.active ? 'Active' : 'Inactive'}</span></td></tr>`).join('')}</tbody></table>` : '<p class="muted">No buses registered yet.</p>'}</div>${tripForm()}<div class="content-box table-scroll"><h3>Scheduled departures</h3>${state.adminTrips.length ? `<table><thead><tr><th>Code</th><th>Journey</th><th>Departure</th><th>Seats</th><th>Prices (Std/Stu/VIP)</th><th>Status</th></tr></thead><tbody>${state.adminTrips.map(t => `<tr><td><b>${esc(t.tripCode)}</b></td><td>${esc(t.from)} → ${esc(t.to)}</td><td>${esc(t.time)}</td><td>${t.seats}</td><td>$${t.prices?.Standard ?? 5} / $${t.prices?.Student ?? 3} / $${t.prices?.VIP ?? 8} <button class="btn btn-outline btn-sm" data-edit-trip-prices="${esc(t.id)}">Edit prices</button></td><td><span class="tag">${esc(t.status)}</span></td></tr>`).join('')}</tbody></table>` : '<p class="muted">No departures yet.</p>'}</div></div></div>`;
}

function driver() {
  const active = state.adminBookings.filter(b => b.status !== 'Cancelled');
  return `<div class="dashboard-layout">${dashSidebar('driver')}<div class="dash-main"><div class="kicker">Operations / Driver</div><h2>Passenger check-in.</h2><p class="muted">Enter a booking reference for your company to mark it as checked in.</p><div class="report-grid"><form id="checkinForm" class="content-box stack"><h3>Verify booking</h3><div class="field"><label>Booking reference</label><input name="ref" placeholder="BG-XXXXXXXX" required></div><button class="btn btn-yellow" type="submit">Verify reference →</button><p class="small">Only active bookings belonging to ${esc(state.company?.name)} can be checked in here.</p></form><div class="content-box"><h3>Passenger manifest</h3>${active.length ? `<div class="table-scroll"><table><thead><tr><th>Reference</th><th>Name</th><th>Seat</th><th>Check-in</th></tr></thead><tbody>${active.map(b => `<tr><td><b>${esc(b.ref)}</b></td><td>${esc(b.passenger)}</td><td>${esc(b.seat)}</td><td>${b.checkedIn ? '<span class="tag">Checked in</span>' : 'Pending'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No active passengers have booked yet.</p>'}</div></div></div></div>`;
}

function fields(items) {
  return items.map(([name, label, type]) => `<div class="field"><label>${label}</label><input name="${name}" type="${type || 'text'}" required></div>`).join('');
}

function companyRegister() {
  return `<div class="wrap"><div class="auth-wrap"><form id="companyRegister" class="content-box stack"><div class="kicker">BusGo / Partners</div><h2>Register your company</h2><p class="muted">Submit your partner application. Super Admin approval is required before login.</p>${fields([['name', 'Company name'], ['owner', 'Owner name'], ['email', 'Business email', 'email'], ['phone', 'Phone', 'tel'], ['password', 'Password', 'password']])}<button class="btn btn-yellow">Submit application</button><a class="link" href="#admin-login">Company login</a></form></div></div>`;
}

function ownerLogin() {
  return `<div class="wrap"><div class="auth-wrap"><form id="ownerAuth" class="content-box stack"><div class="kicker">BusGo / Platform owner</div><h2>Super Admin login</h2>${fields([['email', 'Email', 'email'], ['password', 'Password', 'password']])}<button class="btn btn-yellow">Log in</button></form></div></div>`;
}

function ownerDashboard() {
  const page = state.route;
  const ov = state.ownerOverview || { companies: [], stats: { totalCompanies: 0, approvedCompanies: 0, pendingCompanies: 0, totalTrips: 0, activeBookings: 0, bookedRevenue: 0 } };
  const allCompanies = ov.companies || [];
  const counts = ['approved', 'pending', 'suspended', 'rejected'].map(status => [status, allCompanies.filter(c => c.status === status).length]);
  const nav = [['owner', 'Overview'], ['owner-companies', 'Companies'], ['owner-reports', 'Matrix reports'], ['logout', 'Log out']];
  const sidebar = `<aside class="sidebar"><div class="staff-sidebar-label">PLATFORM OWNER</div>${nav.map(([route, label]) => `<a href="#${route}" class="${page === route ? 'active' : ''}">${label}</a>`).join('')}</aside>`;
  const stats = `<div class="stat-grid"><div class="stat"><div class="small">Registered companies</div><b>${ov.stats.totalCompanies}</b></div><div class="stat"><div class="small">Approved companies</div><b>${ov.stats.approvedCompanies}</b></div><div class="stat"><div class="small">Pending applications</div><b>${ov.stats.pendingCompanies}</b></div><div class="stat"><div class="small">Active bookings</div><b>${ov.stats.activeBookings}</b></div></div>`;
  const overview = `${stats}<div class="report-grid"><section class="content-box"><h3>Company status</h3>${counts.map(([status, count]) => `<div class="status-chart-row"><span>${status}</span><div class="status-track"><div style="width:${count / Math.max(1, allCompanies.length) * 100}%"></div></div><b>${count}</b></div>`).join('')}</section><section class="content-box"><h3>Platform activity</h3><p class="muted">Live MongoDB platform metrics.</p><div class="summary-list"><div><span>Scheduled departures</span><strong>${ov.stats.totalTrips}</strong></div><div><span>Active bookings</span><strong>${ov.stats.activeBookings}</strong></div><div><span>Booked revenue</span><strong>$${ov.stats.bookedRevenue}</strong></div></div>${btn('Manage companies', 'owner-companies')}</section></div>`;
  const companyTable = `<div class="content-box table-scroll"><table><thead><tr><th>Company</th><th>Email</th><th>Status</th><th>Actions</th><th>Matrix report</th></tr></thead><tbody>${allCompanies.map(c => `<tr><td>${esc(c.name)}</td><td>${esc(c.email)}</td><td>${esc(c.status)}</td><td>${['approved', 'rejected', 'suspended'].filter(v => v !== c.status).map(v => `<button class="btn btn-outline btn-sm" data-company="${esc(c.id)}" data-status="${v}">${v === 'approved' ? 'Approve' : v === 'rejected' ? 'Reject' : 'Suspend'}</button>`).join(' ')}</td><td>${c.matrix ? `Standard ${c.matrix.standard} · Student ${c.matrix.student} · VIP ${c.matrix.vip}` : 'Unavailable'}</td></tr>`).join('')}</tbody></table></div>`;
  const reports = `<div class="content-box table-scroll"><h3>Company matrix reports</h3><p class="muted">Calculated from each company's saved aggregate sales report via the matrix solver.</p><table><thead><tr><th>Company</th><th>Standard</th><th>Student</th><th>VIP</th><th>Passengers</th><th>Revenue</th><th>Luggage</th></tr></thead><tbody>${allCompanies.map(c => c.matrix ? `<tr><td>${esc(c.name)}</td><td>${c.matrix.standard}</td><td>${c.matrix.student}</td><td>${c.matrix.vip}</td><td>${c.matrix.total}</td><td>$${c.matrix.revenue}</td><td>${c.matrix.luggage} kg</td></tr>` : `<tr><td>${esc(c.name)}</td><td colspan="6">Unavailable</td></tr>`).join('')}</tbody></table></div>`;
  return `<div class="dashboard-layout staff-layout">${sidebar}<div class="dash-main"><div class="kicker">Platform management</div><div class="flex-between"><h2>${page === 'owner-companies' ? 'Company management' : page === 'owner-reports' ? 'Matrix reports' : 'Super Admin dashboard'}</h2><span class="pill">Platform Owner</span></div><p class="muted">Manage the BusGo transport network.</p>${page === 'owner-companies' ? companyTable : page === 'owner-reports' ? reports : overview}</div></div>`;
}

async function handleLogout() {
  try {
    await api('/api/auth/logout', { method: 'POST' });
  } catch {}
  state.account = null;
  state.company = null;
  state.bookings = [];
  state.adminBuses = [];
  state.adminTrips = [];
  state.adminBookings = [];
  state.adminMatrix = null;
  state.ownerOverview = null;
  await loadPublicData().catch(() => {});
  go('home');
}

function render() {
  if (!state.initialized) return;
  const route = decodeURIComponent(location.hash.replace(/^#\/?/, '') || 'home');
  const [page, arg] = route.split('/');
  const staff = ['dashboard', 'report', 'admin-bookings', 'admin-trips', 'driver'];
  const passenger = ['seats', 'details', 'checkout', 'bookings', 'ticket'];

  if (page === 'logout') {
    handleLogout();
    return;
  }
  if (['owner', 'owner-companies', 'owner-reports'].includes(page) && state.account?.role !== 'owner') {
    go('owner-login');
    return;
  }
  if (state.account?.role === 'owner' && !['owner', 'owner-companies', 'owner-reports', 'logout'].includes(page)) {
    go('owner');
    return;
  }
  if (staff.includes(page) && (state.account?.role !== 'admin' || state.company?.status !== 'approved')) {
    go('admin-login');
    return;
  }
  if (passenger.includes(page) && state.account?.role !== 'passenger') {
    if (state.account?.role === 'admin') {
      go('dashboard');
      return;
    }
    sessionStorage.setItem('busgo-return', route);
    go('login');
    return;
  }
  if (state.account?.role === 'admin' && !staff.includes(page) && page !== 'admin-login') {
    go('dashboard');
    return;
  }

  const staffView = ['admin', 'owner'].includes(state.account?.role);
  document.body.classList.toggle('staff-mode', staffView);
  document.querySelector('.desktop-nav').hidden = staffView;
  document.querySelector('.desktop-nav').style.display = staffView ? 'none' : '';
  document.getElementById('mobileNav').hidden = true;
  document.querySelector('.topbar .brand').href = staffView ? (state.account.role === 'owner' ? '#owner' : '#dashboard') : '#home';
  document.querySelector('.header-actions').innerHTML = state.account
    ? `<span class="pill">${state.account.role === 'owner' ? 'Super Admin' : state.account.role === 'admin' ? 'Company Admin' : 'Passenger'}</span><button class="btn btn-ghost" data-go="logout">Log out</button>`
    : `<button class="btn btn-ghost" data-go="login">Passenger login</button><button class="btn btn-yellow" data-go="register">Sign up</button><button id="mobileMenu" class="menu-button" aria-label="Toggle menu">☰</button>`;

  state.route = page;
  const views = {
    home,
    routes,
    seats,
    details,
    checkout,
    bookings: bookingsPage,
    login: () => auth('login'),
    register: () => auth('register'),
    'admin-login': adminLogin,
    'owner-login': ownerLogin,
    'company-register': companyRegister,
    owner: ownerDashboard,
    'owner-companies': ownerDashboard,
    'owner-reports': ownerDashboard,
    support,
    dashboard: () => dashboard('dashboard'),
    report: () => dashboard('report'),
    'admin-bookings': adminBookings,
    'admin-trips': adminTrips,
    driver
  };

  app.innerHTML = page === 'ticket' ? ticket(arg) : (views[page] || home)();
  document.querySelectorAll('.desktop-nav a').forEach(a => {
    const active = a.getAttribute('href') === '#' + page;
    a.style.color = active ? 'var(--yellow)' : '';
    if (active) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  pageTop();
  enhanceView();
}

window.addEventListener('hashchange', render);

document.addEventListener('submit', async e => {
  const form = e.target;

  if (form.id === 'searchForm') {
    e.preventDefault();
    const f = new FormData(form);
    state.companyFilter = '';
    state.from = f.get('from');
    state.to = f.get('to');
    state.date = f.get('date') || tomorrow();
    if (state.from === state.to) {
      toast('Choose two different cities.');
      return;
    }
    try {
      await loadPublicData();
    } catch {}
    if (state.route === 'routes') render();
    else go('routes');
    return;
  }

  if (form.id === 'detailsForm') {
    e.preventDefault();
    state.passenger = form.querySelector('#passenger').value.trim();
    state.phone = form.querySelector('#phone').value.trim();
    if (state.passenger.length < 2 || state.phone.length < 6) {
      toast('Please enter valid passenger information.');
      return;
    }
    go('checkout');
    return;
  }

  if (form.id === 'authForm') {
    e.preventDefault();
    const f = new FormData(form);
    const kind = form.dataset.kind;
    try {
      const payload = {
        email: f.get('email'),
        password: f.get('password'),
        ...(kind === 'register' ? { name: f.get('name'), phone: f.get('phone') } : { portal: 'passenger' })
      };
      const res = await api(kind === 'register' ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      state.account = res.user;
      state.company = res.company;
      await refreshRoleData();
      const next = sessionStorage.getItem('busgo-return');
      sessionStorage.removeItem('busgo-return');
      if (next && next.startsWith('seats') && state.trip) {
        await loadSeatAvailability(state.trip.id, state.date);
      }
      go(next || 'home');
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  if (form.id === 'adminAuth') {
    e.preventDefault();
    const f = new FormData(form);
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: f.get('email'),
          password: f.get('password'),
          portal: 'admin'
        })
      });
      state.account = res.user;
      state.company = res.company;
      await loadAdminOverview();
      go('dashboard');
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  if (form.id === 'ownerAuth') {
    e.preventDefault();
    const f = new FormData(form);
    try {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          email: f.get('email'),
          password: f.get('password'),
          portal: 'owner'
        })
      });
      state.account = res.user;
      state.company = null;
      await loadOwnerOverview();
      go('owner');
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  if (form.id === 'companyRegister') {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    try {
      await api('/api/auth/register-company', {
        method: 'POST',
        body: JSON.stringify(d)
      });
      toast('Application submitted for approval.');
      go('admin-login');
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  if (form.id === 'supportForm') {
    e.preventDefault();
    form.reset();
    toast('Message received.');
    return;
  }

  if (form.id === 'checkinForm') {
    e.preventDefault();
    const ref = new FormData(form).get('ref').trim().toUpperCase();
    try {
      await api('/api/admin/bookings/checkin', {
        method: 'POST',
        body: JSON.stringify({ ref })
      });
      await loadAdminOverview();
      toast('Passenger check-in successful.');
      render();
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  if (form.id === 'reportForm') {
    e.preventDefault();
    const f = new FormData(form);
    const next = {
      total: +f.get('total'),
      revenue: +f.get('revenue'),
      luggage: +f.get('luggage')
    };
    try {
      solveTicketMatrix(next);
      const res = await api('/api/admin/report', {
        method: 'PUT',
        body: JSON.stringify(next)
      });
      state.report = res.report;
      state.adminMatrix = res.matrix;
      toast('Aggregate report updated.');
      render();
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  if (form.id === 'companyPricesForm') {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    try {
      const res = await api('/api/admin/company/prices', {
        method: 'PATCH',
        body: JSON.stringify({
          Standard: +d.Standard,
          Student: +d.Student,
          VIP: +d.VIP
        })
      });
      state.company.ticketPrices = res.ticketPrices;
      toast('Default ticket prices saved.');
      render();
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  if (form.id === 'companyBus') {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    try {
      await api('/api/admin/buses', {
        method: 'POST',
        body: JSON.stringify({
          name: d.name,
          plateNumber: d.plateNumber,
          busType: d.busType,
          seatCount: +d.seatCount
        })
      });
      await loadAdminOverview();
      toast('Bus added to fleet.');
      render();
    } catch (err) {
      toast(err.message);
    }
    return;
  }

  if (form.id === 'companyTrip') {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(form));
    try {
      await api('/api/admin/trips', {
        method: 'POST',
        body: JSON.stringify({
          from: d.from,
          to: d.to,
          busId: d.busId || undefined,
          seats: d.seats ? +d.seats : undefined,
          time: d.time,
          arrival: d.arrival,
          prices: {
            Standard: +d.priceStandard,
            Student: +d.priceStudent,
            VIP: +d.priceVIP
          }
        })
      });
      await Promise.all([loadAdminOverview(), loadPublicData()]);
      toast('Departure added.');
      render();
    } catch (err) {
      toast(err.message);
    }
  }
});

document.addEventListener('change', e => {
  if (e.target.id === 'companyFilter') {
    state.companyFilter = e.target.value;
    render();
  }
  if (e.target.id === 'ticketType') {
    state.type = e.target.value;
    document.getElementById('seatSummary').innerHTML = summary();
  }
  if (e.target.name === 'payment') {
    state.method = e.target.value;
  }
});

document.addEventListener('click', async e => {
  const el = e.target.closest('[data-go],[data-trip],[data-seat],[data-preset],[data-ticket],[data-cancel],[data-admin-cancel],[data-report],[data-company],[data-status],[data-edit-trip-prices],#continueSeat,#confirmBooking,#mobileMenu');
  if (!el) return;

  if (el.hasAttribute('data-go')) go(el.dataset.go);
  if (el.dataset.trip) await pickTrip(el.dataset.trip);
  if (el.dataset.seat) {
    state.seat = el.dataset.seat;
    document.getElementById('seatMap').innerHTML = seatMap();
    document.getElementById('seatSummary').innerHTML = summary();
  }
  if (el.dataset.preset) {
    e.preventDefault();
    state.from = 'Hargeisa';
    state.to = el.dataset.preset;
    go('routes');
  }
  if (el.dataset.ticket) go('ticket/' + el.dataset.ticket);
  if (el.dataset.cancel) {
    const b = state.bookings.find(x => x.ref === el.dataset.cancel);
    if (b) showCancelDialog(b);
  }
  if (el.dataset.adminCancel && state.account?.role === 'admin') {
    try {
      await api(`/api/admin/bookings/${encodeURIComponent(el.dataset.adminCancel)}/cancel`, { method: 'PATCH' });
      await loadAdminOverview();
      toast('Booking cancelled and seat released.');
      render();
    } catch (err) {
      toast(err.message);
    }
  }
  if (el.dataset.report && state.account?.role === 'admin') {
    const next = el.dataset.report === 'a' ? { total: 10, revenue: 54, luggage: 120 } : { total: 12, revenue: 57, luggage: 120 };
    try {
      const res = await api('/api/admin/report', {
        method: 'PUT',
        body: JSON.stringify(next)
      });
      state.report = res.report;
      state.adminMatrix = res.matrix;
      render();
    } catch (err) {
      toast(err.message);
    }
  }
  if (el.dataset.company && el.dataset.status && state.account?.role === 'owner') {
    try {
      await api(`/api/owner/companies/${encodeURIComponent(el.dataset.company)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: el.dataset.status })
      });
      await Promise.all([loadOwnerOverview(), loadPublicData()]);
      toast(`Company marked ${el.dataset.status}.`);
      render();
    } catch (err) {
      toast(err.message);
    }
  }
  if (el.dataset.editTripPrices && state.account?.role === 'admin') {
    const trip = state.adminTrips.find(t => t.id === el.dataset.editTripPrices);
    if (!trip) return;
    const raw = window.prompt(
      `Enter prices for ${trip.tripCode} (${trip.from} → ${trip.to}) as Standard,Student,VIP`,
      `${trip.prices.Standard},${trip.prices.Student},${trip.prices.VIP}`
    );
    if (!raw) return;
    const parts = raw.split(',').map(v => Number(v.trim()));
    if (parts.length !== 3 || parts.some(v => !Number.isFinite(v) || v <= 0)) {
      toast('Enter three positive numbers separated by commas (e.g. 5,3,8).');
      return;
    }
    try {
      await api(`/api/admin/trips/${encodeURIComponent(trip.id)}/prices`, {
        method: 'PATCH',
        body: JSON.stringify({ Standard: parts[0], Student: parts[1], VIP: parts[2] })
      });
      await Promise.all([loadAdminOverview(), loadPublicData()]);
      toast('Trip prices updated.');
      render();
    } catch (err) {
      toast(err.message);
    }
  }
  if (el.id === 'continueSeat') {
    if (!state.seat) toast('Select an available seat first.');
    else go('details');
  }
  if (el.id === 'confirmBooking') await confirmBooking();
  if (el.id === 'mobileMenu') {
    const nav = document.getElementById('mobileNav');
    nav.hidden = !nav.hidden;
  }
});

document.addEventListener('click', e => {
  if (e.target.closest('.mobile-nav a')) document.getElementById('mobileNav').hidden = true;
});

function enhanceView() {
  app.querySelectorAll('.field').forEach((field, i) => {
    const label = field.querySelector('label');
    const input = field.querySelector('input,select,textarea');
    if (label && input) {
      if (!input.id) input.id = 'field-' + i;
      label.htmlFor = input.id;
    }
  });
  app.querySelectorAll('input[type=email]').forEach(x => { x.autocomplete = 'email'; });
  app.querySelectorAll('input[type=password]').forEach(x => { x.autocomplete = state.route === 'register' ? 'new-password' : 'current-password'; });
  const recent = app.querySelector('#exportReport')?.closest('.content-box');
  if (recent) {
    const table = recent.querySelector('table');
    if (table) {
      const filter = document.createElement('input');
      filter.type = 'search';
      filter.placeholder = 'Search recent bookings';
      filter.setAttribute('aria-label', 'Search recent bookings');
      filter.className = 'report-search';
      table.parentElement.before(filter);
      filter.addEventListener('input', () => {
        const q = filter.value.toLowerCase();
        table.querySelectorAll('tbody tr').forEach(row => {
          row.hidden = !row.textContent.toLowerCase().includes(q);
        });
      });
    }
  }
  app.classList.remove('page-enter');
  void app.offsetWidth;
  app.classList.add('page-enter');
}

function showCancelDialog(booking) {
  const dialog = document.getElementById('cancelDialog');
  dialog.querySelector('.cancel-ref').textContent = booking.ref;
  dialog.returnValue = '';
  dialog.onclose = async () => {
    if (dialog.returnValue === 'confirm') {
      try {
        await api(`/api/bookings/${encodeURIComponent(booking.ref)}/cancel`, { method: 'PATCH' });
        await loadPassengerBookings();
        if (state.trip && state.trip.id === booking.tripId) {
          await loadSeatAvailability(state.trip.id, state.date);
        }
        toast('Booking cancelled and seat released.');
        render();
      } catch (err) {
        toast(err.message);
      }
    }
  };
  dialog.showModal();
}

function exportReport() {
  const r = state.adminMatrix || solveTicketMatrix(state.report);
  const p = state.report.prices || [5, 3, 8];
  const a = state.report.allowances || [10, 5, 20];
  const rows = [
    ['Ticket category', 'Count', 'Unit price (USD)', 'Revenue (USD)', 'Luggage allowance (kg)', 'Total luggage (kg)'],
    ['Standard', r.standard, p[0], r.standard * p[0], a[0], r.standard * a[0]],
    ['Student', r.student, p[1], r.student * p[1], a[1], r.student * a[1]],
    ['VIP', r.vip, p[2], r.vip * p[2], a[2], r.vip * a[2]],
    ['Total', r.total, '', r.revenue, '', r.luggage]
  ];
  const url = URL.createObjectURL(new Blob([rows.map(row => row.join(',')).join('\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'busgo-matrix-report.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Matrix report exported.');
}

document.addEventListener('click', e => {
  const toggle = e.target.closest('#toggleMatrix');
  if (toggle && state.account?.role === 'admin') {
    const panel = document.getElementById('matrix-steps');
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    toggle.innerHTML = panel.hidden ? 'View Row Operations <span aria-hidden="true">↓</span>' : 'Hide Row Operations <span aria-hidden="true">↑</span>';
  }
  if (e.target.closest('#exportReport') && state.account?.role === 'admin') {
    try {
      exportReport();
    } catch (error) {
      toast(error.message);
    }
  }
});

bootstrap();
