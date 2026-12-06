import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const bundle = await build({
  stdin: { contents: ['../api/document', '../api/supplyRequest', '../api/queryIntegrity', './workSiteSummary', './supplyRequestDraft', './expiration'].map(name => `export * from '${name}';`).join('\n'), resolveDir: fileURLToPath(new URL('../src/shared/domain/', import.meta.url)) },
  bundle: true, platform: 'node', format: 'esm', write: false,
  define: { 'import.meta.env.VITE_API_URL': '"https://api.test"' },
});
const api = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const invalid = error => error.kind === 'invalid-response';
const pending = { missingOnboardingCount: 0, missingRecurringCompanyCount: 0, requiredWorkerCount: null, workersUpToDate: 0 };
const request = (id, status, fields = {}) => ({ id, status, pending: null, ...fields });
const options = { supplyRequestId: null, companyId: 10, supplierType: 2, companyOnboarding: [{ documentTypeId: 7 }], companyRecurring: [], workerOnboarding: [], workerRecurring: [] };
const payload = {
  companyId: 10,
  workSiteId: 1,
  supplierType: 2,
  requiredWorkerCount: 2,
  startDate: '2027-01-01',
  endDate: '2027-12-31',
  requiredDocumentTypeIds: [7],
};

test('dashboard: unique document IDs, numeric decision status independent of automated analysis', () => {
  assert.deepEqual(api.summarizeDocuments([{ id: 1, status: 1, analysis: { status: 2, verdict: 1 } }, { id: 1, status: 1 }, { id: 2, status: 3 }, { id: 3, status: 2 }]), { pending: 1, rejected: 1 });
});
test('dashboard: unknown decision status is not treated as pending', () => {
  assert.throws(() => api.summarizeDocuments([{ id: 1, status: 9 }]), invalid);
});
test('dashboard: in progress means 2, completed/cancelled do not contribute pending counts', () => {
  const data = [request(1, 1, { pending: { ...pending, missingOnboardingCount: 1 } }), request(2, 2), request(2, 2), request(3, 3, { pending: { ...pending, missingOnboardingCount: 5 } }), request(4, 4, { pending: { ...pending, missingOnboardingCount: 5 } })];
  const result = api.summarizeRequests(data);
  assert.equal(result.inProgressRequestsCount, 1);
  assert.deepEqual(result.pendingRequests.map(item => item.id), [1]);
});
test('dashboard: missing or inconsistent pending fields do not produce artificial zeros', () => {
  for (const fields of [{ pending: undefined }, { pending: { ...pending, missingOnboardingCount: -1 } }, { pending: { ...pending, workersUpToDate: null } }]) assert.throws(() => api.summarizeRequests([request(1, 1, fields)]), invalid);
  assert.throws(() => api.summarizeRequests([request(1, 9)]), invalid);
});
test('dashboard: required workers are part of pending calculation', () => {
  assert.equal(api.requestHasPending(request(1, 2, { pending: { ...pending, requiredWorkerCount: 3, workersUpToDate: 2 } })), true);
  assert.equal(api.requestHasPending(request(1, 2, { pending: { ...pending, requiredWorkerCount: 3, workersUpToDate: 3 } })), false);
});
test('dashboard: history does not receive an implicit current-month filter', () => {
  assert.equal(api.summarizeRequests([request(1, 2, { createdAt: '2020-01-01' }), request(2, 2, { createdAt: '2026-11-24' })]).inProgressRequestsCount, 2);
});
test('compliance: registration or completed request alone does not prove historical compliance', () => {
  assert.equal(api.supplierCompliance([request(1, 3)]), 'undetermined');
  assert.equal(api.supplierCompliance([request(1, 1)]), 'undetermined');
  assert.equal(api.supplierCompliance([request(1, 2, { pending: { ...pending, missingRecurringCompanyCount: 1 } })]), 'pending');
});
test('expiration: divergent values require review instead of choosing either date', () => {
  assert.equal(api.assessExpiration({ expirationDate: '2026-01-01', expirationDateForReview: '2027-01-01', expirationDateReviewedAt: '2026-11-24' }).state, 'divergent');
});
test('expiration: a past candidate is not declared expired without source precedence', () => {
  assert.equal(api.assessExpiration({ expirationDate: '2020-01-01', expirationDateForReview: null }).state, 'unverified');
});
test('expiration: matching candidates and a review timestamp still do not invent precedence', () => {
  assert.equal(api.assessExpiration({ expirationDate: '2027-01-01', expirationDateForReview: '2027-01-01', expirationDateReviewedAt: '2026-11-24' }).state, 'unverified');
});
test('expiration: absent validity remains indeterminate', () => {
  assert.equal(api.assessExpiration({ expirationDate: null, expirationDateForReview: null }).state, 'missing');
});
test('expiration: malformed and impossible dates require review', () => {
  for (const date of ['2026-02-29', '2026-13-01', '01/01/2026', '2026-1-01']) assert.equal(api.assessExpiration({ expirationDate: date }).state, 'invalid');
  assert.equal(api.validDateOnly('2028-02-29'), true);
});
test('new request: validates relationships and deduplicates required document IDs', () => {
  const result = api.validateSupplyRequestDraft({ ...payload, requiredDocumentTypeIds: [7, 7] }, options);
  assert.deepEqual(result.requiredDocumentTypeIds, [7]);
  assert.equal(result.workSiteId, 1);
});
test('new request: form can use B independently of the original A payload', () => {
  assert.equal(api.validateSupplyRequestDraft({ ...payload, workSiteId: 2 }, options).workSiteId, 2);
  assert.equal(payload.workSiteId, 1);
});
test('new request: rejects stale company or supplier-type options, including flags=3 on request', () => {
  for (const fields of [{ companyId: 11 }, { supplierType: 1 }, { supplierType: 3 }]) assert.throws(() => api.validateSupplyRequestDraft({ ...payload, ...fields }, options), invalid);
});
test('new request: rejects invalid worksite, worker count and unavailable document requirements', () => {
  for (const fields of [{ workSiteId: 0 }, { workSiteId: NaN }, { requiredWorkerCount: -1 }, { requiredWorkerCount: 1.2 }, { requiredDocumentTypeIds: [8] }]) assert.throws(() => api.validateSupplyRequestDraft({ ...payload, ...fields }, options), invalid);
});

