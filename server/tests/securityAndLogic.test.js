const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { escapeRegex, escapeCsv } = require('../utils/securityUtils');
const { securityHeaders, createRateLimiter } = require('../middleware/securityMiddleware');

const ROOT_DIR = path.resolve(__dirname, '..', '..');

const makeMockRes = () => {
  const headers = new Map();
  return {
    headers,
    statusCode: 200,
    body: undefined,
    setHeader(key, value) {
      headers.set(String(key).toLowerCase(), value);
    },
    getHeader(key) {
      return headers.get(String(key).toLowerCase());
    },
    removeHeader(key) {
      headers.delete(String(key).toLowerCase());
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
};

describe('QE-011: escapeRegex', () => {
  it('escapes regex metacharacters and compiles cleanly', () => {
    const input = '[test(a+b)*]?$^.\\|';
    const escaped = escapeRegex(input);
    const regex = new RegExp(escaped, 'i');
    assert.equal(regex.test(input), true);
    assert.equal(regex.test('testab'), false);
  });

  it('returns empty string for non-string or blank inputs', () => {
    assert.equal(escapeRegex(undefined), '');
    assert.equal(escapeRegex({ $ne: '' }), '');
    assert.equal(escapeRegex(['a', 'b']), '');
    assert.equal(escapeRegex('   '), '');
  });

  it('caps length to prevent huge regex patterns', () => {
    assert.equal(escapeRegex('a'.repeat(500), 50).length, 50);
  });
});

describe('QE-010: escapeCsv', () => {
  it('neutralizes formula prefixes on strings', () => {
    assert.equal(escapeCsv('=1+1'), "'=1+1");
    assert.equal(escapeCsv('+SUM(A1:A2)'), "'+SUM(A1:A2)");
    assert.equal(escapeCsv('-cmd'), "'-cmd");
    assert.equal(escapeCsv('@IMPORT'), "'@IMPORT");
    assert.equal(escapeCsv('\tcalc'), "'\tcalc");
    assert.equal(escapeCsv('\rcalc'), "\"'\rcalc\"");
  });

  it('quotes values containing commas, quotes, or newlines', () => {
    assert.equal(escapeCsv('A "B", C'), '"A ""B"", C"');
    assert.equal(escapeCsv('line1\nline2'), '"line1\nline2"');
  });

  it('preserves numeric negative values without prefixing apostrophe', () => {
    assert.equal(escapeCsv(-42), '-42');
    assert.equal(escapeCsv(0), '0');
  });

  it('handles null and undefined safely', () => {
    assert.equal(escapeCsv(null), '');
    assert.equal(escapeCsv(undefined), '');
  });
});

describe('QE-012: securityHeaders middleware', () => {
  it('sets protective headers and removes X-Powered-By', () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    try {
      const res = makeMockRes();
      res.setHeader('X-Powered-By', 'Express');
      let nextCalled = false;
      securityHeaders({}, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true);
      assert.equal(res.getHeader('x-content-type-options'), 'nosniff');
      assert.equal(res.getHeader('x-frame-options'), 'DENY');
      assert.equal(res.getHeader('referrer-policy'), 'strict-origin-when-cross-origin');
      assert.equal(res.getHeader('cross-origin-resource-policy'), 'cross-origin');
      assert.equal(res.getHeader('x-powered-by'), undefined);
      assert.equal(res.getHeader('strict-transport-security'), undefined);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });

  it('enables HSTS when NODE_ENV is production', () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const res = makeMockRes();
      securityHeaders({}, res, () => {});
      assert.match(String(res.getHeader('strict-transport-security')), /max-age=31536000/);
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });
});

describe('QE-012: createRateLimiter middleware', () => {
  it('allows requests up to max and blocks subsequent requests with 429 per IP', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2, message: 'Rate limited' });

    const run = (ip) => {
      const res = makeMockRes();
      let passed = false;
      limiter({ ip }, res, () => {
        passed = true;
      });
      return { res, passed };
    };

    assert.equal(run('10.0.0.1').passed, true);
    assert.equal(run('10.0.0.1').passed, true);

    const blocked = run('10.0.0.1');
    assert.equal(blocked.passed, false);
    assert.equal(blocked.res.statusCode, 429);
    assert.equal(blocked.res.body.message, 'Rate limited');
    assert.ok(Number(blocked.res.getHeader('retry-after')) > 0);

    // Different IP is unaffected
    assert.equal(run('10.0.0.2').passed, true);
  });
});

