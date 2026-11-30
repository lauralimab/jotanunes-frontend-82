import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const bundled = await build({
  stdin: { contents: "export * from './shared/api/company'; export * from './shared/api/worker'; export * from './shared/api/document'; export * from './app/workSite/navigation';", resolveDir: fileURLToPath(new URL('../src/', import.meta.url)) },
  bundle: true, platform: 'node', format: 'esm', write: false,
  define: { 'import.meta.env.VITE_API_URL': '"https://api.test"' },
});
const api = await import(`data:text/javascript;base64,${Buffer.from(bundled.outputFiles[0].text).toString('base64')}`);
const invalid = error => error.kind === 'invalid-response';
function install(t, response) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input); assert.equal(url.origin, 'https://api.test');
    calls.push({ url, options }); options.signal?.throwIfAborted();
    const result = typeof response === 'function' ? await response(url, options) : response;
    return result instanceof Response ? result : Response.json(result);
  });
  return calls;
}

test('F1: requested company identity preserves the correct DTO', async t => {
  const company = { id: 10, corporateName: 'Cadastro global', supplierType: 3 };
  const calls = install(t, company);
  assert.deepEqual(await api.getCompany(10), company);
  assert.equal(calls[0].url.pathname, '/api/company/10');
});
for (const response of [{ id: 11 }, { id: '10' }, { id: 0 }, null]) {
  test(`F1: invalid company response ${JSON.stringify(response)} cannot become a mutation target`, async t => {
    const calls = install(t, response);
    await assert.rejects((async () => { const company = await api.getCompany(10); await api.deleteCompany(company.id); })(), invalid);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].options.method, 'GET');
    assert.equal(calls[0].url.pathname, '/api/company/10');
  });
}
for (const status of [404, 500]) test(`F1: HTTP ${status} keeps operations unavailable`, async t => {
  const calls = install(t, () => Response.json({ message: 'Falha controlada' }, { status }));
  await assert.rejects(api.getCompany(10), error => error.kind === 'http' && error.status === status);
  assert.ok(calls.every(call => call.options.method === 'GET'));
});
test('F1: network failure does not return an unverified company', async t => {
  install(t, () => { throw new TypeError('offline'); });
  await assert.rejects(api.getCompany(10), error => error.kind === 'connection');
});
test('F1: invalid requested ID prevents HTTP calls', async t => {
  const calls = install(t, { id: 11 });
  await assert.rejects(api.getCompany(0), invalid);
  assert.equal(calls.length, 0);
});
test('F1: explicitly supplied invalid operation target is rejected', () => {
  assert.throws(() => api.assertCompanyIdentity({ id: 11 }, 10), invalid);
  assert.throws(() => api.assertCompanyIdentity(null, 10), invalid);
  assert.throws(() => api.assertCompanyIdentity({ id: 0 }, 0), invalid);
});
test('F1: update response cannot redirect UI state to a divergent company', async t => {
  const calls = install(t, { id: 11 });
  await assert.rejects(api.updateCompany(10, {}), invalid);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url.pathname, '/api/company/10');
  assert.equal(calls[0].options.method, 'PUT');
});
test('F1: pre-aborted company query does not make a request', async t => {
  const calls = install(t, { id: 10 }); const controller = new AbortController(); controller.abort();
  await assert.rejects(api.getCompany(10, controller.signal), { name: 'AbortError' });
  assert.equal(calls.length, 0);
});
test('F1: other operational details reject a divergent worker identity', async t => {
  install(t, { id: 502, companyId: 10 });
  await assert.rejects(api.getWorker(501), invalid);
});
test('F1: a correct worker identity remains compatible', async t => {
  install(t, { id: 501, companyId: 10 });
  assert.equal((await api.getWorker(501)).id, 501);
});
test('F1: analysis must belong to the requested document, regardless of its own entity ID', async t => {
  install(t, { id: 11, documentId: 100 });
  assert.equal((await api.getDocumentAnalysis(100)).documentId, 100);
  t.mock.restoreAll(); install(t, { id: 100, documentId: 101 });
  await assert.rejects(api.getDocumentAnalysis(100), invalid);
});

const location = (search = '', pathname = '/fornecedores/10', hash = '') => ({ pathname, search, hash });
for (const [label, from, to] of [
  ['close edit', '?editar=true', ''], ['open edit', '', '?editar=true'],
  ['change edit value', '?editar=true', '?editar=false'], ['change worksite query', '?obraId=1', '?obraId=2'],
]) test(`F2: ${label} is a navigation that can discard form state`, () => {
  assert.equal(api.navigationDiscardsState(location(from), location(to)), true);
  assert.equal(api.navigationDiscardsState(location(to), location(from)), true);
});
test('F2: a route/breadcrumb transition and a changed hash are protected', () => {
  assert.equal(api.navigationDiscardsState(location(), location('', '/obras')), true);
  assert.equal(api.navigationDiscardsState(location(), location('', '/fornecedores/10', '#outra-secao')), true);
});
test('F2: identical URLs and query reordering do not discard state', () => {
  assert.equal(api.navigationDiscardsState(location('?editar=true'), location('?editar=true')), false);
  assert.equal(api.navigationDiscardsState(location('?editar=true&obraId=1'), location('?obraId=1&editar=true')), false);
});

test('F5: absent worksite context is distinct from an invalid one', () => {
  assert.deepEqual(api.parseContextId(new URLSearchParams(), 'obraId'), { kind: 'absent' });
});
for (const value of ['1', '10', '00010', String(Number.MAX_SAFE_INTEGER)]) test(`F5: valid decimal worksite ${value}`, () => {
  assert.deepEqual(api.parseContextId(new URLSearchParams({ obraId: value }), 'obraId'), { kind: 'valid', id: Number(value) });
});
for (const value of ['abc', '', '0', '-1', '1.2', '1e3', '0x10', 'Infinity', 'NaN', '+1', ' 10 ', '9007199254740992']) test(`F5: invalid worksite ${JSON.stringify(value)} is never an absent/global context`, () => {
  assert.deepEqual(api.parseContextId(new URLSearchParams({ obraId: value }), 'obraId'), { kind: 'invalid' });
});
test('F5: duplicate worksite parameters are rejected as ambiguous', () => {
  assert.deepEqual(api.parseContextId(new URLSearchParams('obraId=1&obraId=2'), 'obraId'), { kind: 'invalid' });
});
