const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Company = require('../models/Company');

const COOKIE_NAME = 'busgo_token';

function isProductionEnv() {
  return process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret && isProductionEnv()) {
    throw new Error('JWT_SECRET environment variable must be set in production.');
  }
  return secret || 'busgo-dev-secret-change-in-production';
}

function cookieOptions(req) {
  const isHttps =
    isProductionEnv() ||
    Boolean(req?.secure) ||
    req?.headers?.['x-forwarded-proto'] === 'https';

  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/'
  };
}

function setAuthCookie(res, user, req) {
  const payload = {
    sub: user._id.toString(),
    role: user.role,
    companyId: user.companyId ? user.companyId.toString() : null
  };
  const token = jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });
  res.cookie(COOKIE_NAME, token, cookieOptions(req));
}

function clearAuthCookie(res, req) {
  const opts = cookieOptions(req);
  delete opts.maxAge;
  res.clearCookie(COOKIE_NAME, opts);
}

async function resolveSession(req) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret());
    const user = await User.findById(decoded.sub).select('-passwordHash').lean();
    if (!user) return null;
    let company = null;
    if (user.companyId) {
      company = await Company.findById(user.companyId).lean();
    }
    return { user, company };
  } catch {
    return null;
  }
}

async function requireAuth(req, res, next) {
  const session = await resolveSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  req.user = session.user;
  req.company = session.company;
  return next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You are not authorized to perform this action.' });
    }
    return next();
  };
}

function requireApprovedCompany(req, res, next) {
  if (!req.user?.companyId || !req.company) {
    return res.status(403).json({ error: 'No company account is linked to this user.' });
  }
  if (req.company.status !== 'approved') {
    return res.status(403).json({ error: `Company account is ${req.company.status}. Super Admin approval is required.` });
  }
  return next();
}

module.exports = {
  COOKIE_NAME,
  isProductionEnv,
  getJwtSecret,
  cookieOptions,
  setAuthCookie,
  clearAuthCookie,
  resolveSession,
  requireAuth,
  requireRole,
  requireApprovedCompany
};
