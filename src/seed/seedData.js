const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const Company = require('../models/Company');
const Bus = require('../models/Bus');
const Route = require('../models/Route');
const Trip = require('../models/Trip');
const SalesReport = require('../models/SalesReport');
const { solveTicketMatrix } = require('../../BusGo_Clickable_Demo/matrixSolver');

const SEED_COMPANIES = [
  { name: 'Sahal Transport Group', ownerName: 'Sahal Management', email: 'company@busgo.com', phone: '63 440 1001' },
  { name: 'Sacaada Transportation', ownerName: 'Sacaada Management', email: 'company2@busgo.com', phone: '63 440 1002' },
  { name: 'Super Transportation', ownerName: 'Super Management', email: 'company3@busgo.com', phone: '63 440 1003' },
  { name: 'Nabad-Gale Transportation', ownerName: 'Nabad-Gale Management', email: 'company4@busgo.com', phone: '63 440 1004' },
  { name: 'Star Bus', ownerName: 'Star Bus Management', email: 'company5@busgo.com', phone: '63 440 1005' }
];

const SEED_ROUTES = [
  { from: 'Hargeisa', to: 'Berbera', estimatedDuration: '3h 15m', image: 'assets/berbera.jpg' },
  { from: 'Hargeisa', to: 'Borama', estimatedDuration: '3h', image: 'assets/borama.jpg' },
  { from: 'Hargeisa', to: 'Burco', estimatedDuration: '4h 45m', image: 'assets/burco.jpg' },
  { from: 'Berbera', to: 'Hargeisa', estimatedDuration: '3h 15m', image: 'assets/berbera.jpg' },
  { from: 'Borama', to: 'Hargeisa', estimatedDuration: '3h', image: 'assets/borama.jpg' },
  { from: 'Burco', to: 'Ceerigaabo', estimatedDuration: '6h', image: 'assets/burco.jpg' }
];

const SEED_TRIPS = [
  { tripCode: 'BG101', operator: 'Sahal Transport Group', from: 'Hargeisa', to: 'Berbera', departureTime: '08:00', arrivalTime: '11:15', duration: '3h 15m', seatCount: 36, busType: 'Comfort', image: 'assets/berbera.jpg' },
  { tripCode: 'BG102', operator: 'Sacaada Transportation', from: 'Hargeisa', to: 'Borama', departureTime: '09:30', arrivalTime: '12:30', duration: '3h', seatCount: 42, busType: 'Standard', image: 'assets/borama.jpg' },
  { tripCode: 'BG103', operator: 'Super Transportation', from: 'Hargeisa', to: 'Burco', departureTime: '07:15', arrivalTime: '12:00', duration: '4h 45m', seatCount: 40, busType: 'Comfort', image: 'assets/burco.jpg' },
  { tripCode: 'BG104', operator: 'Nabad-Gale Transportation', from: 'Berbera', to: 'Hargeisa', departureTime: '15:00', arrivalTime: '18:15', duration: '3h 15m', seatCount: 36, busType: 'Standard', image: 'assets/berbera.jpg' },
  { tripCode: 'BG105', operator: 'Star Bus', from: 'Borama', to: 'Hargeisa', departureTime: '14:00', arrivalTime: '17:00', duration: '3h', seatCount: 42, busType: 'Standard', image: 'assets/borama.jpg' },
  { tripCode: 'BG106', operator: 'Super Transportation', from: 'Burco', to: 'Ceerigaabo', departureTime: '07:00', arrivalTime: '13:00', duration: '6h', seatCount: 30, busType: 'Comfort', image: 'assets/burco.jpg' },
  { tripCode: 'BG107', operator: 'Sacaada Transportation', from: 'Hargeisa', to: 'Berbera', departureTime: '10:00', arrivalTime: '13:15', duration: '3h 15m', seatCount: 36, busType: 'Comfort', image: 'assets/berbera.jpg' },
  { tripCode: 'BG108', operator: 'Sahal Transport Group', from: 'Hargeisa', to: 'Borama', departureTime: '12:00', arrivalTime: '15:00', duration: '3h', seatCount: 42, busType: 'Standard', image: 'assets/borama.jpg' },
  { tripCode: 'BG109', operator: 'Sahal Transport Group', from: 'Hargeisa', to: 'Burco', departureTime: '10:00', arrivalTime: '14:45', duration: '4h 45m', seatCount: 40, busType: 'Comfort', image: 'assets/burco.jpg' }
];

