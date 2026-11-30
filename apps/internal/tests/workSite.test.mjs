import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';

const require = createRequire(import.meta.url);
const bundle = await build({
  stdin: { contents: `
    export * from './src/app/workSite/selection';
    export * from './src/app/workSite/search';
    export { WorkSiteContext } from './src/app/workSite/context';
    export { default as WorkSiteSelector } from './src/shared/components/WorkSiteSelector';
    export { default as WorkSiteBoundary } from './src/app/workSite/WorkSiteBoundary';
    export { default as AppRouter } from './src/app/router';
    export { default as ConfirmationProvider } from './src/shared/components/ConfirmationProvider';
    export { default as ApiError } from './src/shared/api/ApiError';
    export { getWorkSites } from './src/shared/api/worksite';
  `, resolveDir: fileURLToPath(new URL('../', import.meta.url)), loader: 'tsx' },
  bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic',
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom'],
  define: { 'import.meta.env.VITE_API_URL': '"https://api.test"' },
  loader: { '.png': 'dataurl', '.svg': 'dataurl' },
  plugins: [{ name: 'css-modules-for-ssr', setup(builder) {
    builder.onLoad({ filter: /\.css$/ }, async args => {
      const css = await readFile(args.path, 'utf8');
      const classes = Object.fromEntries([...css.matchAll(/\.([a-zA-Z][\w-]*)/g)].map(match => [match[1], match[1]]));
      return { contents: `export default ${JSON.stringify(classes)}`, loader: 'js' };
    });
  } }],
});
const module = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(require, module, module.exports);
const api = module.exports;
const site = (id, name = `Obra ${id}`) => ({ id, name, renewalPeriodDays: 30, createdAt: '2026-01-01', updatedAt: '2026-01-01' });
const tick = () => new Promise(resolve => setTimeout(resolve, 15));
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; }
function storage(value) {
  const data = new Map(value === undefined ? [] : [[api.WORK_SITE_STORAGE_KEY, value]]);
  return { data, getItem: key => data.get(key) ?? null, setItem: (key, next) => data.set(key, next), removeItem: key => data.delete(key) };
}
function validationHarness(fetchSite, persisted = storage()) {
  let state = api.initialWorkSiteState(api.readSelection(persisted));
  const actions = [];
  const validator = api.createWorkSiteValidator(fetchSite, action => { actions.push(action); state = api.workSiteReducer(state, action); }, persisted);
  return { validator, persisted, actions, state: () => state };
}

test('selects and persists only the real ID after API validation', async () => {
  const harness = validationHarness(async (id, signal) => { assert.equal(id, 4); assert.ok(signal instanceof AbortSignal); return site(id, 'Nome real'); });
  assert.equal(await harness.validator.validate(4, { userChange: true }), true);
  assert.equal(harness.state().activeWorkSite.name, 'Nome real');
  assert.equal(harness.persisted.data.get(api.WORK_SITE_STORAGE_KEY), '4');
  assert.equal(harness.persisted.data.size, 1);
});

test('restores the saved ID without exposing it as an active worksite before validation', async () => {
  const response = deferred();
  const harness = validationHarness(() => response.promise, storage('4'));
  assert.equal(harness.state().initialized, false);
  assert.equal(harness.state().activeWorkSite, null);
  assert.equal(harness.state().revalidating, true);
  const pending = harness.validator.validate(4, { restoring: true });
  response.resolve(site(4, 'Nome atualizado na API'));
  await pending;
  assert.equal(harness.state().activeWorkSite.name, 'Nome atualizado na API');
  assert.equal(harness.state().initialized, true);
  assert.equal(harness.state().revalidating, false);
  assert.equal(harness.state().navigateOnChange, false);
});

test('invalidates a missing persisted worksite without selecting a replacement', async () => {
  const harness = validationHarness(async () => { throw new api.ApiError('http', 'Não encontrada', 404); }, storage('4'));
  assert.equal(await harness.validator.validate(4, { restoring: true }), false);
  assert.equal(harness.persisted.data.size, 0);
  assert.equal(harness.state().activeWorkSite, null);
  assert.equal(harness.state().pendingId, null);
  assert.match(harness.state().error, /Selecione outra/);
});

