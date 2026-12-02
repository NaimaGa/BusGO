const express = require('express');
const Bus = require('../models/Bus');
const Route = require('../models/Route');
const Trip = require('../models/Trip');
const Booking = require('../models/Booking');
const Company = require('../models/Company');
const SalesReport = require('../models/SalesReport');
const { requireAuth, requireRole, requireApprovedCompany } = require('../middleware/auth');
const { solveTicketMatrix } = require('../../BusGo_Clickable_Demo/matrixSolver');

const router = express.Router();

router.use(requireAuth, requireRole('admin'), requireApprovedCompany);

function routeImageFor(from, to) {
  const pair = `${from} ${to}`.toLowerCase();
  if (pair.includes('berbera')) return 'assets/berbera.jpg';
  if (pair.includes('borama')) return 'assets/borama.jpg';
  if (pair.includes('burco')) return 'assets/burco.jpg';
  return 'assets/bus.png';
}

function serializeBus(bus) {
  return {
    id: bus._id.toString(),
    name: bus.name,
    plateNumber: bus.plateNumber,
    busType: bus.busType,
    seatCount: bus.seatCount,
    active: bus.active
  };
}

function serializeTrip(t) {
  return {
    id: t._id.toString(),
    tripCode: t.tripCode,
    busId: t.busId.toString(),
    operator: t.operatorName,
    from: t.from,
    to: t.to,
    time: t.departureTime,
    arrival: t.arrivalTime,
    duration: t.duration,
    seats: t.seatCount,
    type: t.busType,
    image: t.image,
    prices: t.prices,
    status: t.status
  };
}

function serializeBooking(b) {
  return {
    id: b._id.toString(),
    ref: b.ref,
    tripId: b.tripId.toString(),
    operator: b.operatorName,
    from: b.from,
    to: b.to,
    time: b.departureTime,
    date: b.travelDate,
    seat: b.seat,
    type: b.ticketType,
    price: b.price,
    passenger: b.passengerName,
    phone: b.passengerPhone,
    status: b.status,
    checkedIn: b.checkedIn
  };
}

async function getSolvedReport(companyId) {
  let doc = await SalesReport.findOne({ companyId }).lean();
  if (!doc) {
    doc = await SalesReport.create({
      companyId,
      total: 10,
      revenue: 54,
      luggage: 120,
      prices: [5, 3, 8],
      allowances: [10, 5, 20],
      breakdown: { standard: 2, student: 4, vip: 4 }
    });
  }
  const matrix = solveTicketMatrix({
    total: doc.total,
    revenue: doc.revenue,
    luggage: doc.luggage,
    prices: doc.prices,
    allowances: doc.allowances
  });
  return {
    report: {
      total: doc.total,
      revenue: doc.revenue,
      luggage: doc.luggage,
      prices: doc.prices,
      allowances: doc.allowances
    },
    matrix
  };
}

router.get('/overview', async (req, res, next) => {
  try {
    const companyId = req.user.companyId;
    const [buses, trips, bookings, reportPayload] = await Promise.all([
      Bus.find({ companyId }).sort({ createdAt: -1 }).lean(),
      Trip.find({ companyId }).sort({ departureTime: 1 }).lean(),
      Booking.find({ companyId }).sort({ createdAt: -1 }).lean(),
      getSolvedReport(companyId)
    ]);

    res.json({
      company: {
        id: req.company._id.toString(),
        name: req.company.name,
        status: req.company.status,
        ticketPrices: req.company.ticketPrices
      },
      buses: buses.map(serializeBus),
      trips: trips.map(serializeTrip),
      bookings: bookings.map(serializeBooking),
      report: reportPayload.report,
      matrix: reportPayload.matrix
    });
  } catch (err) {
    next(err);
  }
});

router.get('/buses', async (req, res, next) => {
  try {
    const buses = await Bus.find({ companyId: req.user.companyId }).sort({ createdAt: -1 }).lean();
    res.json({ buses: buses.map(serializeBus) });
  } catch (err) {
    next(err);
  }
});

router.post('/buses', async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const plateNumber = String(req.body?.plateNumber || '').trim().toUpperCase();
    const busType = String(req.body?.busType || 'Standard').trim();
    const seatCount = Number(req.body?.seatCount);

    if (!name || !plateNumber || !['Standard', 'Comfort', 'VIP'].includes(busType) || !Number.isInteger(seatCount) || seatCount < 4 || seatCount > 60) {
      return res.status(400).json({ error: 'Valid bus name, plate number, type, and 4–60 seats are required.' });
    }

    const bus = await Bus.create({
      companyId: req.user.companyId,
      name,
      plateNumber,
      busType,
      seatCount,
      active: true
    });

    return res.status(201).json({ bus: serializeBus(bus) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'A bus with that plate number already exists in your fleet.' });
    }
    return next(err);
  }
});

