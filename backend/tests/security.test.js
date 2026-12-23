import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { config } from '../src/config/env.js';
import { authenticate } from '../src/middleware/auth.middleware.js';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { createRateLimiter, securityHeaders } from '../src/middleware/security.middleware.js';
import { signAccessToken, verifyAccessToken } from '../src/utils/jwt.js';

function createMockRes() {
  const headers = {};
  return {
    statusCode: 200,
    body: null,
    headers,
    setHeader(k, v) {
      headers[k] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('securityHeaders sets nosniff, DENY, Referrer-Policy, Permissions-Policy, CORP, and no-store', () => {
  const res = createMockRes();
  let nextCalled = false;
  securityHeaders({}, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(res.headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(res.headers['X-Frame-Options'], 'DENY');
  assert.equal(res.headers['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.equal(res.headers['Permissions-Policy'], 'camera=(), microphone=(), geolocation=()');
  assert.equal(res.headers['Cross-Origin-Resource-Policy'], 'same-origin');
  assert.equal(res.headers['Cache-Control'], 'no-store');
});

test('createRateLimiter allows requests up to max and blocks excess with 429 + Retry-After', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 3, message: 'Rate limited' });
  const req = { ip: '127.0.0.10' };

  for (let i = 0; i < 3; i += 1) {
    const res = createMockRes();
    let passed = false;
    limiter(req, res, () => {
      passed = true;
    });
    assert.equal(passed, true);
  }

  const blockedRes = createMockRes();
  let blockedNext = false;
  limiter(req, blockedRes, () => {
    blockedNext = true;
  });

  assert.equal(blockedNext, false);
  assert.equal(blockedRes.statusCode, 429);
  assert.equal(blockedRes.body.success, false);
  assert.equal(blockedRes.body.message, 'Rate limited');
  assert.ok(Number(blockedRes.headers['Retry-After']) >= 1);
});

test('errorHandler omits stack traces when NODE_ENV is production', () => {
  const prev = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    const res = createMockRes();
    const err = new Error('Simulated failure');
    err.statusCode = 500;
    errorHandler(err, {}, res, () => {});
    assert.equal(res.statusCode, 500);
    assert.equal(res.body.success, false);
    assert.equal('stack' in res.body, false);
  } finally {
    process.env.NODE_ENV = prev;
  }
});

test('JWT signing/verification pins HS256 and rejects expired, malformed, or wrong-alg tokens', () => {
  const validTok = signAccessToken({ sub: 1, role: 'ADMIN', email: 'a@example.local' });
  const decoded = verifyAccessToken(validTok);
  assert.equal(decoded.sub, 1);

  const expiredTok = jwt.sign({ sub: 1 }, config.jwt.secret, { algorithm: 'HS256', expiresIn: -10 });
  assert.throws(() => verifyAccessToken(expiredTok));

  const wrongAlgTok = jwt.sign({ sub: 1 }, config.jwt.secret, { algorithm: 'HS512' });
  assert.throws(() => verifyAccessToken(wrongAlgTok));
});

test('authenticate middleware rejects missing, malformed, and invalid Bearer tokens with 401', () => {
  const cases = [
    {},
    { authorization: 'Basic abc' },
    { authorization: 'Bearer ' },
    { authorization: 'Bearer invalid.jwt.token' },
  ];

  for (const headers of cases) {
    let capturedErr = null;
    authenticate({ headers }, {}, (err) => {
      capturedErr = err || null;
    });
    assert.ok(capturedErr);
    assert.equal(capturedErr.statusCode, 401);
  }
});