test('temporary API failures keep the saved ID and allow validation to be retried', async () => {
  let failing = true;
  const harness = validationHarness(async id => { if (failing) throw new api.ApiError('connection', 'Indisponível'); return site(id); }, storage('4'));
  await harness.validator.validate(4, { restoring: true });
  assert.equal(harness.persisted.data.get(api.WORK_SITE_STORAGE_KEY), '4');
  assert.equal(harness.state().activeWorkSite, null);
  assert.equal(harness.state().pendingId, 4);
  failing = false;
  assert.equal(await harness.validator.validate(harness.state().pendingId), true);
  assert.equal(harness.state().activeWorkSite.id, 4);
  assert.equal(harness.state().error, null);
});

test('a missing candidate does not erase a different valid persisted selection', async () => {
  const harness = validationHarness(async id => { if (id === 6) throw new api.ApiError('http', 'Não encontrada', 404); return site(id); });
  await harness.validator.validate(4);
  await harness.validator.validate(6, { userChange: true });
  assert.equal(harness.state().activeWorkSite.id, 4);
  assert.equal(harness.persisted.data.get(api.WORK_SITE_STORAGE_KEY), '4');
});

test('outdated validation responses cannot overwrite a newer selection or persistence', async () => {
  const old = deferred(), latest = deferred();
  const signals = [];
  const harness = validationHarness((id, signal) => { signals.push(signal); return id === 4 ? old.promise : latest.promise; });
  const first = harness.validator.validate(4);
  const second = harness.validator.validate(6);
  assert.equal(signals[0].aborted, true);
  latest.resolve(site(6)); await second;
  old.resolve(site(4)); assert.equal(await first, false);
  assert.equal(harness.state().activeWorkSite.id, 6);
  assert.equal(harness.persisted.data.get(api.WORK_SITE_STORAGE_KEY), '6');
});

test('late errors do not replace the state of the new worksite', async () => {
  const old = deferred();
  const harness = validationHarness(id => id === 4 ? old.promise : Promise.resolve(site(6)));
  const first = harness.validator.validate(4);
  await harness.validator.validate(6);
  old.reject(new api.ApiError('http', 'Erro antigo', 404)); await first;
  assert.equal(harness.state().activeWorkSite.id, 6);
  assert.equal(harness.state().error, null);
});

test('cancelling an outstanding validation prevents persistence and publication', async () => {
  const response = deferred(); const harness = validationHarness(() => response.promise);
  const pending = harness.validator.validate(4); harness.validator.cancel(); response.resolve(site(4));
  assert.equal(await pending, false);
  assert.equal(harness.persisted.data.size, 0);
  assert.equal(harness.state().activeWorkSite, null);
});

test('rejects an API record with an incompatible ID', async () => {
  const harness = validationHarness(async () => site(6));
  assert.equal(await harness.validator.validate(4), false);
  assert.equal(harness.persisted.data.size, 0);
  assert.equal(harness.state().activeWorkSite, null);
});

test('no saved selection means no automatic worksite is selected', () => {
  const state = api.initialWorkSiteState(api.readSelection(storage()));
  assert.equal(state.initialized, true);
  assert.equal(state.activeWorkSite, null);
  assert.equal(state.pendingId, null);
});

test('malformed storage IDs are discarded and browser storage errors are reported', () => {
  for (const raw of ['0', '-1', 'NaN', '4e2', '4.0', '9007199254740992', '{"id":4}']) {
    const persisted = storage(raw);
    assert.equal(api.readSelection(persisted).id, null);
    assert.equal(persisted.data.size, 0);
  }
  assert.ok(api.readSelection({ getItem() { throw Error('Bloqueado'); } }).error);
  assert.ok(api.saveSelection(null, 4));
});

test('clearing the selection invalidates contextual state', async () => {
  const harness = validationHarness(async id => site(id));
  await harness.validator.validate(4);
  const state = api.workSiteReducer(harness.state(), { type: 'cleared', persistenceError: api.saveSelection(harness.persisted, null) });
  assert.equal(state.activeWorkSite, null);
  assert.ok(state.revision > harness.state().revision);
  assert.equal(harness.persisted.data.size, 0);
});

test('search uses Name and clearing the query requests the unfiltered worksite catalog', async t => {
  const urls = [];
  t.mock.method(globalThis, 'fetch', async (input, options) => { urls.push(new URL(input)); assert.equal(options.method, 'GET'); return Response.json([site(4)]); });
  await api.getWorkSites(undefined, '  Jardim  ');
  await api.getWorkSites(undefined, '');
  assert.equal(urls[0].searchParams.get('Name'), 'Jardim');
  assert.equal(urls[1].search, '');
});

