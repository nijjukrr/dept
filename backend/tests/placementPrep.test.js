const assert = require('assert');
const {
  PLACEMENT_COMPANIES,
  ROADMAP_DEFINITIONS,
  CHALLENGE_DEFINITIONS,
  PROBLEM_BY_ID,
} = require('../data/placementPrepCatalog');

console.log('🧪 Running Placement Prep & Hardening Test Suite...\n');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}\n    `, err.message);
    process.exitCode = 1;
  }
}

async function asyncTest(name, fn) {
  try {
    await fn();
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${name}\n    `, err.message);
    process.exitCode = 1;
  }
}

(async () => {
  test('1. Catalog exposes 12 companies with multi-platform links on every problem', () => {
    assert.strictEqual(PLACEMENT_COMPANIES.length, 12);
    for (const c of PLACEMENT_COMPANIES) {
      for (const p of c.problems) {
        assert.ok(p.platformLinks?.leetcode?.startsWith('https://leetcode.com/problems/'));
        assert.ok(p.platformLinks?.geeksforgeeks?.includes('geeksforgeeks.org'));
        assert.ok(p.platformLinks?.codeforces?.includes('codeforces.com'));
        assert.ok(p.platformLinks?.hackerrank?.includes('hackerrank.com'));
      }
    }
  });

  test('2. CG Coins completely removed from Roadmap & Challenge definitions', () => {
    for (const rm of ROADMAP_DEFINITIONS) {
      assert.strictEqual('coinsReward' in rm, false);
      for (const lvl of rm.levels) {
        assert.strictEqual('coins' in lvl, false);
        assert.ok(Array.isArray(lvl.slugs) && lvl.slugs.length > 0);
      }
    }
    assert.ok(CHALLENGE_DEFINITIONS.length >= 4);
  });

  test('3. JWT secret loader fails fast in production when missing', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_SECRET;
      delete require.cache[require.resolve('../config/jwt')];
      assert.throws(() => require('../config/jwt'), /FATAL: JWT_SECRET/);
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevSecret !== undefined) process.env.JWT_SECRET = prevSecret;
      else delete process.env.JWT_SECRET;
      delete require.cache[require.resolve('../config/jwt')];
    }
  });

  test('4. Shared canonical PROBLEM_BY_ID maps cross-company slugs cleanly', () => {
    assert.ok(PROBLEM_BY_ID.has('amazon:two-sum'));
    assert.ok(PROBLEM_BY_ID.has('accenture:two-sum'));
  });

  await asyncTest('5. Staff routes deny student role with 403', async () => {
    const prepRouter = require('../routes/placementPrep');
    let resCode = null;
    await new Promise((resolve) => {
      const req = {
        method: 'GET',
        url: '/staff/overview',
        headers: {},
        query: {},
        params: {},
        user: { id: 'stu-1', role: 'student', is_admin: false },
      };
      const res = {
        statusCode: 200,
        status(c) { resCode = c; this.statusCode = c; return this; },
        json() { if (resCode === null) resCode = this.statusCode; resolve(); return this; },
      };
      prepRouter.handle(req, res, () => resolve());
    });
    assert.strictEqual(resCode, 403);
  });

  console.log(`\nResults: ${passed}/5 placement prep & security test cases passed!`);
})();
