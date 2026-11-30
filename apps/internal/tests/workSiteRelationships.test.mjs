import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const apiDirectory = fileURLToPath(new URL('../src/shared/api/', import.meta.url));
const bundle = await build({
  stdin: { contents: ['company', 'document', 'worker', 'supplyRequest', 'queryIntegrity'].map(name => `export * from './${name}';`).join('\n'), resolveDir: apiDirectory },
  bundle: true, platform: 'node', format: 'esm', write: false,
  define: { 'import.meta.env.VITE_API_URL': '"https://api.test"' },
});
const api = await import(`data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`);
const invalid = error => error.kind === 'invalid-response';
const req = (id, workSiteId = 1, companyId = 10, status = 1) => ({ id, workSiteId, companyId, status, supplierType: 2 });
const allocation = (id, supplyRequestId = 1, workerId = 20, releasedAt = null) => ({
  id, supplyRequestId, workerId, workerName: 'Pessoa', workerCpf: null, workerFormattedCpf: null,
  workerActive: false, allocatedAt: '2026-01-01T00:00:00Z', releasedAt,
});
const doc = (id, companyId = 10, fields = {}) => ({ id, companyId, workSiteId: null, supplyRequestId: null, workerId: null, documentTypeId: 1, ...fields });
function page(items, number, size) {
  return { items: items.slice((number - 1) * size, number * size), currentPage: number, pageSize: size, totalCount: items.length, totalPages: Math.ceil(items.length / size) };
}
function install(t, { requests = [], allocations = [], documents = [], checklists = [], override } = {}) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input);
    assert.equal(url.origin, 'https://api.test');
    assert.equal(options.method, 'GET');
    options.signal?.throwIfAborted();
    calls.push({ url, signal: options.signal });
    const result = await override?.(url, options);
    if (result !== undefined) return result instanceof Response ? result : Response.json(result);
    const path = url.pathname.toLowerCase();
    const q = new Map([...url.searchParams].map(([k, v]) => [k.toLowerCase(), v]));
    const number = Number(q.get('pagenumber') ?? 1), size = Number(q.get('pagesize') ?? 50);
    if (path === '/api/supplyrequest') {
      assert.ok(q.has('worksiteid'), 'No global fallback');
      let items = requests.filter(r => r.workSiteId === Number(q.get('worksiteid')));
      for (const key of ['companyId', 'status', 'supplierType']) if (q.has(key.toLowerCase())) items = items.filter(r => r[key] === Number(q.get(key.toLowerCase())));
      return Response.json(page(items, number, size));
    }
    const company = path.match(/^\/api\/company\/(\d+)$/);
    if (company) return Response.json({ id: Number(company[1]), corporateName: 'Global company', status: 4 });
    const workers = path.match(/^\/api\/supplyrequest\/(\d+)\/workers$/);
    if (workers) return Response.json(allocations.filter(a => a.supplyRequestId === Number(workers[1])));
    const worker = path.match(/^\/api\/worker\/(\d+)$/);
    if (worker) return Response.json({ id: Number(worker[1]), companyId: 10, active: false, name: 'Global worker' });
    if (path === '/api/document') {
      let items = documents;
      if (q.has('worksiteid')) items = items.filter(d => d.workSiteId === Number(q.get('worksiteid')));
      else if (q.has('supplyrequestid')) items = items.filter(d => d.supplyRequestId === Number(q.get('supplyrequestid')));
      else if (q.has('companyid')) items = items.filter(d => d.companyId === Number(q.get('companyid')));
      else assert.fail('No global document query');
      return Response.json(page(items, number, size));
    }
    const checklist = path.match(/^\/api\/document\/checklist\/(\d+)$/);
    if (checklist) {
      const request = requests.find(r => r.id === Number(checklist[1]));
      return Response.json(checklists.find(c => c.supplyRequestId === request.id) ?? { supplyRequestId: request.id, workSiteId: request.workSiteId, companyId: request.companyId, onboardingItems: [], recurringCompanyItems: [], workers: [] });
    }
    const document = path.match(/^\/api\/document\/(\d+)$/);
    if (document) return Response.json(documents.find(d => d.id === Number(document[1])));
    assert.fail(`Unexpected endpoint ${url}`);
  });
  return calls;
}