test('debounces search and does not send requests for every keystroke', async () => {
  const calls = [], results = [];
  const searcher = api.createWorkSiteSearch(async term => { calls.push(term); return [site(4)]; }, value => results.push(value), 1);
  searcher.search('J'); searcher.search('Ja'); searcher.search('Jardim');
  assert.deepEqual(calls, []);
  await tick();
  assert.deepEqual(calls, ['Jardim']);
  assert.equal(results.at(-1).loading, false);
  searcher.cancel();
  assert.equal(api.WORK_SITE_SEARCH_DELAY, 375);
});

test('out-of-order search responses and errors are ignored, even if the API ignores cancellation', async () => {
  const old = deferred(), latest = deferred(); const results = [], signals = [];
  const searcher = api.createWorkSiteSearch((term, signal) => { signals.push(signal); return term === 'A' ? old.promise : latest.promise; }, value => results.push(value), 1);
  searcher.search('A'); await tick(); searcher.search('B'); await tick();
  assert.equal(signals[0].aborted, true);
  latest.resolve([site(6)]); await tick(); old.resolve([site(4)]); await tick();
  assert.equal(results.at(-1).term, 'B');
  assert.equal(results.at(-1).items[0].id, 6);
  searcher.cancel();
});

test('closing the search cancels delayed requests', async () => {
  let calls = 0;
  const searcher = api.createWorkSiteSearch(async () => { calls++; return []; }, () => {}, 1);
  searcher.search('A'); searcher.cancel(); await tick();
  assert.equal(calls, 0);
});

test('search reports empty results and API failures without inventing options', async () => {
  const results = [];
  const searcher = api.createWorkSiteSearch(async term => { if (term === 'erro') throw Error('Falha de rede'); return []; }, value => results.push(value), 1);
  searcher.search('vazio'); await tick();
  assert.deepEqual(results.at(-1).items, []); assert.equal(results.at(-1).error, null);
  searcher.search('erro'); await tick();
  assert.deepEqual(results.at(-1).items, []); assert.equal(results.at(-1).error, 'Falha de rede');
  searcher.cancel();
});

test('list navigation stays on its page and drops prior contextual query state', () => {
  assert.equal(api.workSiteChangeDestination('/fornecedores', '?page=4&documentId=12'), '/fornecedores');
  assert.equal(api.workSiteChangeDestination('/documentos/analise', '?obraId=4&page=3'), '/documentos/analise');
  assert.equal(api.workSiteChangeDestination('/dashboard', ''), '/dashboard');
});

test('operational detail navigation goes to the new dashboard', () => {
  assert.equal(api.workSiteChangeDestination('/fornecedores/1', '?obraId=4'), '/dashboard');
  assert.equal(api.workSiteChangeDestination('/documentos/analise', '?obraId=4&documentId=12'), '/dashboard');
});

test('global catalog and worksite B details do not synchronize the active worksite A', async () => {
  const harness = validationHarness(async id => site(id)); await harness.validator.validate(4);
  for (const path of ['/obras', '/obras/6', '/obras/6/', '/tipos-documentos']) assert.equal(api.workSiteChangeDestination(path, ''), null);
  assert.equal(harness.state().activeWorkSite.id, 4);
  assert.equal(harness.persisted.data.get(api.WORK_SITE_STORAGE_KEY), '4');
});

test('saving blocks switching; dirty forms require confirmation', async () => {
  let confirmations = 0;
  assert.equal((await api.approveWorkSiteChange([{ saving: true, dirty: true }], () => { confirmations++; return true; })).allowed, false);
  assert.equal(confirmations, 0);
  assert.equal((await api.approveWorkSiteChange([{ saving: false, dirty: true }], () => false)).allowed, false);
  assert.equal((await api.approveWorkSiteChange([{ saving: false, dirty: true }], () => true)).allowed, true);
  assert.equal((await api.approveWorkSiteChange([{ saving: false, dirty: false }], () => false)).allowed, true);
});

test('a guard can stop committing a validated candidate without changing the active worksite', async () => {
  const harness = validationHarness(async id => site(id)); await harness.validator.validate(4);
  assert.equal(await harness.validator.validate(6, { beforeCommit: async () => false }), false);
  assert.equal(harness.state().activeWorkSite.id, 4);
  assert.equal(harness.persisted.data.get(api.WORK_SITE_STORAGE_KEY), '4');
  assert.equal(harness.state().loading, false);
});

