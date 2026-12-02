const express = require('express');
const Company = require('../models/Company');
const Trip = require('../models/Trip');
const Booking = require('../models/Booking');
const SalesReport = require('../models/SalesReport');
const { requireAuth, requireRole } = require('../middleware/auth');
const { solveTicketMatrix } = require('../../BusGo_Clickable_Demo/matrixSolver');

const router = express.Router();

router.use(requireAuth, requireRole('owner'));

function solveSafe(report) {
  if (!report) return null;
  try {
    return solveTicketMatrix({
      total: report.total,
      revenue: report.revenue,
      luggage: report.luggage,
      prices: report.prices || [5, 3, 8],
      allowances: report.allowances || [10, 5, 20]
    });
  } catch {
    return null;
  }
}

router.get('/overview', async (req, res, next) => {
  try {
    const [companies, reports, totalTrips, activeBookings] = await Promise.all([
      Company.find().sort({ createdAt: 1 }).lean(),
      SalesReport.find().lean(),
      Trip.countDocuments(),
      Booking.find({ status: { $ne: 'Cancelled' } }).select('price').lean()
    ]);

    const reportByCompany = new Map(reports.map(r => [r.companyId.toString(), r]));
    const companyList = companies.map(c => {
      const rep = reportByCompany.get(c._id.toString());
      const solved = solveSafe(rep);
      return {
        id: c._id.toString(),
        name: c.name,
        ownerName: c.ownerName,
        email: c.email,
        phone: c.phone,
        status: c.status,
        ticketPrices: c.ticketPrices,
        matrix: solved
          ? {
              standard: solved.standard,
              student: solved.student,
              vip: solved.vip,
              total: solved.total,
              revenue: solved.revenue,
              luggage: solved.luggage
            }
          : null
      };
    });

    const bookedRevenue = activeBookings.reduce((sum, b) => sum + Number(b.price || 0), 0);

    res.json({
      companies: companyList,
      stats: {
        totalCompanies: companies.length,
        approvedCompanies: companies.filter(c => c.status === 'approved').length,
        pendingCompanies: companies.filter(c => c.status === 'pending').length,
        totalTrips,
        activeBookings: activeBookings.length,
        bookedRevenue
      }
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/companies/:id/status', async (req, res, next) => {
  try {
    const status = String(req.body?.status || '').trim();
    if (!['approved', 'rejected', 'suspended'].includes(status)) {
      return res.status(400).json({ error: 'Invalid company status.' });
    }

    const company = await Company.findByIdAndUpdate(
      req.params.id,
      { $set: { status } },
      { new: true }
    ).lean();
    if (!company) {
      return res.status(404).json({ error: 'Company not found.' });
    }

    return res.json({
      company: {
        id: company._id.toString(),
        name: company.name,
        email: company.email,
        status: company.status
      }
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/reports', async (req, res, next) => {
  try {
    const [companies, reports] = await Promise.all([
      Company.find().sort({ createdAt: 1 }).lean(),
      SalesReport.find().lean()
    ]);
    const reportByCompany = new Map(reports.map(r => [r.companyId.toString(), r]));
    res.json({
      reports: companies.map(c => {
        const rep = reportByCompany.get(c._id.toString());
        const solved = solveSafe(rep);
        return {
          companyId: c._id.toString(),
          name: c.name,
          status: c.status,
          matrix: solved
            ? {
                standard: solved.standard,
                student: solved.student,
                vip: solved.vip,
                total: solved.total,
                revenue: solved.revenue,
                luggage: solved.luggage
              }
            : null
        };
      })
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
