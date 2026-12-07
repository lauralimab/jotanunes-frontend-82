import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const bundle = await build({
  stdin: { contents: "export * from './workSiteImages'; export * from './workSiteSuppliers';", resolveDir: fileURLToPath(new URL('../src/shared/api/', import.meta.url)) },
  bundle: true, platform: 'node', format: 'esm', write: false,
  define: { 'import.meta.env.VITE_API_URL': '"https://api.test"' },
});
const api = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const png = new File([Uint8Array.from([137,80,78,71,13,10,26,10])], 'obra.png', {type:'image/png'});
const query = {workSiteId:2,pageNumber:1,pageSize:2,orderBy:1,orderDirection:1};
const page = {items:[{id:10},{id:20}],currentPage:1,pageSize:2,totalPages:2,totalCount:3};
const invalid = error => error.kind === 'invalid-response';

test('images: adapter resolves the API image path and falls back to null without one', () => {
  assert.equal(api.workSiteImages.available,true);
  assert.equal(api.workSiteImages.resolve({id:2,name:'Obra'}),null);
  assert.equal(api.workSiteImages.resolve({id:2,name:'Obra',imageUrl:null}),null);
  assert.deepEqual(api.workSiteImages.resolve({id:2,name:'Obra',imageUrl:'/api/WorkSite/2/image?v=abc'}),{url:'https://api.test/api/WorkSite/2/image?v=abc'});
});
test('images: persist uses PUT/DELETE on the image route and skips unchanged drafts', async t => {
  const calls = [];
  t.mock.method(globalThis,'fetch',async(url,options)=>{calls.push({url,method:options.method,body:options.body});return new Response(JSON.stringify({id:2,name:'Obra'}),{status:200});});
  assert.equal(await api.workSiteImages.persist(2,{kind:'unchanged'}),null);
  assert.deepEqual(await api.workSiteImages.persist(2,{kind:'selected',preview:{file:png,url:'blob:test'}}),{id:2,name:'Obra'});
  await api.workSiteImages.persist(2,{kind:'removed'});
  assert.deepEqual(calls.map(call=>[call.url,call.method]),[['https://api.test/api/worksite/2/image','PUT'],['https://api.test/api/worksite/2/image','DELETE']]);
  assert.ok(calls[0].body instanceof FormData);
  assert.equal(calls[0].body.get('image').name,'obra.png');
});
test('images: JPEG, PNG and WebP signatures match their declared types', async()=>{
  await api.validateWorkSiteImageFile(png);
  await api.validateWorkSiteImageFile(new File([Uint8Array.from([255,216,255,0])],'obra.jpg',{type:'image/jpeg'}));
  await api.validateWorkSiteImageFile(new File(['RIFF0000WEBP'],'obra.webp',{type:'image/webp'}));
});
for (const [label,file] of [
  ['SVG',new File(['<svg/>'],'obra.svg',{type:'image/svg+xml'})],
  ['empty',new File([],'obra.png',{type:'image/png'})],
  ['oversized',new File([new Uint8Array(5*1024*1024+1)],'obra.png',{type:'image/png'})],
  ['wrong signature',new File(['not a PNG'],'obra.png',{type:'image/png'})],
]) test('images: rejects '+label,()=>assert.rejects(api.validateWorkSiteImageFile(file)));
test('images: decode success returns a local preview without uploading',async t=>{
  t.mock.method(globalThis.URL,'createObjectURL',()=> 'blob:preview');
  globalThis.Image=class {async decode(){}};
  t.after(()=>delete globalThis.Image);
  const preview = await api.createWorkSiteImagePreview(png);
  assert.equal(preview.file,png);assert.equal(preview.url,'blob:preview');
});
test('images: decode failure releases the preview URL',async t=>{
  const released=[];
  t.mock.method(globalThis.URL,'createObjectURL',()=> 'blob:invalid');
  t.mock.method(globalThis.URL,'revokeObjectURL',url=>released.push(url));
  globalThis.Image=class {async decode(){throw Error('corrupt image');}};
  t.after(()=>delete globalThis.Image);
  await assert.rejects(api.createWorkSiteImagePreview(png),/abrir essa imagem/);
  assert.deepEqual(released,['blob:invalid']);
});
test('RN18: default adapter fails explicitly without any global fallback',async t=>{
  let requests=0;t.mock.method(globalThis,'fetch',async()=>{requests++;throw Error('Unexpected API');});
  assert.equal(api.workSiteSuppliers.available,false);
  await assert.rejects(api.workSiteSuppliers.list(query),error=>error.kind==='configuration');
  assert.equal(requests,0);
});
test('RN18: forwards scope, filters, sort and cancellation; preserves real page and totals',async()=>{
  const controller=new AbortController();let received;
  const adapter=api.createWorkSiteSupplierAdapter(async(q,signal)=>{received={q,signal};return page;});
  const filters={...query,corporateName:'Empresa',cnpj:'123',status:2,supplierType:3,orderBy:4,orderDirection:2};
  assert.equal(adapter.available,true);assert.equal(await adapter.list(filters,controller.signal),page);
  assert.deepEqual(received,{q:filters,signal:controller.signal});
});
for(const [label,change] of [
  ['incomplete items',{items:[{id:10}]}], ['duplicate company',{items:[{id:10},{id:10}]}],
  ['wrong page',{currentPage:2}], ['inconsistent total',{totalCount:6}],
  ['wrong page size',{pageSize:3,totalPages:1,totalCount:2}], ['missing items',{items:null}],
]) test('RN18: rejects '+label+' with one request and no retries',async()=>{
  let count=0;const adapter=api.createWorkSiteSupplierAdapter(async()=>{count++;return {...page,...change};});
  await assert.rejects(adapter.list(query),invalid);assert.equal(count,1);
});
test('RN18: preserves a valid last page without deriving a local total',async()=>{
  const last={...page,items:[{id:30}],currentPage:2};
  assert.equal(await api.createWorkSiteSupplierAdapter(async()=>last).list({...query,pageNumber:2}),last);
});
test('RN18: accepts real empty page but rejects a requested page beyond the last',async()=>{
  const empty={items:[],currentPage:0,pageSize:2,totalPages:0,totalCount:0};
  assert.equal(await api.createWorkSiteSupplierAdapter(async()=>empty).list(query),empty);
  await assert.rejects(api.createWorkSiteSupplierAdapter(async()=>({...empty,items:null})).list(query),invalid);
  await assert.rejects(api.createWorkSiteSupplierAdapter(async()=>({...page,items:[],currentPage:3})).list({...query,pageNumber:3}),invalid);
});
test('RN18: cancellation before and after transport prevents stale publication',async()=>{
  const before=new AbortController();before.abort();let count=0;
  const adapter=api.createWorkSiteSupplierAdapter(async()=>{count++;return page;});
  await assert.rejects(adapter.list(query,before.signal),{name:'AbortError'});assert.equal(count,0);
  const after=new AbortController();
  await assert.rejects(api.createWorkSiteSupplierAdapter(async()=>{after.abort();return page;}).list(query,after.signal),{name:'AbortError'});
});
test('RN18: rejects invalid query before invoking transport',async()=>{
  let count=0;const adapter=api.createWorkSiteSupplierAdapter(async()=>{count++;return page;});
  for(const change of [{workSiteId:0},{pageNumber:-1},{pageSize:0},{orderBy:5},{orderDirection:0}]) await assert.rejects(adapter.list({...query,...change}));
  assert.equal(count,0);
});
test('RN18: transport error is propagated without retry or global request',async()=>{
  const failure=new Error('Scoped endpoint failed');let count=0;
  await assert.rejects(api.createWorkSiteSupplierAdapter(async()=>{count++;throw failure;}).list(query),error=>error===failure);
  assert.equal(count,1);
});