router.patch('/buses/:id', async (req, res, next) => {
  try {
    const bus = await Bus.findOne({ _id: req.params.id, companyId: req.user.companyId });
    if (!bus) {
      return res.status(404).json({ error: 'Bus not found for your company.' });
    }

    if (req.body?.name !== undefined) bus.name = String(req.body.name).trim();
    if (req.body?.busType !== undefined && ['Standard', 'Comfort', 'VIP'].includes(req.body.busType)) {
      bus.busType = req.body.busType;
    }
    if (req.body?.seatCount !== undefined) {
      const seatCount = Number(req.body.seatCount);
      if (!Number.isInteger(seatCount) || seatCount < 4 || seatCount > 60) {
        return res.status(400).json({ error: 'Seat count must be an integer from 4 to 60.' });
      }
      bus.seatCount = seatCount;
    }
    if (req.body?.active !== undefined) bus.active = Boolean(req.body.active);

    await bus.save();
    return res.json({ bus: serializeBus(bus) });
  } catch (err) {
    return next(err);
  }
});

router.get('/trips', async (req, res, next) => {
  try {
    const trips = await Trip.find({ companyId: req.user.companyId }).sort({ departureTime: 1 }).lean();
    res.json({ trips: trips.map(serializeTrip) });
  } catch (err) {
    next(err);
  }
});

