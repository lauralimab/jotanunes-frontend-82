import ApiError from '../api/ApiError';
import type { Document } from '../types/document';
import type { SupplyRequest } from '../types/supplyRequest';

export function requestHasPending(request: SupplyRequest): boolean | null {
  if (request.status === 3 || request.status === 4) return false;
  const pending = request.pending;
  if (pending === null) return false;
  if (!pending) return null;
  const counts = [pending.missingOnboardingCount, pending.missingRecurringCompanyCount, pending.workersUpToDate];
  if (counts.some(value => !Number.isSafeInteger(value) || value < 0) ||
    (pending.requiredWorkerCount !== null && (!Number.isSafeInteger(pending.requiredWorkerCount) || pending.requiredWorkerCount < 0))) return null;
  return pending.missingOnboardingCount > 0 || pending.missingRecurringCompanyCount > 0 ||
    (pending.requiredWorkerCount !== null && pending.workersUpToDate < pending.requiredWorkerCount);
}

export function summarizeRequests(requests: SupplyRequest[]) {
  const unique = [...new Map(requests.map(request => [request.id, request])).values()];
  if (unique.some(request => ![1, 2, 3, 4].includes(request.status))) throw new ApiError('invalid-response', 'Situação de solicitação desconhecida.');
  if (unique.some(request => requestHasPending(request) === null)) throw new ApiError('invalid-response', 'A API não informou as pendências necessárias para os indicadores.');
  return { pendingRequests: unique.filter(request => requestHasPending(request)), inProgressRequestsCount: unique.filter(request => request.status === 2).length };
}

export function summarizeDocuments(documents: Document[]) {
  const unique = [...new Map(documents.map(document => [document.id, document])).values()];
  if (unique.some(document => ![1, 2, 3].includes(document.status))) throw new ApiError('invalid-response', 'Situação documental desconhecida.');
  return { pending: unique.filter(document => document.status === 1).length, rejected: unique.filter(document => document.status === 3).length };
}

/** A current checklist or automated verdict cannot prove compliance over every required period. */
export function supplierCompliance(requests: SupplyRequest[]): 'pending' | 'undetermined' {
  return requests.some(request => requestHasPending(request) === true) ? 'pending' : 'undetermined';
}