test('keyboard navigation supports arrows, Home, End and empty result sets', () => {
  assert.equal(api.nextWorkSiteOption(-1, 'ArrowDown', 3), 0);
  assert.equal(api.nextWorkSiteOption(-1, 'ArrowUp', 3), 2);
  assert.equal(api.nextWorkSiteOption(2, 'ArrowDown', 3), 0);
  assert.equal(api.nextWorkSiteOption(0, 'ArrowUp', 3), 2);
  assert.equal(api.nextWorkSiteOption(1, 'Home', 3), 0);
  assert.equal(api.nextWorkSiteOption(1, 'End', 3), 2);
  assert.equal(api.nextWorkSiteOption(0, 'ArrowDown', 0), -1);
});

test('popover bounds fit desktop, notebook, mobile and an on-screen keyboard viewport', () => {
  for (const [width, height, rect] of [[1440, 900, { left: 1100, top: 16, bottom: 50 }], [1024, 650, { left: 850, top: 16, bottom: 50 }], [320, 568, { left: 14, top: 70, bottom: 102 }], [375, 240, { left: 14, top: 70, bottom: 102 }]]) {
    const position = api.workSitePopoverPosition(rect, width, height);
    assert.ok(position.left >= 8);
    assert.ok(position.left + position.width <= width - 8);
    assert.ok(position.maxHeight <= height);
    if (position.top !== undefined) assert.ok(position.top + position.maxHeight <= height);
    else assert.ok(position.bottom + position.maxHeight <= height);
  }
});

function contextState(overrides = {}) {
  return {
    ...api.initialWorkSiteState({ id: null, error: null }), activeWorkSiteId: null, changeError: null,
    selectWorkSite: async () => true, clearSelection: async () => true, retryValidation: async () => true, registerOperation: () => () => {}, ...overrides,
  };
}
function renderWithContext(element, value = contextState(), path = '/dashboard') {
  return renderToStaticMarkup(React.createElement(MemoryRouter, { initialEntries: [path] }, React.createElement(api.ConfirmationProvider,null,React.createElement(api.WorkSiteContext.Provider, { value }, element))));
}

test('the compact selector exposes an accessible trigger and searchable listbox', () => {
  const html = renderWithContext(React.createElement(api.WorkSiteSelector));
  for (const pattern of [/Obra selecionada/, /Selecionar obra/, /aria-haspopup="dialog"/, /aria-expanded="false"/, /role="combobox"/, /role="listbox"/, /aria-autocomplete="list"/, /placeholder="Buscar obra\.\.\."/]) assert.match(html, pattern);
  const name = 'Obra com nome muito longo '.repeat(10);
  assert.match(renderWithContext(React.createElement(api.WorkSiteSelector), contextState({ activeWorkSite: site(4, name), activeWorkSiteId: 4 })), /Obra com nome muito longo/);
});

test('without a selection the operational boundary never mounts a global data page', () => {
  const forbidden = () => { throw Error('Global data component must not be mounted'); };
  const html = renderWithContext(React.createElement(api.WorkSiteBoundary, { operational: true, title: 'Dashboard' }, React.createElement(forbidden)));
  assert.match(html, /Selecione uma obra/);
});

test('selected but unintegrated operational pages show pending integration instead of data', () => {
  const forbidden = () => { throw Error('Unscoped page must not be mounted'); };
  const html = renderWithContext(React.createElement(api.WorkSiteBoundary, { operational: true, title: 'Dashboard' }, React.createElement(forbidden)), contextState({ activeWorkSite: site(4), activeWorkSiteId: 4 }));
  assert.match(html, /Integração por obra pendente/);
});

test('global content is available without selection or during revalidation', () => {
  const html = renderWithContext(React.createElement(api.WorkSiteBoundary, { operational: false, title: 'Obras' }, React.createElement('p', null, 'Catálogo global')), contextState({ initialized: false, loading: true }));
  assert.match(html, /Catálogo global/);
  assert.doesNotMatch(html, /Selecione uma obra/);
});

test('incompatible URL contexts are explained without mounting the operational page', () => {
  const forbidden = () => { throw Error('Incompatible page must not be mounted'); };
  const value = contextState({ activeWorkSite: site(4), activeWorkSiteId: 4 });
  const html = renderWithContext(React.createElement(api.WorkSiteBoundary, { operational: true, integrationReady: true, requiredWorkSiteId: 6, title: 'Documentos' }, React.createElement(forbidden)), value);
  assert.match(html, /Obra diferente da seleção atual/);
  assert.equal(value.activeWorkSiteId, 4);
});

