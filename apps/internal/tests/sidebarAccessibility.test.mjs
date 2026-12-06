import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const bundle = await build({ entryPoints: [fileURLToPath(new URL('../src/app/layouts/Sidebar.tsx', import.meta.url))], bundle: true, write: false, format: 'cjs', platform: 'node', jsx: 'automatic', external: ['react'], loader: { '.png': 'dataurl' } });
const module = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(createRequire(import.meta.url), module, module.exports);
const Sidebar = module.exports.default;
const routes = [
  ['admin-dashboard', 'Dashboard', '/dashboard'],
  ['worksites', 'Obras', '/obras'],
  ['admin-suppliers', 'Fornecedores', '/fornecedores'],
  ['document-types', 'Tipos de documentos', '/tipos-documentos'],
  ['document-analysis', 'Análise de Documentos', '/documentos/analise'],
  ['expirations', 'Vencimentos', '/vencimentos'],
];
function render(props = {}) { return renderToStaticMarkup(React.createElement(Sidebar, { screen: 'admin-dashboard', onNav: () => { }, onLogout: () => { }, onClose: () => { }, onToggleCollapsed: () => { }, open: false, collapsed: false, ...props })); }
function links(html) { return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)]; }
test('F7: navigation is six native links in visual order with real destinations', () => {
  const items = links(render()); assert.equal(items.length, 6);
  routes.forEach(([, label, href], index) => { assert.ok(items[index][1].includes(`href="${href}"`)); assert.ok(items[index][1].includes(`aria-label="${label}"`)); assert.ok(!items[index][1].includes('tabindex')); assert.ok(!items[index][2].includes('<button')); });
});
for (const [screen, label] of routes) test(`F7: active ${label} is identified by aria-current=page`, () => {
  const items = links(render({ screen })); assert.equal(items.filter(item => item[1].includes('aria-current="page"')).length, 1); assert.ok(items.find(item => item[1].includes('aria-current="page"'))[1].includes(`aria-label="${label}"`));
});
test('F7: collapsed navigation keeps accessible names and tooltips', () => {
  const html = render({ collapsed: true }); assert.ok(html.includes('app-sidebar collapsed')); const items = links(html); routes.forEach(([, label], index) => { assert.ok(items[index][1].includes(`aria-label="${label}"`)); assert.ok(items[index][1].includes(`title="${label}"`)); });
});
test('F7: actions remain native buttons, without emulated keyboard roles', () => {
  const html = render(); const buttons = [...html.matchAll(/<button\b([^>]*)>/g)]; assert.equal(buttons.length, 2); assert.ok(buttons.every(item => item[1].includes('type="button"'))); assert.ok(html.includes('aria-label="Navegação principal"')); assert.ok(!html.includes('role="button"'));
});
test('F7: unknown route does not announce a false active link', () => assert.equal(links(render({ screen: null })).filter(item => item[1].includes('aria-current')).length, 0));