function documentApi(t, document) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    const url = new URL(input); assert.equal(url.origin, 'https://api.test');
    calls.push({ url, options });
    if (url.pathname === '/api/supplyrequest') return Response.json({ items: [], currentPage: 1, totalPages: 0, pageSize: 5, totalCount: 0 });
    if (url.pathname === '/api/Document') return Response.json({ items: document ? [document] : [], currentPage: 1, totalPages: document ? 1 : 0, pageSize: 5, totalCount: document ? 1 : 0 });
    assert.ok(/\/api\/Document\/100\/(approve|reject)$/.test(url.pathname));
    return new Response(null, { status: 204 });
  });
  return calls;
}
test('document decision: validates worksite scope and approves the original unique ID', async t => {
  const calls = documentApi(t, { id: 100, workSiteId: 1, companyId: 10, supplyRequestId: null, status: 1 });
  await api.decideDocumentInScope({ workSiteId: 1, companyId: 10 }, 100, 'approve');
  assert.equal(calls.at(-1).url.pathname, '/api/Document/100/approve');
  assert.equal(calls.at(-1).options.method, 'POST');
});
test('document decision: rejection keeps the ID and records a trimmed reason', async t => {
  const calls = documentApi(t, { id: 100, workSiteId: 1, companyId: 10, supplyRequestId: null, status: 1 });
  await api.decideDocumentInScope({ workSiteId: 1 }, 100, 'reject', '  Motivo  ');
  assert.deepEqual(JSON.parse(calls.at(-1).options.body), { reason: 'Motivo' });
});
for (const [label, document, companyId] of [
  ['missing', null], ['other worksite', { id: 100, workSiteId: 2, companyId: 10, supplyRequestId: null, status: 1 }],
  ['other company intersection', { id: 100, workSiteId: 1, companyId: 11, supplyRequestId: null, status: 1 }, 10],
  ['already approved', { id: 100, workSiteId: 1, companyId: 10, supplyRequestId: null, status: 2 }],
  ['already rejected', { id: 100, workSiteId: 1, companyId: 10, supplyRequestId: null, status: 3 }],
]) test(`document decision: ${label} prevents every write`, async t => {
  const calls = documentApi(t, document);
  await assert.rejects(api.decideDocumentInScope({ workSiteId: 1, companyId }, 100, 'approve'), invalid);
  assert.ok(calls.every(call => call.options.method === 'GET'));
});
test('document decision: empty rejection reason prevents writes', async t => {
  const calls = documentApi(t, { id: 100, workSiteId: 1, companyId: 10, supplyRequestId: null, status: 1 });
  await assert.rejects(api.decideDocumentInScope({ workSiteId: 1 }, 100, 'reject', ' '), invalid);
  assert.ok(calls.every(call => call.options.method === 'GET'));
});
function requestApi(t, fields = {}) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const url = new URL(input); assert.equal(url.origin, 'https://api.test'); calls.push({ url, init });
    if (url.pathname === '/api/supplyrequest/1') return Response.json({ id: 1, workSiteId: 1, companyId: 10, status: 1, ...fields });
    if (url.pathname === '/api/supplyrequest/1/document-options') return Response.json({ ...options, supplyRequestId: 1 });
    assert.equal(url.pathname, '/api/supplyrequest/1/documents'); assert.equal(init.method, 'PUT');
    return new Response(null, { status: 204 });
  });
  return calls;
}
test('request requirements: refreshes link/options before PUT, deduplicates IDs', async t => {
  const calls = requestApi(t);
  await api.updateWorkSiteRequestDocuments(1, 10, 1, [7, 7]);
  assert.deepEqual(JSON.parse(calls.at(-1).init.body), { documentTypeIds: [7] });
});
for (const fields of [{ status: 3 }, { status: 4 }, { workSiteId: 2 }, { companyId: 11 }]) test(`request requirements: stale target ${JSON.stringify(fields)} cannot be written`, async t => {
  const calls = requestApi(t, fields);
  await assert.rejects(api.updateWorkSiteRequestDocuments(1, 10, 1, [7]), invalid);
  assert.ok(calls.every(call => call.init.method === 'GET'));
});
test('request requirements: document not in refreshed options cannot be written', async t => {
  const calls = requestApi(t);
  await assert.rejects(api.updateWorkSiteRequestDocuments(1, 10, 1, [99]), invalid);
  assert.ok(calls.every(call => call.init.method === 'GET'));
});
test('rapid A-B-C: late success and late failure cannot replace C', async () => {
  const pending = new Map();
  const runner = api.createLatestWorkSiteQuery(id => new Promise((resolve, reject) => pending.set(id, { resolve, reject })));
  const a = runner.run(1), b = runner.run(2), c = runner.run(3);
  pending.get(3).resolve('C'); assert.deepEqual(await c, { workSiteId: 3, data: 'C' });
  pending.get(1).resolve('A'); pending.get(2).reject(new Error('old error'));
  assert.equal(await a, null); assert.equal(await b, null);
});

