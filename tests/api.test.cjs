const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { createApp } = require('../src/app');
const { seedDatabase } = require('../src/seed/seedData');
const Booking = require('../src/models/Booking');
const User = require('../src/models/User');
const Company = require('../src/models/Company');
const Bus = require('../src/models/Bus');
const Route = require('../src/models/Route');
const Trip = require('../src/models/Trip');
const SalesReport = require('../src/models/SalesReport');

async function run() {
  const mongod = await MongoMemoryServer.create();
  let app;

  try {
    await mongoose.connect(mongod.getUri());
    await Promise.all([
      User.init(),
      Company.init(),
      Bus.init(),
      Route.init(),
      Trip.init(),
      Booking.init(),
      SalesReport.init()
    ]);
    await seedDatabase();
    app = createApp();

    // 1. Health & Public seeded data
    const health = await request(app).get('/api/health').expect(200);
    assert.equal(health.body.status, 'ok');

    const pubCompanies = await request(app).get('/api/public/companies').expect(200);
    assert.equal(pubCompanies.body.companies.length, 5);

    const pubTrips = await request(app).get('/api/public/trips').expect(200);
    assert.equal(pubTrips.body.trips.length, 9);
    const sahalTrip = pubTrips.body.trips.find(t => t.tripCode === 'BG101');
    assert.ok(sahalTrip);

    // 2. Passenger registration, bcrypt, HttpOnly cookie & logout
    const passengerAgent = request.agent(app);
    const regRes = await passengerAgent
      .post('/api/auth/register')
      .send({ name: 'Amina Hassan', email: 'amina@example.com', password: 'Password123', phone: '634441111' })
      .expect(201);

    const setCookieHeader = regRes.headers['set-cookie']?.[0] || '';
    assert.ok(setCookieHeader.includes('HttpOnly'), 'Auth cookie must be HttpOnly');
    assert.equal(regRes.body.user.role, 'passenger');

    const storedUser = await User.findOne({ email: 'amina@example.com' }).lean();
    assert.ok(storedUser.passwordHash && storedUser.passwordHash !== 'Password123');

    const meRes = await passengerAgent.get('/api/auth/me').expect(200);
    assert.equal(meRes.body.user.email, 'amina@example.com');

    // 3. Company registration & Super Admin approval workflow
    await request(app)
      .post('/api/auth/register-company')
      .send({
        name: 'Horn Express',
        owner: 'Abdi Ali',
        email: 'horn@busgo.com',
        phone: '634442222',
        password: 'Password123'
      })
      .expect(201);

    // Pending company cannot log in
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'horn@busgo.com', password: 'Password123', portal: 'admin' })
      .expect(403);

    // Passenger cannot access Super Admin or Company Admin routes
    await passengerAgent.get('/api/owner/overview').expect(403);
    await passengerAgent.get('/api/admin/overview').expect(403);

    // Super Admin login & approve Horn Express
    const ownerAgent = request.agent(app);
    await ownerAgent
      .post('/api/auth/login')
      .send({ email: 'admin@busgo.com', password: 'Admin123', portal: 'owner' })
      .expect(200);

    const ownerOverview = await ownerAgent.get('/api/owner/overview').expect(200);
    assert.equal(ownerOverview.body.companies.length, 6);
    const hornCompany = ownerOverview.body.companies.find(c => c.name === 'Horn Express');
    assert.equal(hornCompany.status, 'pending');

    await ownerAgent
      .patch(`/api/owner/companies/${hornCompany.id}/status`)
      .send({ status: 'approved' })
      .expect(200);

    // Now Horn Express admin can log in
    const hornAgent = request.agent(app);
    await hornAgent
      .post('/api/auth/login')
      .send({ email: 'horn@busgo.com', password: 'Password123', portal: 'admin' })
      .expect(200);

    // 4. Company Admin manages buses, trips, prices, and reports with strict isolation
    const sahalAgent = request.agent(app);
    await sahalAgent
      .post('/api/auth/login')
      .send({ email: 'company@busgo.com', password: 'Company123', portal: 'admin' })
      .expect(200);

    const sahalOverview = await sahalAgent.get('/api/admin/overview').expect(200);
    assert.equal(sahalOverview.body.matrix.standard, 2);
    assert.equal(sahalOverview.body.matrix.student, 4);
    assert.equal(sahalOverview.body.matrix.vip, 4);
    assert.equal(sahalOverview.body.matrix.luggage, 120);

    const newBusRes = await sahalAgent
      .post('/api/admin/buses')
      .send({ name: 'Sahal VIP 99', plateNumber: 'SL-999', busType: 'VIP', seatCount: 32 })
      .expect(201);
    const sahalBusId = newBusRes.body.bus.id;

    const newTripRes = await sahalAgent
      .post('/api/admin/trips')
      .send({
        from: 'Hargeisa',
        to: 'Gabiley',
        busId: sahalBusId,
        time: '11:00',
        arrival: '12:15',
        prices: { Standard: 6, Student: 4, VIP: 10 }
      })
      .expect(201);
    const sahalNewTripId = newTripRes.body.trip.id;

    // Cross-company isolation: Horn Express CANNOT touch Sahal's bus or trip
    await hornAgent
      .patch(`/api/admin/buses/${sahalBusId}`)
      .send({ seatCount: 20 })
      .expect(404);

    await hornAgent
      .patch(`/api/admin/trips/${sahalNewTripId}/prices`)
      .send({ Standard: 1, Student: 1, VIP: 1 })
      .expect(404);

    // Matrix report update & validation
    const updatedReport = await sahalAgent
      .put('/api/admin/report')
      .send({ total: 12, revenue: 57, luggage: 120 })
      .expect(200);
    assert.equal(updatedReport.body.matrix.standard, 3);
    assert.equal(updatedReport.body.matrix.student, 6);
    assert.equal(updatedReport.body.matrix.vip, 3);

    await sahalAgent
      .put('/api/admin/report')
      .send({ total: 10, revenue: 1, luggage: 120 })
      .expect(400);

    // 5. Concurrent duplicate seat booking prevention
    const travelDate = '2026-12-10';
    const seatBefore = await request(app)
      .get(`/api/public/trips/${sahalTrip.id}/seats?date=${travelDate}`)
      .expect(200);
    assert.deepEqual(seatBefore.body.bookedSeats, []);

    const concurrentAttempts = Array.from({ length: 10 }, () =>
      passengerAgent
        .post('/api/bookings')
        .send({
          tripId: sahalTrip.id,
          date: travelDate,
          seat: 'A1',
          type: 'VIP',
          passenger: 'Amina Hassan',
          phone: '634441111',
          method: 'ZAAD'
        })
    );

    const results = await Promise.all(concurrentAttempts);
    const successes = results.filter(r => r.status === 201);
    const conflicts = results.filter(r => r.status === 409);
    assert.equal(successes.length, 1, 'Exactly one concurrent booking must succeed');
    assert.equal(conflicts.length, 9, 'All other concurrent attempts must fail with 409 Conflict');

    const bookingRef = successes[0].body.booking.ref;
    assert.equal(successes[0].body.booking.price, 8);

    const seatAfter = await request(app)
      .get(`/api/public/trips/${sahalTrip.id}/seats?date=${travelDate}`)
      .expect(200);
    assert.deepEqual(seatAfter.body.bookedSeats, ['A1']);

    // Cross-company check-in isolation: Horn Express CANNOT check in Sahal's booking
    await hornAgent
      .post('/api/admin/bookings/checkin')
      .send({ ref: bookingRef })
      .expect(404);

    // Sahal CAN check in its own booking
    await sahalAgent
      .post('/api/admin/bookings/checkin')
      .send({ ref: bookingRef })
      .expect(200);

    // Other passenger CANNOT cancel Amina's booking
    const passenger2Agent = request.agent(app);
    await passenger2Agent
      .post('/api/auth/login')
      .send({ email: 'user@busgo.com', password: 'User123', portal: 'passenger' })
      .expect(200);

    await passenger2Agent
      .patch(`/api/bookings/${bookingRef}/cancel`)
      .expect(404);

    // Amina cancels her booking -> seat A1 is freed -> Passenger 2 can book A1
    await passengerAgent
      .patch(`/api/bookings/${bookingRef}/cancel`)
      .expect(200);

    const seatAfterCancel = await request(app)
      .get(`/api/public/trips/${sahalTrip.id}/seats?date=${travelDate}`)
      .expect(200);
    assert.deepEqual(seatAfterCancel.body.bookedSeats, []);

    await passenger2Agent
      .post('/api/bookings')
      .send({
        tripId: sahalTrip.id,
        date: travelDate,
        seat: 'A1',
        type: 'Student',
        passenger: 'Demo Passenger',
        phone: '634000000',
        method: 'eDahab'
      })
      .expect(201);

    // 6. Super Admin suspending a company blocks its admin APIs & hides its trips
    await ownerAgent
      .patch(`/api/owner/companies/${hornCompany.id}/status`)
      .send({ status: 'suspended' })
      .expect(200);

    await hornAgent.get('/api/admin/overview').expect(403);

    // Logout clears cookie
    await passengerAgent.post('/api/auth/logout').expect(200);
    const afterLogout = await passengerAgent.get('/api/auth/me').expect(200);
    assert.equal(afterLogout.body.user, null);

    // 7. Production deployment hardening checks
    const prevNodeEnv = process.env.NODE_ENV;
    const prevJwtSecret = process.env.JWT_SECRET;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_SECRET;

      const { getJwtSecret } = require('../src/middleware/auth');
      assert.throws(() => getJwtSecret(), /JWT_SECRET/);

      process.env.JWT_SECRET = 'test-production-secret-at-least-32-chars';

      // Auto-demo seeding must be skipped in production
      const { seedDatabase: seedInProd, seedCatalog } = require('../src/seed/seedData');
      assert.equal(await seedInProd(), false);

      // Default demo admin credentials are blocked in production
      await request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@busgo.com', password: 'Admin123', portal: 'owner' })
        .expect(403);

      await request(app)
        .post('/api/auth/login')
        .send({ email: 'company@busgo.com', password: 'Company123', portal: 'admin' })
        .expect(403);

      // Strong production Super Admin login succeeds and issues Secure + HttpOnly cookie
      await seedCatalog({
        ownerEmail: 'prod-owner@busgo.com',
        ownerPassword: 'StrongProdPassword!2026',
        getCompanyPassword: () => 'UnusedStrongCompanyPass!2026',
        includeDemoPassenger: false
      });

      const prodLogin = await request(app)
        .post('/api/auth/login')
        .set('x-forwarded-proto', 'https')
        .send({ email: 'prod-owner@busgo.com', password: 'StrongProdPassword!2026', portal: 'owner' })
        .expect(200);

      const prodCookie = prodLogin.headers['set-cookie']?.[0] || '';
      assert.ok(prodCookie.includes('HttpOnly'), 'Production cookie must be HttpOnly');
      assert.ok(prodCookie.includes('Secure'), 'Production HTTPS cookie must include Secure');

      // Connection reuse helper returns cached connection
      const { connectDB } = require('../src/config/db');
      globalThis.__busgoMongoose = { conn: mongoose.connection, promise: Promise.resolve(mongoose.connection), indexesReady: true };
      const reused = await connectDB(mongod.getUri());
      assert.equal(reused, mongoose.connection);
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
      if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevJwtSecret;
    }

    console.log('All full-stack API, RBAC, isolation, matrix, concurrency, and production tests passed!');
  } finally {
    await mongoose.disconnect().catch(() => {});
    if (mongod) await mongod.stop();
  }
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
