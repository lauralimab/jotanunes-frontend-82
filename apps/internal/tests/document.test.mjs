import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Bundle the actual API modules in memory. Only fetch is replaced; tests never access a real API.
const bundle = await build({
  entryPoints: [fileURLToPath(new URL('../src/shared/api/document.ts', import.meta.url))],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
  define: { 'import.meta.env.VITE_API_URL': '"https://api.test"' },
});
const { getDocumentsForWorkSite, getDocumentsForCompany } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString('base64')}`
);

function document(id, fields = {}) {
  return {
    id, companyId: 1, workSiteId: null, supplyRequestId: null, workerId: null,
    documentTypeId: 1, documentTypeCode: 'TEST', documentTypeName: 'Documento de teste',
    status: 2, statusDescription: 'Approved', analysis: { status: 3, verdict: 1 },
    expirationDate: '2027-01-01', originalFileName: 'documento.pdf',
    ...fields,
  };
}
function request(id, workSiteId = 4, companyId = 1) {
  return { id, workSiteId, companyId, status: 1 };
}
function checklist(req, fields = {}) {
  return {
    supplyRequestId: req.id, workSiteId: req.workSiteId, companyId: req.companyId,
    onboardingItems: [], recurringCompanyItems: [], workers: [], ...fields,
  };
}
function page(items, number = 1, size = 5) {
  return {
    items: items.slice((number - 1) * size, number * size), currentPage: number,
    totalPages: Math.ceil(items.length / size), pageSize: size, totalCount: items.length,
  };
}
function installApi(t, { documents = [], requests = [], checklists = [], override } = {}) {
  const calls = [];
  const byRequest = new Map(checklists.map(item => [item.supplyRequestId, item]));
  t.mock.method(globalThis, 'fetch', async (input, options = {}) => {
    const url = new URL(input);
    assert.equal(url.origin, 'https://api.test');
    assert.equal(options.method, 'GET');
    calls.push({ url, signal: options.signal });
    options.signal?.throwIfAborted();
    const custom = await override?.(url, options);
    options.signal?.throwIfAborted();
    if (custom !== undefined) return custom instanceof Response ? custom : Response.json(custom);

    const path = url.pathname.toLowerCase();
    const query = new Map([...url.searchParams].map(([key, value]) => [key.toLowerCase(), value]));
    const number = Number(query.get('pagenumber') ?? 1);
    const size = Number(query.get('pagesize') ?? 5);
    if (path === '/api/supplyrequest') {
      return Response.json(page(requests.filter(item => item.workSiteId === Number(query.get('worksiteid'))), number, size));
    }
    if (path === '/api/document') {
      let items = documents;
      if (query.has('worksiteid')) items = items.filter(item => item.workSiteId === Number(query.get('worksiteid')));
      else if (query.has('supplyrequestid')) items = items.filter(item => item.supplyRequestId === Number(query.get('supplyrequestid')));
      else if (query.has('companyid')) items = items.filter(item => item.companyId === Number(query.get('companyid')));
      else assert.fail('An unfiltered document query is not allowed');
      return Response.json(page(items, number, size));
    }
    const checklistMatch = path.match(/^\/api\/document\/checklist\/(\d+)$/);
    if (checklistMatch) {
      const id = Number(checklistMatch[1]);
      const req = requests.find(item => item.id === id);
      assert.ok(req, 'A checklist must belong to a verified request');
      return Response.json(byRequest.get(id) ?? checklist(req));
    }
    const documentMatch = path.match(/^\/api\/document\/(\d+)$/);
    if (documentMatch) {
      const item = documents.find(item => item.id === Number(documentMatch[1]));
      return item ? Response.json(item) : Response.json({ message: 'Documento não encontrado' }, { status: 404 });
    }
    assert.fail(`Unexpected API request: ${url}`);
  });
  return calls;
}
const ids = documents => documents.map(item => item.id).sort((a, b) => a - b);
const invalidResponse = error => error.kind === 'invalid-response';
function assertNoCompanyQueries(calls) {
  assert.ok(calls.every(({ url }) => !url.searchParams.has('CompanyId') && !url.searchParams.has('companyId')));
}

test('01: preserves a directly associated document and its properties', async t => {
  const item = document(12, { workSiteId: 4 });
  const calls = installApi(t, { documents: [item] });
  assert.deepEqual(await getDocumentsForWorkSite(4), [item]);
  assertNoCompanyQueries(calls);
});

test('02: includes a document linked through a verified request without workSiteId', async t => {
  const item = document(12, { supplyRequestId: 5 });
  installApi(t, { documents: [item], requests: [request(5)] });
  assert.deepEqual(await getDocumentsForWorkSite(4), [item]);
});

test('03: the same supplier in two worksites does not mix exclusive documents', async t => {
  const calls = installApi(t, {
    documents: [document(12, { workSiteId: 4, supplyRequestId: 5 }), document(13, { workSiteId: 6, supplyRequestId: 9 })],
    requests: [request(5), request(9, 6)],
  });
  assert.deepEqual(ids(await getDocumentsForWorkSite(4)), [12]);
  assert.deepEqual(ids(await getDocumentsForWorkSite(6)), [13]);
  assertNoCompanyQueries(calls);
});

test('04: explicit checklist reuse includes a document in both worksites', async t => {
  const first = request(5), second = request(9, 6);
  const shared = document(13, { workSiteId: 6, supplyRequestId: 9 });
  const reference = { documentTypeId: 1, documentId: 13 };
  const calls = installApi(t, {
    documents: [shared], requests: [first, second],
    checklists: [checklist(first, { onboardingItems: [reference] }), checklist(second, { onboardingItems: [reference] })],
  });
  assert.deepEqual(await getDocumentsForWorkSite(4), [shared]);
  assert.deepEqual(await getDocumentsForWorkSite(6), [shared]);
  assert.equal(calls.filter(({ url }) => url.pathname === '/api/Document/13').length, 1);
});

test('05: deduplicates direct, request and multiple checklist references by document ID', async t => {
  const req = request(5);
  const item = document(12, { workSiteId: 4, supplyRequestId: 5 });
  const ref = { documentTypeId: 1, documentId: 12 };
  const calls = installApi(t, {
    documents: [item], requests: [req],
    checklists: [checklist(req, { onboardingItems: [ref], recurringCompanyItems: [ref] })],
  });
  assert.deepEqual(await getDocumentsForWorkSite(4), [item]);
  assert.equal(calls.filter(({ url }) => url.pathname === '/api/Document/12').length, 0);
});

test('06: excludes a general supplier document without proof of applicability', async t => {
  const calls = installApi(t, { documents: [document(11)], requests: [request(5)] });
  assert.deepEqual(await getDocumentsForWorkSite(4), []);
  assertNoCompanyQueries(calls);
  assert.ok(!calls.some(({ url }) => url.pathname === '/api/Document/11'));
});

test('07: inconsistent request totals reject the entire collection, including valid direct documents', async t => {
  installApi(t, {
    documents: [document(12, { workSiteId: 4 })],
    override: url => url.pathname.toLowerCase() === '/api/supplyrequest'
      ? { items: [], totalCount: 2, totalPages: 1, currentPage: 1, pageSize: 5 } : undefined,
  });
  await assert.rejects(getDocumentsForWorkSite(4), invalidResponse);
});

test('08: rejects a foreign request returned by the worksite filter before querying its documents', async t => {
  const calls = installApi(t, {
    override: url => url.pathname.toLowerCase() === '/api/supplyrequest' ? page([request(9, 6)]) : undefined,
  });
  await assert.rejects(getDocumentsForWorkSite(4), invalidResponse);
  assert.ok(!calls.some(({ url }) => url.searchParams.has('SupplyRequestId') || url.pathname.includes('/checklist/')));
});

test('loads every page of direct documents, requests and request documents', async t => {
  const requests = Array.from({ length: 6 }, (_, index) => request(index + 1));
  const documents = [
    ...Array.from({ length: 6 }, (_, index) => document(index + 1, { workSiteId: 4 })),
    ...Array.from({ length: 6 }, (_, index) => document(index + 10, { supplyRequestId: 1 })),
    ...requests.slice(1).map(req => document(req.id + 20, { supplyRequestId: req.id })),
  ];
  const calls = installApi(t, { requests, documents });
  assert.deepEqual(ids(await getDocumentsForWorkSite(4)), ids(documents));
  for (const key of ['WorkSiteId', 'SupplyRequestId']) {
    assert.ok(calls.some(({ url }) => url.pathname === '/api/Document' && url.searchParams.has(key) && url.searchParams.get('PageNumber') === '2'));
  }
  assert.ok(calls.some(({ url }) => url.pathname.toLowerCase() === '/api/supplyrequest' && url.searchParams.get('pageNumber') === '2'));
});

test('includes general and worker documents explicitly reused in checklists', async t => {
  const req = request(5);
  const items = [document(11), document(14, { workSiteId: 6, supplyRequestId: 9, workerId: 42, documentTypeId: 2 })];
  installApi(t, {
    requests: [req], documents: items,
    checklists: [checklist(req, {
      onboardingItems: [{ documentId: 11, documentTypeId: 1 }],
      workers: [{ workerId: 42, onboardingItems: [{ documentId: 14, documentTypeId: 2 }], items: [] }],
    })],
  });
  assert.deepEqual(ids(await getDocumentsForWorkSite(4)), [11, 14]);
});

test('rejects a foreign exclusive document returned by the direct worksite filter', async t => {
  installApi(t, {
    override: url => url.pathname === '/api/Document' ? page([document(13, { workSiteId: 6, supplyRequestId: 9 })]) : undefined,
  });
  await assert.rejects(getDocumentsForWorkSite(4), invalidResponse);
});

test('rejects a document returned for a different request without reuse evidence', async t => {
  installApi(t, {
    requests: [request(5)],
    override: url => url.searchParams.has('SupplyRequestId') ? page([document(13, { workSiteId: 6, supplyRequestId: 9 })]) : undefined,
  });
  await assert.rejects(getDocumentsForWorkSite(4), invalidResponse);
});

test('accepts explicit reuse even when a request filter returns the original document link', async t => {
  const req = request(5), item = document(13, { workSiteId: 6, supplyRequestId: 9 });
  installApi(t, {
    requests: [req], documents: [item],
    checklists: [checklist(req, { recurringCompanyItems: [{ documentId: 13, documentTypeId: 1 }] })],
    override: url => url.searchParams.has('SupplyRequestId') ? page([item]) : undefined,
  });
  assert.deepEqual(await getDocumentsForWorkSite(4), [item]);
});

for (const fields of [{ workSiteId: 6 }, { companyId: 2 }, { supplyRequestId: 9 }]) {
  test(`rejects mismatched checklist context: ${JSON.stringify(fields)}`, async t => {
    const req = request(5);
    installApi(t, {
      requests: [req],
      override: url => url.pathname.includes('/checklist/') ? checklist(req, fields) : undefined,
    });
    await assert.rejects(getDocumentsForWorkSite(4), invalidResponse);
  });
}

for (const fields of [{ companyId: 2 }, { documentTypeId: 2 }, { workerId: 42 }]) {
  test(`rejects mismatched reused document: ${JSON.stringify(fields)}`, async t => {
    const req = request(5);
    installApi(t, {
      requests: [req], documents: [document(11, fields)],
      checklists: [checklist(req, { onboardingItems: [{ documentId: 11, documentTypeId: 1 }] })],
    });
    await assert.rejects(getDocumentsForWorkSite(4), invalidResponse);
  });
}

test('does not return partial results when a checklist or referenced document cannot be retrieved', async t => {
  const req = request(5);
  installApi(t, {
    requests: [req], documents: [document(12, { workSiteId: 4 })],
    checklists: [checklist(req, { onboardingItems: [{ documentId: 99, documentTypeId: 1 }] })],
  });
  await assert.rejects(getDocumentsForWorkSite(4), error => error.kind === 'http' && error.status === 404);
});

test('propagates checklist unavailability instead of assuming no reuse', async t => {
  installApi(t, {
    requests: [request(5)], documents: [document(12, { workSiteId: 4 })],
    override: url => url.pathname.includes('/checklist/') ? new Response(null, { status: 503 }) : undefined,
  });
  await assert.rejects(getDocumentsForWorkSite(4), error => error.kind === 'http' && error.status === 503);
});

test('stops on repeated document IDs across pages', async t => {
  const items = Array.from({ length: 6 }, (_, index) => document(index + 1, { workSiteId: 4 }));
  const calls = installApi(t, {
    documents: items,
    override: url => url.searchParams.get('PageNumber') === '2'
      ? { ...page(items, 2), items: [items[0]] } : undefined,
  });
  await assert.rejects(getDocumentsForWorkSite(4), invalidResponse);
  assert.equal(calls.filter(({ url }) => url.pathname === '/api/Document').length, 2);
});

test('rejects changed pagination metadata rather than presenting partial results', async t => {
  const items = Array.from({ length: 6 }, (_, index) => document(index + 1, { workSiteId: 4 }));
  installApi(t, {
    documents: items,
    override: url => url.searchParams.get('PageNumber') === '2' ? { ...page(items, 2), totalCount: 7 } : undefined,
  });
  await assert.rejects(getDocumentsForWorkSite(4), invalidResponse);
});

test('aborts before making any query when the signal is already aborted', async t => {
  const calls = installApi(t);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(getDocumentsForWorkSite(4, controller.signal), error => error.name === 'AbortError');
  assert.equal(calls.length, 0);
});

test('propagates cancellation to requests and stops before querying dependent documents', async t => {
  const controller = new AbortController();
  const calls = installApi(t, {
    requests: [request(5)],
    override: url => { if (url.pathname.toLowerCase() === '/api/supplyrequest') controller.abort(); },
  });
  await assert.rejects(getDocumentsForWorkSite(4, controller.signal), error => error.name === 'AbortError');
  assert.ok(calls.every(call => call.signal === controller.signal));
  assert.ok(!calls.some(({ url }) => url.pathname.includes('/checklist/') || url.searchParams.has('SupplyRequestId')));
});

test('preserves the existing supplier document query independently of worksite applicability', async t => {
  const items = [document(11), document(13, { workSiteId: 6, supplyRequestId: 9 })];
  installApi(t, { documents: items });
  assert.deepEqual(await getDocumentsForCompany(1), items);
});
