import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const bundle=await build({stdin:{contents:"export * from '../api/company';export * from '../api/document';export * from './workSiteSummary';export * from './expiration';",resolveDir:fileURLToPath(new URL('../src/shared/domain/',import.meta.url))},bundle:true,platform:'node',format:'esm',write:false,define:{'import.meta.env.VITE_API_URL':'"https://api.test"'}});
const api=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const pending={missingOnboardingCount:0,missingRecurringCompanyCount:0,requiredWorkerCount:null,workersUpToDate:0};
const request=(id,workSiteId=4,fields={})=>({id,workSiteId,companyId:1,status:2,pending:null,...fields});
const document=(id,fields={})=>({id,companyId:1,workSiteId:4,supplyRequestId:5,documentTypeId:7,workerId:null,status:2,expirationDate:'2027-01-01',expirationDateForReview:null,...fields});
const checklist=(request,fields={})=>({supplyRequestId:request.id,workSiteId:request.workSiteId,companyId:request.companyId,onboardingItems:[],recurringCompanyItems:[],workers:[],...fields});
function install(t,{requests=[],documents=[],checklists=[],override}={}){
  const calls=[];
  t.mock.method(globalThis,'fetch',async(input,options)=>{
    const url=new URL(input);assert.equal(url.origin,'https://api.test');assert.equal(options.method,'GET');calls.push(url);
    options.signal?.throwIfAborted();const custom=await override?.(url);if(custom!==undefined)return custom instanceof Response ? custom : Response.json(custom);
    const path=url.pathname.toLowerCase(),q=new Map([...url.searchParams].map(([k,v])=>[k.toLowerCase(),v]));
    function page(items){const number=Number(q.get('pagenumber')??1),size=Number(q.get('pagesize')??5);return Response.json({items:items.slice((number-1)*size,number*size),totalCount:items.length,totalPages:Math.ceil(items.length/size),currentPage:number,pageSize:size});}
    if(path==='/api/supplyrequest')return page(requests.filter(item=>item.workSiteId===Number(q.get('worksiteid'))));
    const company=path.match(/^\/api\/company\/(\d+)$/);if(company)return Response.json({id:Number(company[1]),status:2,supplierType:3});
    if(path==='/api/document')return page(documents.filter(item=>q.has('worksiteid') ? item.workSiteId===Number(q.get('worksiteid')) : item.supplyRequestId===Number(q.get('supplyrequestid'))));
    const list=path.match(/^\/api\/document\/checklist\/(\d+)$/);if(list){const req=requests.find(item=>item.id===Number(list[1]));return Response.json(checklists.find(item=>item.supplyRequestId===req.id)??checklist(req));}
    const doc=path.match(/^\/api\/document\/(\d+)$/);if(doc)return Response.json(documents.find(item=>item.id===Number(doc[1])));
    assert.fail('Unexpected request '+url);
  });
  return calls;
}
const invalid=error=>error.kind==='invalid-response';