test('actual router preserves global catalog/detail access and gates operational routes', () => {
  const value = contextState({ activeWorkSite: site(4, 'Obra ativa A'), activeWorkSiteId: 4 });
  const detail = renderWithContext(React.createElement(api.AppRouter), value, '/obras/6');
  assert.match(detail, /Detalhes da Obra/);
  assert.match(detail, /Navegação estrutural/);
  assert.match(detail, /Obra ativa A/);
  assert.doesNotMatch(detail, /Integração por obra pendente/);
  assert.equal(value.activeWorkSiteId, 4);
  for (const path of ['/dashboard', '/fornecedores', '/fornecedores/1', '/documentos/analise', '/vencimentos', '/boletim-pagamento', '/notificacoes', '/historico']) {
    const html = renderWithContext(React.createElement(api.AppRouter), value, path);
    if (["/dashboard", "/fornecedores", "/fornecedores/1", "/documentos/analise", "/vencimentos"].includes(path)) assert.doesNotMatch(html, /Integração por obra pendente/);
    else assert.match(html, /Integração por obra pendente/);
    assert.match(renderWithContext(React.createElement(api.AppRouter), contextState(), path), /Selecione uma obra/);
  }
});


test('administrative document route for B preserves active A and remains explicitly under the catalog', () => {
  const value = contextState({ activeWorkSite: site(4, 'Obra ativa A'), activeWorkSiteId: 4 });
  const html = renderWithContext(React.createElement(api.AppRouter), value, '/obras/6/documentos/analise?documentId=13');
  assert.match(html, /Análise de Documentos/);
  assert.match(html, /Obra ativa A/);
  assert.doesNotMatch(html, /Obra diferente da seleção atual/);
  assert.equal(value.activeWorkSiteId, 4);
});

test('administrative document route remains available without a global selection', () => {
  const html = renderWithContext(React.createElement(api.AppRouter), contextState(), '/obras/6/documentos/analise?documentId=13');
  assert.match(html, /aria-label="Documentos da obra" aria-busy="true"/);
  assert.match(html, /placeholder="Documento ou fornecedor"/);
  assert.equal((html.match(/<tr aria-hidden="true">/g) ?? []).length, 4);
  assert.doesNotMatch(html, /Escolha uma obra no cabeçalho/);
});

test('an operational URL cannot promote obraId to an administrative exception', () => {
  const value = contextState({ activeWorkSite: site(4), activeWorkSiteId: 4 });
  const html = renderWithContext(React.createElement(api.AppRouter), value, '/documentos/analise?obraId=6&documentId=13');
  assert.match(html, /Obra diferente da seleção atual/);
  assert.doesNotMatch(html, /aria-label="Documentos da obra"/);
});

test('supplier route does not mount global registration or edit forms before scope verification', () => {
  const value = contextState({ activeWorkSite: site(4), activeWorkSiteId: 4 });
  const html = renderWithContext(React.createElement(api.AppRouter), value, '/fornecedores/999?editar=true');
  assert.doesNotMatch(html, /Editar fornecedor/);
  assert.doesNotMatch(html, /Cadastrar Fornecedor/);
});

test('unintegrated operational routes do not render mock data as real records', () => {
  const value = contextState({ activeWorkSite: site(4), activeWorkSiteId: 4 });
  for (const path of ['/boletim-pagamento', '/autorizacoes-excepcionais', '/recebimento-material', '/notificacoes', '/historico']) {
    const html = renderWithContext(React.createElement(api.AppRouter), value, path);
    assert.match(html, /Integração por obra pendente/);
    assert.match(html, /A API atual não disponibiliza/);
    assert.doesNotMatch(html, /TechClean|Vigilância Suprema|Carlos Souza|Facilities Total/);
  }
});

test('suppliers mount verified-link consultation while only RN18 pagination remains pending', () => {
  const value = contextState({ activeWorkSite: site(4), activeWorkSiteId: 4 });
  const html = renderWithContext(React.createElement(api.AppRouter), value, '/fornecedores');
  assert.match(html, /Os fornecedores são vinculados a esta obra por meio de solicitações/);
  assert.match(html, /Nova solicitação/);
  assert.doesNotMatch(html, /Cadastrar fornecedor/);
  assert.doesNotMatch(html, /Novo Fornecedor/);
  assert.doesNotMatch(html, /paginação de fornecedores únicos por obra aguarda suporte/);
  assert.doesNotMatch(html, /A listagem por obra está indisponível/);
});


