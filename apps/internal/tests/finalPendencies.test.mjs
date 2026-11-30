import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const bundle=await build({stdin:{contents:"export * from './workSiteSummary';export * from './expiration';",resolveDir:fileURLToPath(new URL('../src/shared/domain/',import.meta.url))},bundle:true,platform:'node',format:'esm',write:false});
const {supplierCompliance,assessExpiration}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const pending={missingOnboardingCount:0,missingRecurringCompanyCount:0,requiredWorkerCount:null,workersUpToDate:0};
for(const status of [1,2,3,4]) test(`RN11: status ${status}, no current pending, cannot prove Regular across all required periods`,()=>{
  assert.equal(supplierCompliance([{id:1,status,pending:null,companyStatus:2,analysis:{status:2,verdict:1}}]),'undetermined');
});
test('RN11: absent request set does not prove Regular',()=>assert.equal(supplierCompliance([]),'undetermined'));
for(const field of ['missingOnboardingCount','missingRecurringCompanyCount']) test(`RN11: proven ${field} is pending even with other unknown requests`,()=>{
  assert.equal(supplierCompliance([{id:1,status:1},{id:2,status:2,pending:{...pending,[field]:1}}]),'pending');
});
test('RN11: worker deficit proves pending independently from registration',()=>assert.equal(supplierCompliance([{id:1,status:2,pending:{...pending,requiredWorkerCount:2,workersUpToDate:1},companyStatus:2}]),'pending'));
test('RN11: cancelled or completed historical pending snapshot is not an active pending',()=>assert.equal(supplierCompliance([3,4].map(status=>({id:status,status,pending:{...pending,missingOnboardingCount:2}}))),'undetermined'));
test('RN11: current satisfied checklist and conforming automatic period alone are insufficient',()=>assert.equal(supplierCompliance([{id:1,status:2,pending:null,checklist:{periodStart:'2026-11-01',isSatisfied:true},reports:[{status:2,verdict:1,periodStart:'2026-11-01'}]}]),'undetermined'));
for(const status of [1,2,3]) test(`RN13: decision status ${status} and completed analysis cannot make a candidate authoritative`,()=>{
  assert.equal(assessExpiration({status,expirationDate:'2020-01-01',expirationDateForReview:null,reviewedAt:'2026-11-24T12:00:00Z',analysis:{status:2,verdict:1}}).state,'unverified');
});
test('RN13: review timestamp cannot resolve conflicting candidates',()=>assert.equal(assessExpiration({expirationDate:'2026-01-01',expirationDateForReview:'2027-01-01',expirationDateReviewedAt:'2026-11-24T12:00:00Z'}).state,'divergent'));
test('RN13: extracted proposal alone still requires an authoritative source',()=>assert.equal(assessExpiration({expirationDate:null,expirationDateForReview:'2027-01-01'}).state,'unverified'));
test('RN13: matching dates with a review timestamp still need a precedence contract',()=>assert.equal(assessExpiration({expirationDate:'2027-01-01',expirationDateForReview:'2027-01-01',expirationDateReviewedAt:'2026-11-24T12:00:00Z'}).state,'unverified'));
test('RN13: review metadata alone is not an expiration date',()=>assert.equal(assessExpiration({expirationDate:null,expirationDateForReview:null,reviewedAt:'2026-11-24T12:00:00Z',expirationDateReviewedAt:'2026-11-24T12:00:00Z'}).state,'missing'));
