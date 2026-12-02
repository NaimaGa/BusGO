const express = require('express');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const Company = require('../models/Company');
const SalesReport = require('../models/SalesReport');
const { setAuthCookie, clearAuthCookie, resolveSession, isProductionEnv } = require('../middleware/auth');

const router = express.Router();

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    companyId: user.companyId ? user.companyId.toString() : null,
    phone: user.phone || ''
  };
}

function publicCompany(company) {
  if (!company) return null;
  return {
    id: company._id.toString(),
    name: company.name,
    ownerName: company.ownerName,
    email: company.email,
    phone: company.phone || '',
    status: company.status,
    ticketPrices: company.ticketPrices
  };
}

router.get('/me', async (req, res, next) => {
  try {
    const session = await resolveSession(req);
    if (!session) {
      return res.json({ user: null, company: null });
    }
    return res.json({
      user: publicUser(session.user),
      company: publicCompany(session.company)
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const phone = String(req.body?.phone || '').trim();

    if (name.length < 2 || !email || password.length < 6) {
      return res.status(400).json({ error: 'Name (min 2 chars), valid email, and password (min 6 chars) are required.' });
    }

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return res.status(409).json({ error: 'Account already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'passenger',
      phone
    });

    setAuthCookie(res, user, req);
    return res.status(201).json({ user: publicUser(user), company: null });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Account already exists.' });
    }
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const portal = req.body?.portal ? String(req.body.portal) : null;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    if (portal === 'passenger' && user.role !== 'passenger') {
      return res.status(403).json({ error: 'Please use the staff or company login.' });
    }
    if (portal === 'admin' && user.role !== 'admin') {
      return res.status(403).json({ error: 'Invalid company credentials.' });
    }
    if (portal === 'owner' && user.role !== 'owner') {
      return res.status(403).json({ error: 'Invalid Super Admin credentials.' });
    }

    if (isProductionEnv() && process.env.ALLOW_DEMO_CREDENTIALS !== 'true') {
      const isDefaultStaffCreds =
        (user.role === 'owner' && password === 'Admin123') ||
        (user.role === 'admin' && password === 'Company123');
      if (isDefaultStaffCreds) {
        return res.status(403).json({
          error: 'Default demo admin credentials are disabled in production.'
        });
      }
    }

    let company = null;
    if (user.role === 'admin') {
      company = user.companyId ? await Company.findById(user.companyId) : null;
      if (!company) {
        return res.status(403).json({ error: 'Company account not found.' });
      }
      if (company.status !== 'approved') {
        return res.status(403).json({ error: `Company is ${company.status}. Super Admin approval is required.` });
      }
    }

    setAuthCookie(res, user, req);
    return res.json({
      user: publicUser(user),
      company: publicCompany(company)
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res, req);
  res.json({ ok: true });
});

router.post('/register-company', async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const ownerName = String(req.body?.owner || req.body?.ownerName || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const phone = String(req.body?.phone || '').trim();
    const password = String(req.body?.password || '');

    if (!name || !ownerName || !email || !phone || password.length < 6) {
      return res.status(400).json({ error: 'All company fields and a password of at least 6 characters are required.' });
    }

    const [existingUser, existingCompany] = await Promise.all([
      User.findOne({ email }).lean(),
      Company.findOne({ $or: [{ email }, { name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }] }).lean()
    ]);

    if (existingUser || existingCompany) {
      return res.status(409).json({ error: 'Use a unique company name and email.' });
    }

    const company = await Company.create({
      name,
      ownerName,
      email,
      phone,
      status: 'pending',
      ticketPrices: { Standard: 5, Student: 3, VIP: 8 }
    });

    try {
      const passwordHash = await bcrypt.hash(password, 10);
      const adminUser = await User.create({
        name,
        email,
        passwordHash,
        role: 'admin',
        companyId: company._id,
        phone
      });

      await SalesReport.create({
        companyId: company._id,
        total: 0,
        revenue: 0,
        luggage: 0,
        prices: [5, 3, 8],
        allowances: [10, 5, 20],
        breakdown: { standard: 0, student: 0, vip: 0 },
        updatedBy: adminUser._id
      });
    } catch (innerErr) {
      await Company.deleteOne({ _id: company._id });
      throw innerErr;
    }

    return res.status(201).json({
      message: 'Application submitted for approval.',
      company: publicCompany(company)
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Use a unique company name and email.' });
    }
    return next(err);
  }
});

module.exports = router;