async function seedCatalog({
  ownerEmail = 'admin@busgo.com',
  ownerPassword,
  getCompanyPassword,
  includeDemoPassenger = false
}) {
  const existingOwner = await User.findOne({ email: ownerEmail.toLowerCase(), role: 'owner' }).lean();
  if (!existingOwner) {
    const ownerHash = await bcrypt.hash(ownerPassword, 10);
    await User.create({
      name: 'Platform owner',
      email: ownerEmail.toLowerCase(),
      passwordHash: ownerHash,
      role: 'owner'
    });
  }

  if (includeDemoPassenger) {
    const existingPassenger = await User.findOne({ email: 'user@busgo.com' }).lean();
    if (!existingPassenger) {
      const passengerHash = await bcrypt.hash('User123', 10);
      await User.create({
        name: 'Passenger',
        email: 'user@busgo.com',
        passwordHash: passengerHash,
        role: 'passenger',
        phone: '63 400 0000'
      });
    }
  }

  const existingCompanies = await Company.countDocuments();
  if (existingCompanies > 0) {
    return false;
  }

  const defaultMatrix = solveTicketMatrix({ total: 10, revenue: 54, luggage: 120 });
  const companyByName = new Map();

  for (let i = 0; i < SEED_COMPANIES.length; i++) {
    const cData = SEED_COMPANIES[i];
    const company = await Company.create({
      ...cData,
      status: 'approved',
      ticketPrices: { Standard: 5, Student: 3, VIP: 8 }
    });
    companyByName.set(company.name, company);

    const companyPassword = await getCompanyPassword(cData, i);
    const companyHash = await bcrypt.hash(companyPassword, 10);
    const adminUser = await User.create({
      name: company.name,
      email: company.email,
      passwordHash: companyHash,
      role: 'admin',
      companyId: company._id,
      phone: company.phone
    });

    await SalesReport.create({
      companyId: company._id,
      total: 10,
      revenue: 54,
      luggage: 120,
      prices: [5, 3, 8],
      allowances: [10, 5, 20],
      breakdown: {
        standard: defaultMatrix.standard,
        student: defaultMatrix.student,
        vip: defaultMatrix.vip
      },
      updatedBy: adminUser._id
    });
  }

  const routeMap = new Map();
  for (const rData of SEED_ROUTES) {
    const route = await Route.findOneAndUpdate(
      { from: rData.from, to: rData.to },
      { $setOnInsert: rData },
      { upsert: true, new: true }
    );
    routeMap.set(`${route.from}->${route.to}`, route);
  }

  const busMap = new Map();
  for (let i = 0; i < SEED_TRIPS.length; i++) {
    const tData = SEED_TRIPS[i];
    const company = companyByName.get(tData.operator);
    const route = routeMap.get(`${tData.from}->${tData.to}`);

    const busKey = `${company._id}-${tData.seatCount}-${tData.busType}`;
    let bus = busMap.get(busKey);
    if (!bus) {
      bus = await Bus.create({
        companyId: company._id,
        name: `${tData.operator.split(' ')[0]} ${tData.busType} ${busMap.size + 1}`,
        plateNumber: `SL-${100 + busMap.size + 1}`,
        busType: tData.busType,
        seatCount: tData.seatCount,
        active: true
      });
      busMap.set(busKey, bus);
    }

    await Trip.create({
      tripCode: tData.tripCode,
      companyId: company._id,
      busId: bus._id,
      routeId: route._id,
      operatorName: company.name,
      from: tData.from,
      to: tData.to,
      departureTime: tData.departureTime,
      arrivalTime: tData.arrivalTime,
      duration: tData.duration,
      seatCount: bus.seatCount,
      busType: bus.busType,
      image: tData.image,
      prices: { ...company.ticketPrices },
      status: 'scheduled'
    });
  }

  return true;
}

async function seedDatabase() {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  if (isProd && process.env.ALLOW_DEMO_SEED !== 'true') {
    return false;
  }

  return seedCatalog({
    ownerEmail: 'admin@busgo.com',
    ownerPassword: 'Admin123',
    getCompanyPassword: () => 'Company123',
    includeDemoPassenger: true
  });
}

function generateSecurePassword() {
  return crypto.randomBytes(18).toString('base64url');
}

module.exports = { seedDatabase, seedCatalog, generateSecurePassword };
