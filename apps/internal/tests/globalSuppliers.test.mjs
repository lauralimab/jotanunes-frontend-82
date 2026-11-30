import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const bundle = await build({
  stdin: { contents: "export { getCompanies } from './company';", resolveDir: fileURLToPath(new URL('../src/shared/api/', import.meta.url)) },
  bundle: true, write: false, format: 'esm', platform: 'node',
  define: { 'import.meta.env.VITE_API_URL': '"https://api.test"' },
});
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));

test('global supplier search delegates filters and pagination to Company without worksite scope', async t => {
  const page = { items: [{ id: 20, corporateName: 'Fornecedor' }], currentPage: 3, totalPages: 8, pageSize: 1, totalCount: 8 };
  const controller = new AbortController();
  const urls = [];
  t.mock.method(globalThis, 'fetch', async (input, options) => {
    const url = new URL(input);
    urls.push(url);
    assert.equal(url.pathname, '/api/company');
    assert.equal(url.searchParams.has('workSiteId'), false);
    assert.equal(options.signal, controller.signal);
    return Response.json(page);
  });
  assert.deepEqual(await api.getCompanies({ corporateName: 'Fornecedor', pageNumber: 3, pageSize: 1 }, controller.signal), page);
  assert.equal(urls[0].searchParams.get('corporateName'), 'Fornecedor');
  assert.equal(urls[0].searchParams.get('pageNumber'), '3');
  assert.equal(urls[0].searchParams.get('pageSize'), '1');
  assert.deepEqual(await api.getCompanies({ cnpj: '12345678000199', pageNumber: 1, pageSize: 10 }, controller.signal), page);
  assert.equal(urls[1].searchParams.get('cnpj'), '12345678000199');
  assert.equal(urls[1].searchParams.has('corporateName'), false);
});
