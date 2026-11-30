import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const bundle=await build({entryPoints:[fileURLToPath(new URL('../src/app/workSite/documentReturnPath.ts',import.meta.url))],bundle:true,platform:'node',format:'esm',write:false});
const {documentReturnPath}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const base={search:'Folha & FGTS',page:3,sort:'status',order:'desc'};
test('document breadcrumb returns to administrative worksite with exact filters, not global selection',()=>{
  const url=new URL(documentReturnPath({...base,workSiteId:2}),'https://portal.test');
  assert.equal(url.pathname,'/obras/2');assert.equal(url.searchParams.get('documentSearch'),base.search);
  assert.equal(url.searchParams.get('documentPage'),'3');assert.equal(url.searchParams.get('documentOrder'),'desc');assert.equal(url.searchParams.get('documentSort'),'status');
});
for(const workSiteId of [undefined,2])test('document breadcrumb restores supplier scope '+workSiteId,()=>{
  const url=new URL(documentReturnPath({...base,workSiteId,companyId:10}),'https://portal.test');
  assert.equal(url.pathname,workSiteId?'/obras/2/fornecedores/10':'/fornecedores/10');
  assert.equal(url.searchParams.get('supplierSection'),'documents');assert.equal(url.searchParams.get('documentSearch'),base.search);
});
for(const section of ['requests','workers','users'])test('document breadcrumb retains supplier tab '+section,()=>assert.equal(new URL(documentReturnPath({...base,companyId:10,section}),'https://portal.test').searchParams.get('supplierSection'),section));
test('invalid supplier never becomes a contextual return route',()=>assert.equal(documentReturnPath({...base,companyId:10,invalidCompany:true,workSiteId:2}),'/fornecedores'));
for(const [origin,path] of [[null,'/documentos/analise'],['dashboard','/dashboard'],['vencimentos','/vencimentos'],['https://untrusted.test','/documentos/analise']])test('document return origin is explicit and allowlisted: '+origin,()=>assert.equal(documentReturnPath({...base,origin}),path));
test('supplier context takes precedence over unrelated origin',()=>assert.ok(documentReturnPath({...base,companyId:10,origin:'dashboard'}).startsWith('/fornecedores/10?')));