router.post('/trips', async (req, res, next) => {
  try {
    const from = String(req.body?.from || '').trim();
    const to = String(req.body?.to || '').trim();
    const departureTime = String(req.body?.time || req.body?.departureTime || '').trim();
    const arrivalTime = String(req.body?.arrival || req.body?.arrivalTime || '').trim();
    const busId = req.body?.busId ? String(req.body.busId).trim() : null;
    const requestedSeats = Number(req.body?.seats || 40);

    if (!from || !to || from === to || !departureTime || !arrivalTime) {
      return res.status(400).json({ error: 'Choose two different cities, departure time, and arrival time.' });
    }

    let bus = null;
    if (busId) {
      bus = await Bus.findOne({ _id: busId, companyId: req.user.companyId, active: true });
      if (!bus) {
        return res.status(404).json({ error: 'Selected bus does not belong to your company.' });
      }
    } else {
      if (!Number.isInteger(requestedSeats) || requestedSeats < 4 || requestedSeats > 60) {
        return res.status(400).json({ error: 'Choose 4–60 seats.' });
      }
      bus = await Bus.findOne({ companyId: req.user.companyId, seatCount: requestedSeats, active: true });
      if (!bus) {
        bus = await Bus.create({
          companyId: req.user.companyId,
          name: `${req.company.name.split(' ')[0]} Bus ${requestedSeats}`,
          plateNumber: `SL-${String(Date.now()).slice(-5)}`,
          busType: 'Standard',
          seatCount: requestedSeats,
          active: true
        });
      }
    }

    let route = await Route.findOne({ from, to });
    if (!route) {
      route = await Route.create({
        from,
        to,
        estimatedDuration: 'Scheduled',
        image: routeImageFor(from, to)
      });
    }

    const p = req.body?.prices || req.company.ticketPrices || { Standard: 5, Student: 3, VIP: 8 };
    const prices = {
      Standard: Number(p.Standard ?? req.company.ticketPrices.Standard ?? 5),
      Student: Number(p.Student ?? req.company.ticketPrices.Student ?? 3),
      VIP: Number(p.VIP ?? req.company.ticketPrices.VIP ?? 8)
    };
    if ([prices.Standard, prices.Student, prices.VIP].some(v => !Number.isFinite(v) || v <= 0)) {
      return res.status(400).json({ error: 'All ticket prices must be positive numbers.' });
    }

    const trip = await Trip.create({
      tripCode: `BG-${String(Date.now()).slice(-6)}`,
      companyId: req.user.companyId,
      busId: bus._id,
      routeId: route._id,
      operatorName: req.company.name,
      from,
      to,
      departureTime,
      arrivalTime,
      duration: route.estimatedDuration || 'Scheduled',
      seatCount: bus.seatCount,
      busType: bus.busType,
      image: route.image || routeImageFor(from, to),
      prices,
      status: 'scheduled'
    });

    return res.status(201).json({ trip: serializeTrip(trip) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/trips/:id/prices', async (req, res, next) => {
  try {
    const Standard = Number(req.body?.Standard);
    const Student = Number(req.body?.Student);
    const VIP = Number(req.body?.VIP);
    if ([Standard, Student, VIP].some(v => !Number.isFinite(v) || v <= 0)) {
      return res.status(400).json({ error: 'All ticket prices must be positive numbers.' });
    }

    const trip = await Trip.findOneAndUpdate(
      { _id: req.params.id, companyId: req.user.companyId },
      { $set: { prices: { Standard, Student, VIP } } },
      { new: true }
    );
    if (!trip) {
      return res.status(404).json({ error: 'Trip not found for your company.' });
    }
    return res.json({ trip: serializeTrip(trip) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/company/prices', async (req, res, next) => {
  try {
    const Standard = Number(req.body?.Standard);
    const Student = Number(req.body?.Student);
    const VIP = Number(req.body?.VIP);
    if ([Standard, Student, VIP].some(v => !Number.isFinite(v) || v <= 0)) {
      return res.status(400).json({ error: 'All ticket prices must be positive numbers.' });
    }

    const company = await Company.findByIdAndUpdate(
      req.user.companyId,
      { $set: { ticketPrices: { Standard, Student, VIP } } },
      { new: true }
    );
    return res.json({ ticketPrices: company.ticketPrices });
  } catch (err) {
    return next(err);
  }
});

router.get('/bookings', async (req, res, next) => {
  try {
    const bookings = await Booking.find({ companyId: req.user.companyId }).sort({ createdAt: -1 }).lean();
    res.json({ bookings: bookings.map(serializeBooking) });
  } catch (err) {
    next(err);
  }
});

router.post('/bookings/checkin', async (req, res, next) => {
  try {
    const ref = String(req.body?.ref || '').trim().toUpperCase();
    if (!ref) {
      return res.status(400).json({ error: 'Booking reference is required.' });
    }

    const booking = await Booking.findOne({
      ref,
      companyId: req.user.companyId,
      status: { $ne: 'Cancelled' }
    });
    if (!booking) {
      return res.status(404).json({ error: 'No active booking matches that reference for your company.' });
    }
    if (booking.checkedIn) {
      return res.status(409).json({ error: 'This passenger is already checked in.' });
    }

    booking.checkedIn = true;
    await booking.save();
    return res.json({ booking: serializeBooking(booking) });
  } catch (err) {
    return next(err);
  }
});

router.patch('/bookings/:ref/cancel', async (req, res, next) => {
  try {
    const ref = String(req.params.ref || '').trim().toUpperCase();
    const booking = await Booking.findOne({ ref, companyId: req.user.companyId });
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found for your company.' });
    }
    if (booking.status === 'Cancelled') {
      return res.status(400).json({ error: 'Booking is already cancelled.' });
    }
    booking.status = 'Cancelled';
    await booking.save();
    return res.json({ booking: serializeBooking(booking) });
  } catch (err) {
    return next(err);
  }
});

router.get('/report', async (req, res, next) => {
  try {
    const payload = await getSolvedReport(req.user.companyId);
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

router.put('/report', async (req, res, next) => {
  try {
    const total = Number(req.body?.total);
    const revenue = Number(req.body?.revenue);
    const luggage = Number(req.body?.luggage);
    const prices = Array.isArray(req.body?.prices) ? req.body.prices.map(Number) : [5, 3, 8];
    const allowances = Array.isArray(req.body?.allowances) ? req.body.allowances.map(Number) : [10, 5, 20];

    let matrix;
    try {
      matrix = solveTicketMatrix({ total, revenue, luggage, prices, allowances });
    } catch (solverErr) {
      return res.status(400).json({ error: solverErr.message });
    }

    const doc = await SalesReport.findOneAndUpdate(
      { companyId: req.user.companyId },
      {
        $set: {
          total,
          revenue,
          luggage,
          prices,
          allowances,
          breakdown: {
            standard: matrix.standard,
            student: matrix.student,
            vip: matrix.vip
          },
          updatedBy: req.user._id
        }
      },
      { upsert: true, new: true }
    );

    return res.json({
      report: {
        total: doc.total,
        revenue: doc.revenue,
        luggage: doc.luggage,
        prices: doc.prices,
        allowances: doc.allowances
      },
      matrix
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