describe('QE-020: client redirect sanitization', () => {
  it('allows relative paths and blocks external or protocol-relative URLs', async () => {
    const { sanitizeRedirect } = await import('../../client/src/utils/urlUtils.js');
    assert.equal(sanitizeRedirect('/shipping'), '/shipping');
    assert.equal(sanitizeRedirect('/profile?tab=orders'), '/profile?tab=orders');
    assert.equal(sanitizeRedirect('https://evil.example'), '/');
    assert.equal(sanitizeRedirect('//evil.example'), '/');
    assert.equal(sanitizeRedirect('/\\evil.example'), '/');
    assert.equal(sanitizeRedirect('javascript:alert(1)'), '/');
    assert.equal(sanitizeRedirect(null, '/home'), '/home');
  });
});

describe('QE-015: shared product categories match sellerModel enum', () => {
  it('client PRODUCT_CATEGORIES exactly matches server sellerModel shopCategory enum', async () => {
    const { PRODUCT_CATEGORIES } = await import('../../client/src/constants/categories.js');
    const sellerModelSrc = fs.readFileSync(path.join(ROOT_DIR, 'server/models/sellerModel.js'), 'utf8');
    const enumMatch = sellerModelSrc.match(/shopCategory:\s*\{[\s\S]*?enum:\s*\[([^\]]+)\]/);
    assert.ok(enumMatch, 'Could not locate shopCategory enum in sellerModel.js');
    const serverCategories = enumMatch[1]
      .split(',')
      .map((s) => s.trim().replace(/^['"]|['"]$/g, ''))
      .filter(Boolean);
    assert.deepEqual(PRODUCT_CATEGORIES, serverCategories);
  });
});

describe('Source invariant regression checks', () => {
  const read = (rel) => fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');

  it('QE-001: registerUser hardcodes buyer role', () => {
    const src = read('server/controllers/authController.js');
    assert.doesNotMatch(src, /role\s*===\s*'admin'/);
    assert.match(src, /role:\s*'buyer'/);
  });

  it('QE-006: uploadRoutes requires protectSeller and sets Multer limits', () => {
    const src = read('server/routes/uploadRoutes.js');
    assert.match(src, /protectSeller/);
    assert.match(src, /fileSize:\s*5\s*\*\s*1024\s*\*\s*1024/);
    assert.match(src, /files:\s*6/);
  });

  it('QE-002: server/index.js blocks direct public access to KYC filenames', () => {
    const src = read('server/index.js');
    assert.match(src, /idCardImage\|merchantLicenseImage\|taxReceiptImage/);
    assert.match(src, /status\(403\)/);
  });

  it('QE-008: authMiddleware enforces typ scoping and guards !req.user', () => {
    const src = read('server/middleware/authMiddleware.js');
    assert.match(src, /decoded\.typ\s*!==\s*'user'/);
    assert.match(src, /decoded\.typ\s*!==\s*'seller'/);
    assert.match(src, /if\s*\(!req\.user\)/);
  });

  it('QE-004 & QE-007: orderController verifies payment & inserts wallet ledger before $inc', () => {
    const src = read('server/controllers/orderController.js');
    assert.match(src, /ALLOW_MOCK_PAYMENTS/);
    assert.match(src, /verifyChapaPayment/);
    const createIdx = src.indexOf('SellerWalletTransaction.create(');
    const incIdx = src.indexOf('$inc: { walletBalance: amount }');
    assert.ok(createIdx > -1 && incIdx > -1 && createIdx < incIdx);
  });

  it('QE-014: critical client bugs remain fixed', () => {
    assert.doesNotMatch(read('client/src/pages/PlaceOrderScreen.jsx'), /cart\.cartItems\s*===\s*0/);
    assert.match(read('client/src/pages/OrderScreen.jsx'), /payOrder\([\s\S]*?\)\.unwrap\(\)/);
    assert.match(read('client/src/pages/seller/SellerOrderDetailsScreen.jsx'), /deliverOrder\(orderId\)\.unwrap\(\)/);
    assert.doesNotMatch(read('client/src/pages/LoginScreen.jsx'), /\/seller-landing/);
    assert.match(read('client/src/pages/PaymentScreen.jsx'), /!shippingAddress\?\.address/);
    assert.match(read('client/src/store/slices/apiSlice.js'), /'SellerOrder'/);
  });

  it('QE-018: seller vacationMode, stockAutoHideWhenZero, and lowStockAlerts are enforced', () => {
    const productSrc = read('server/controllers/productController.js');
    assert.match(productSrc, /performanceSettings\.vacationMode/);
    assert.match(productSrc, /performanceSettings\.stockAutoHideWhenZero/);
    assert.match(read('server/controllers/orderController.js'), /performanceSettings\.vacationMode/);
    assert.match(read('server/controllers/sellerController.js'), /performanceSettings\.lowStockAlerts/);
  });
});