test('new request: manpower requires both dates', () => {
  assert.throws(
    () => api.validateSupplyRequestDraft(
      { ...payload, startDate: null },
      options,
    ),
    invalid,
  );

  assert.throws(
    () => api.validateSupplyRequestDraft(
      { ...payload, endDate: null },
      options,
    ),
    invalid,
  );
});

test('new request: rejects reversed dates', () => {
  assert.throws(
    () => api.validateSupplyRequestDraft(
      {
        ...payload,
        startDate: '2027-12-31',
        endDate: '2027-01-01',
      },
      options,
    ),
    invalid,
  );
});

test('new request: rejects invalid calendar dates', () => {
  assert.throws(
    () => api.validateSupplyRequestDraft(
      {
        ...payload,
        startDate: '2027-02-30',
      },
      options,
    ),
    invalid,
  );
});

test('new request: material does not require dates', () => {
  const material = {
    ...payload,
    supplierType: 1,
    requiredWorkerCount: null,
    startDate: null,
    endDate: null,
  };

  const result = api.validateSupplyRequestDraft(
    material,
    { ...options, supplierType: 1 },
  );

  assert.equal(result.supplierType, 1);
});

test('new request: material rejects service dates', () => {
  assert.throws(
    () => api.validateSupplyRequestDraft(
      {
        ...payload,
        supplierType: 1,
        requiredWorkerCount: null,
      },
      { ...options, supplierType: 1 },
    ),
    invalid,
  );
});