test('RN11: multiple open/in-progress/completed requests consolidate one company, with any proven pending prevailing',async t=>{
  install(t,{requests:[request(5,4,{status:1}),request(6,4,{pending:{...pending,missingRecurringCompanyCount:1}}),request(7,4,{status:3})]});
  const companies=await api.getWorkSiteCompanies(4);assert.equal(companies.length,1);assert.equal(companies[0].requests.length,3);assert.equal(api.supplierCompliance(companies[0].requests),'pending');
});
test('RN11: same supplier in A and B has isolated classifications across context changes',async t=>{
  const calls=install(t,{requests:[request(5,4,{pending:{...pending,missingOnboardingCount:1}}),request(9,6)]});
  const [a,b]=await Promise.all([api.getWorkSiteCompanies(4),api.getWorkSiteCompanies(6)]);assert.equal(a[0].company.id,b[0].company.id);assert.equal(api.supplierCompliance(a[0].requests),'pending');assert.equal(api.supplierCompliance(b[0].requests),'undetermined');assert.equal(api.supplierCompliance((await api.getWorkSiteCompanies(4))[0].requests),'pending');assert.ok(calls.filter(url=>url.pathname==='/api/supplyrequest').every(url=>url.searchParams.has('workSiteId')));
});
test('RN11: cancelled-only request does not create supplier relationship or pending',async t=>{
  const calls=install(t,{requests:[request(5,4,{status:4,pending:{...pending,missingOnboardingCount:3}})]});assert.deepEqual(await api.getWorkSiteCompanies(4),[]);assert.ok(!calls.some(url=>url.pathname.startsWith('/api/company/')));
});
test('RN11: rejected required document has a proven pending counter; registration Eligible does not override it',async t=>{
  install(t,{requests:[request(5,4,{pending:{...pending,missingOnboardingCount:1}})],documents:[document(100,{status:3})]});
  const [companies,docs]=await Promise.all([api.getWorkSiteCompanies(4),api.getDocumentsForWorkSite(4)]);assert.equal(docs[0].status,3);assert.equal(companies[0].company.status,2);assert.equal(api.supplierCompliance(companies[0].requests),'pending');
});
test('RN11: a rejected optional document alone cannot establish a required pending',async t=>{
  install(t,{requests:[request(5)],documents:[document(100,{status:3})]});const company=(await api.getWorkSiteCompanies(4))[0];await api.getDocumentsForWorkSite(4);assert.equal(api.supplierCompliance(company.requests),'undetermined');
});
test('RN11: individual worker deficit is pending; worker document identity is preserved',async t=>{
  const req=request(5,4,{pending:{...pending,requiredWorkerCount:2,workersUpToDate:1}});install(t,{requests:[req],documents:[document(100,{workerId:20})],checklists:[checklist(req,{workers:[{workerId:20,onboardingItems:[],items:[{documentTypeId:7,documentId:100}]}]})]});
  const docs=await api.getDocumentsForWorkSite(4);assert.equal(docs[0].workerId,20);assert.equal(api.supplierCompliance((await api.getWorkSiteCompanies(4))[0].requests),'pending');
});
test('RN11: empty current checklist and no pending still do not prove historical Regular',async t=>{
  install(t,{requests:[request(5)]});assert.deepEqual(await api.getDocumentsForWorkSite(4),[]);assert.equal(api.supplierCompliance((await api.getWorkSiteCompanies(4))[0].requests),'undetermined');
});
test('RN11/RN13: incomplete checklist fails evidence loading without assuming satisfaction',async t=>{
  install(t,{requests:[request(5)],checklists:[{supplyRequestId:5,workSiteId:4,companyId:1}]});await assert.rejects(api.getDocumentsForWorkSite(4),invalid);
});
test('RN11/RN13: inconsistent pagination cannot produce a compliance or expiration dataset',async t=>{
  install(t,{override:url=>url.pathname==='/api/supplyrequest' ? {items:[],totalCount:2,totalPages:1,currentPage:1,pageSize:5} : undefined});await assert.rejects(api.getWorkSiteCompanies(4),invalid);await assert.rejects(api.getDocumentsForWorkSite(4),invalid);
});
test('RN11/RN13: cross-worksite request from API fails before evaluating presumed evidence',async t=>{
  install(t,{override:url=>url.pathname==='/api/supplyrequest' ? {items:[request(9,6)],totalCount:1,totalPages:1,currentPage:1,pageSize:50} : undefined});await assert.rejects(api.getWorkSiteCompanies(4),invalid);
});
test('RN11/RN13: one explicitly reused document remains one identity per worksite',async t=>{
  const a=request(5),b=request(9,6),shared=document(100,{workSiteId:null,supplyRequestId:null});const link={onboardingItems:[{documentTypeId:7,documentId:100}]};
  install(t,{requests:[a,b],documents:[shared],checklists:[checklist(a,link),checklist(b,link)]});
  const docsA=await api.getDocumentsForWorkSite(4),docsB=await api.getDocumentsForWorkSite(6);assert.deepEqual(docsA.map(item=>item.id),[100]);assert.deepEqual(docsB.map(item=>item.id),[100]);assert.equal(api.assessExpiration(docsA[0]).state,'unverified');assert.equal(api.supplierCompliance([a]),'undetermined');
});
test('RN13: context change never includes another worksite exclusive expiration candidate',async t=>{
  install(t,{documents:[document(100,{supplyRequestId:null}),document(200,{workSiteId:6,supplyRequestId:null,expirationDate:'2020-01-01'})]});assert.deepEqual((await api.getDocumentsForWorkSite(4)).map(item=>item.id),[100]);assert.deepEqual((await api.getDocumentsForWorkSite(6)).map(item=>item.id),[200]);
});
test('RN13: API failure does not yield an empty list of valid documents',async t=>{
  install(t,{override:url=>url.pathname==='/api/Document' ? Response.json({message:'indisponível'},{status:500}) : undefined});await assert.rejects(api.getDocumentsForWorkSite(4),error=>error.kind==='http'&&error.status===500);
});
for(const [label,date]of [['future','2027-01-01'],['past','2020-01-01'],['today','2026-11-24']])test(`RN13: ${label} date remains unverified until its authoritative source is defined`,()=>assert.equal(api.assessExpiration(document(100,{expirationDate:date})).state,'unverified'));