for (const query of ['obraId=abc', 'obraId=', 'obraId=0', 'obraId=-1', 'obraId=1.2', 'obraId=1e3', 'obraId=1&obraId=2']) {
  test('F5 router: invalid supplier scope ' + query + ' blocks before mounting a resource', () => {
    const value = contextState({ activeWorkSite: site(4), activeWorkSiteId: 4 });
    const html = renderWithContext(React.createElement(api.AppRouter), value, '/fornecedores/10?' + query);
    assert.match(html, /Contexto de obra inválido/);
    assert.match(html, /Navegação estrutural/);
    assert.doesNotMatch(html, /Voltar para uma consulta segura/);
    assert.doesNotMatch(html, /Carregando dados do fornecedor/);
    assert.equal(value.activeWorkSiteId, 4);
  });
}
test('F5 router: a conflicting administrative query does not override the worksite route', () => {
  const value = contextState({ activeWorkSite: site(4), activeWorkSiteId: 4 });
  const html = renderWithContext(React.createElement(api.AppRouter), value, '/obras/6/documentos/analise?obraId=4');
  assert.match(html, /Contexto de obra inválido/);
  assert.doesNotMatch(html, /aria-label="Documentos da obra"/);
});


test('no-worksite state has the approved copy and no alternative selection controls', () => {
  const html = renderWithContext(React.createElement(api.WorkSiteBoundary, { operational: true, embedded: true, integrationReady: true, title: 'Documentos' }, 'must not mount'));
  assert.match(html, /Nenhuma obra selecionada/);
  assert.match(html, /Selecione uma obra no cabeçalho para visualizar as informações desta seção\./);
  assert.match(html, /role="status"/);
  assert.doesNotMatch(html, /<button|<select|<ul|must not mount/);
});

test('global supplier tab is accessible without a worksite, including during selection restoration', () => {
  for (const value of [contextState(), contextState({ initialized: false, loading: true })]) {
    const html = renderWithContext(React.createElement(api.AppRouter), value, '/fornecedores?aba=todos');
    assert.match(html, /Todos os fornecedores/);
    assert.match(html, /aria-labelledby="global-suppliers-title"/);
    assert.match(html, /Buscar por nome ou CNPJ/);
    assert.match(html, /Cadastrar fornecedor/);
    assert.doesNotMatch(html, /Nenhuma obra selecionada|Validando obra selecionada|Nova solicitação/);
    assert.equal(value.activeWorkSiteId, null);
  }
});

test('worksite supplier tab remains scoped but exposes the tab switch without selection', () => {
  const html = renderWithContext(React.createElement(api.AppRouter), contextState(), '/fornecedores');
  assert.match(html, /Nenhuma obra selecionada/);
  assert.match(html, /Todos os fornecedores/);
  assert.doesNotMatch(html, /aria-labelledby="global-suppliers-title"/);
});

test('global supplier registration does not mount operational sections or accept edit query parameters', () => {
  for (const value of [contextState(), contextState({ activeWorkSite: site(4), activeWorkSiteId: 4 })]) {
    const html = renderWithContext(React.createElement(api.AppRouter), value, '/fornecedores/999/cadastro?editar=true&supplierSection=workers');
    assert.match(html, /Carregando dados do fornecedor/);
    assert.match(html, /Todos os fornecedores/);
    assert.doesNotMatch(html, /Nenhuma obra selecionada|Fornecedor incompatível|Carregando seções|Editar fornecedor|Cadastrar Fornecedor|role="tablist"/);
  }
});

test('worksite changes preserve global supplier navigation while contextual details keep their guard', () => {
  assert.equal(api.workSiteChangeDestination('/fornecedores', '?aba=todos'), null);
  assert.equal(api.workSiteChangeDestination('/fornecedores/10/cadastro', ''), null);
  assert.equal(api.workSiteChangeDestination('/fornecedores/10', ''), '/dashboard');
});

test('supplier worksite tab still rejects an explicit context different from the header', () => {
  const value = contextState({ activeWorkSite: site(4), activeWorkSiteId: 4 });
  const html = renderWithContext(React.createElement(api.AppRouter), value, '/fornecedores?obraId=6');
  assert.match(html, /Obra diferente da seleção atual/);
  assert.match(html, /Todos os fornecedores/);
  assert.doesNotMatch(html, /Os fornecedores são vinculados a esta obra/);
  assert.equal(value.activeWorkSiteId, 4);
});