test('requests: explicit scope, server filters, order and signal preserved', async t => {
  const calls = install(t, { requests: [req(1), req(2, 2)] });
  const signal = new AbortController().signal;
  const result = await api.getWorkSiteSupplyRequestsPage(1, { companyId: 10, status: 1, supplierType: 2, hasPending: true, companyName: 'ABC', workSiteName: 'Obra', orderBy: 3, orderDirection: 2, pageSize: 2 }, signal);
  assert.deepEqual(result.items.map(r => r.id), [1]);
  assert.equal(calls[0].url.searchParams.get('orderBy'), '3');
  assert.equal(calls[0].url.searchParams.get('hasPending'), 'true');
  assert.equal(calls[0].url.searchParams.get('companyName'), 'ABC');
  assert.equal(calls[0].signal, signal);
});
for (const [status, expected] of [[1, [10]], [2, [10]], [3, [10]], [4, []]]) {
  test(`suppliers: domain status ${status}, descriptions optional`, async t => {
    install(t, { requests: [req(1, 1, 10, status)] });
    assert.deepEqual(await api.getWorkSiteSupplierIds(1), expected);
  });
}
test('suppliers: completed plus cancelled links retained once; cancelled-only supplier excluded', async t => {
  install(t, { requests: [req(1, 1, 10, 4), req(2, 1, 10, 3), req(3, 1, 10, 4), req(4, 1, 11, 4)] });
  const links = await api.resolveWorkSiteSupplierLinks(1);
  assert.deepEqual(links.map(l => [l.companyId, l.requests.map(r => r.id)]), [[10, [2]]]);
});
test('suppliers: deduplicated company DTO fetch preserves global registration status', async t => {
  const calls = install(t, { requests: [req(1), req(2)] });
  const result = await api.getWorkSiteCompanies(1);
  assert.equal(result.length, 1);
  assert.equal(result[0].company.status, 4);
  assert.equal(result[0].requests.length, 2);
  assert.equal(calls.filter(c => c.url.pathname === '/api/company/10').length, 1);
});
test('suppliers: concurrent worksites remain isolated for same company', async t => {
  install(t, { requests: [req(1), req(2, 2)] });
  const [a, b] = await Promise.all([api.resolveWorkSiteSupplierLinks(1), api.resolveWorkSiteSupplierLinks(2)]);
  assert.deepEqual(a[0].requests.map(r => r.id), [1]);
  assert.deepEqual(b[0].requests.map(r => r.id), [2]);
});
test('suppliers: wrong company detail is an integrity error', async t => {
  install(t, { requests: [req(1)], override: url => url.pathname === '/api/company/10' ? { id: 11 } : undefined });
  await assert.rejects(api.getWorkSiteCompanies(1), invalid);
});
test('suppliers: company lookups have bounded concurrency and no global company listing', async t => {
  let running = 0, peak = 0;
  const calls = install(t, { requests: Array.from({ length: 12 }, (_, i) => req(i + 1, 1, i + 10)), override: async url => {
    if (!url.pathname.startsWith('/api/company/')) return;
    running++; peak = Math.max(peak, running);
    await new Promise(resolve => setTimeout(resolve, 2));
    running--;
    return { id: Number(url.pathname.split('/').at(-1)) };
  } });
  assert.equal((await api.getWorkSiteCompanies(1)).length, 12);
  assert.ok(peak <= 5 && peak > 1);
  assert.ok(calls.every(c => c.url.pathname !== '/api/company'));
});
test('pagination: reads the complete verified request set', async t => {
  const calls = install(t, { requests: Array.from({ length: 7 }, (_, i) => req(i + 1)) });
  assert.equal((await api.getAllWorkSiteSupplyRequests(1, { pageSize: 2 })).length, 7);
  assert.equal(calls.length, 4);
});
test('pagination: empty worksite is valid; inconsistent empty is an error', async t => {
  install(t);
  assert.deepEqual(await api.getAllWorkSiteSupplyRequests(1), []);
  t.mock.restoreAll();
  install(t, { override: () => ({ items: [], currentPage: 1, totalPages: 1, pageSize: 50, totalCount: 2 }) });
    await assert.rejects(api.getAllWorkSiteSupplyRequests(1), error => invalid(error) && error.message === 'Não foi possível carregar as solicitações desta obra. Tente novamente em instantes.');
});
test('pagination: totals changing during traversal fail without partial result', async t => {
  install(t, { override: url => Number(url.searchParams.get('pageNumber')) === 1 ? page([req(1), req(2)], 1, 1) : page([req(1), req(2), req(3)], 2, 1) });
  await assert.rejects(api.getAllWorkSiteSupplyRequests(1, { pageSize: 1 }), invalid);
});
test('pagination: duplicate IDs across pages fail', async t => {
  install(t, { override: url => ({ ...page([req(1), req(2)], Number(url.searchParams.get('pageNumber')), 1), items: [req(1)] }) });
  await assert.rejects(api.getAllWorkSiteSupplyRequests(1, { pageSize: 1 }), invalid);
});
test('requests: rejects other worksite and mismatched company filters', async t => {
  install(t, { override: () => page([req(1, 2)], 1, 50) });
  await assert.rejects(api.getAllWorkSiteSupplyRequests(1), invalid);
  t.mock.restoreAll();
  install(t, { override: () => page([req(1, 1, 11)], 1, 50) });
  await assert.rejects(api.getAllWorkSiteSupplyRequests(1, { companyId: 10 }), invalid);
});
test('requests: rejects unknown status and invalid worksite without fallback', async t => {
  const calls = install(t, { requests: [req(1, 1, 10, 9)] });
  await assert.rejects(api.getAllWorkSiteSupplyRequests(1), invalid);
  const count = calls.length;
  await assert.rejects(api.getAllWorkSiteSupplyRequests(0), invalid);
  assert.equal(calls.length, count);
});
test('documents: typed intersection excludes other supplier and exclusive other-worksite docs', async t => {
  const calls = install(t, { documents: [doc(1, 10, { workSiteId: 1 }), doc(2, 11, { workSiteId: 1 }), doc(3, 10, { workSiteId: 2 })] });
  assert.deepEqual((await api.getDocumentsForScope({ workSiteId: 1, companyId: 10 })).map(d => d.id), [1]);
  assert.ok(calls.every(c => !c.url.searchParams.has('CompanyId')));
});
test('documents: global supplier scope remains available explicitly', async t => {
  install(t, { documents: [doc(1, 10, { workSiteId: 1 }), doc(2, 10, { workSiteId: 2 }), doc(3, 11)] });
  assert.deepEqual((await api.getDocumentsForScope({ companyId: 10 })).map(d => d.id), [1, 2]);
});
test('documents: checklist-proven shared ID remains the same document in both worksites', async t => {
  const shared = doc(40);
  const requests = [req(1), req(2, 2)];
  install(t, { requests, documents: [shared], checklists: requests.map(r => ({
    supplyRequestId: r.id, workSiteId: r.workSiteId, companyId: r.companyId,
    onboardingItems: [{ documentId: 40, documentTypeId: 1 }], recurringCompanyItems: [], workers: [],
  })) });
  const [a, b] = await Promise.all([api.getDocumentsForScope({ workSiteId: 1, companyId: 10 }), api.getDocumentsForScope({ workSiteId: 2, companyId: 10 })]);
  assert.deepEqual(a, [shared]); assert.deepEqual(b, [shared]);
});
test('workers: current allocations ignore worker registration active flag and exclude released', async t => {
  const calls = install(t, { requests: [req(1)], allocations: [allocation(1), allocation(2, 1, 21, '2026-02-01')] });
  const result = await api.getWorkSiteWorkers(1);
  assert.equal(result.length, 1);
  assert.equal(result[0].worker.active, false);
  assert.equal(result[0].allocations[0].allocation.workerId, 20);
  assert.equal(calls.find(c => c.url.pathname.endsWith('/workers')).url.searchParams.get('includeReleased'), 'false');
});
test('workers: released history is separate and requests includeReleased=true', async t => {
  const calls = install(t, { requests: [req(1)], allocations: [allocation(1), allocation(2, 1, 21, '2026-02-01')] });
  assert.deepEqual((await api.getWorkSiteWorkerHistory(1)).map(l => l.allocation.id), [2]);
  assert.equal(calls.at(-1).url.searchParams.get('includeReleased'), 'true');
});
test('workers: unique workers retain distinct legitimate allocations and fetch worker once', async t => {
  const calls = install(t, { requests: [req(1), req(2)], allocations: [allocation(1), allocation(2, 2)] });
  const result = await api.getWorkSiteWorkers(1);
  assert.equal(result.length, 1); assert.equal(result[0].allocations.length, 2);
  assert.equal(calls.filter(c => c.url.pathname === '/api/worker/20').length, 1);
});
test('workers: exclude other-worksite requests and cancelled requests sharing company', async t => {
  const calls = install(t, { requests: [req(1), req(2, 2), req(3, 1, 10, 4)], allocations: [allocation(1), allocation(2, 2, 21), allocation(3, 3, 22)] });
  assert.deepEqual((await api.getWorkSiteWorkers(1)).map(l => l.worker.id), [20]);
  assert.ok(calls.every(c => !/\/(2|3)\/workers$/.test(c.url.pathname)));
});
test('workers: allocation linked to another request fails', async t => {
  install(t, { requests: [req(1)], override: url => url.pathname.endsWith('/workers') ? [allocation(1, 2)] : undefined });
  await assert.rejects(api.getWorkSiteWorkerAllocations(1), invalid);
});
test('workers: worker from another company fails rather than merging by ID', async t => {
  install(t, { requests: [req(1)], allocations: [allocation(1)], override: url => url.pathname === '/api/worker/20' ? { id: 20, companyId: 11 } : undefined });
  await assert.rejects(api.getWorkSiteWorkers(1), invalid);
});
test('workers: repeated allocation ID across requests fails', async t => {
  install(t, { requests: [req(1), req(2)], allocations: [allocation(1), allocation(1, 2)] });
  await assert.rejects(api.getWorkSiteWorkerAllocations(1), invalid);
});
test('abort: pre-aborted signal prevents HTTP requests', async t => {
  const calls = install(t);
  const controller = new AbortController(); controller.abort();
  await assert.rejects(api.getWorkSiteCompanies(1, controller.signal), { name: 'AbortError' });
  assert.equal(calls.length, 0);
});
test('abort: cancellation after fetch prevents publication and further requests', async t => {
  const controller = new AbortController();
  const calls = install(t, { override: () => { controller.abort(); return page([req(1), req(2)], 1, 1); } });
  await assert.rejects(api.getAllWorkSiteSupplyRequests(1, { pageSize: 1 }, controller.signal), { name: 'AbortError' });
  assert.equal(calls.length, 1);
});
test('latest query: slow old worksite cannot overwrite a newer result even if query ignores abort', async () => {
  let resolveFirst;
  const first = new Promise(resolve => { resolveFirst = resolve; });
  const runner = api.createLatestWorkSiteQuery(id => id === 1 ? first : Promise.resolve('B'));
  const old = runner.run(1);
  assert.deepEqual(await runner.run(2), { workSiteId: 2, data: 'B' });
  resolveFirst('A');
  assert.equal(await old, null);
});
test('latest query: separate consumers do not cancel each other, explicit cancel discards results', async () => {
  const a = api.createLatestWorkSiteQuery(async id => id);
  const b = api.createLatestWorkSiteQuery(async id => id);
  assert.deepEqual(await Promise.all([a.run(1), b.run(2)]), [{ workSiteId: 1, data: 1 }, { workSiteId: 2, data: 2 }]);
  const pending = a.run(1); a.cancel(); assert.equal(await pending, null);
});
