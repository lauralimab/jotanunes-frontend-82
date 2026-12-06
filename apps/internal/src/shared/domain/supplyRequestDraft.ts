import ApiError from '../api/ApiError';
import { assertPositiveId } from '../api/queryIntegrity';
import type { DocumentOptions, SupplyRequestCreateRequest } from '../types/supplyRequest';

export function validateSupplyRequestDraft(payload: SupplyRequestCreateRequest, options: DocumentOptions): SupplyRequestCreateRequest {
  assertPositiveId(payload.workSiteId, 'obra');
  assertPositiveId(payload.companyId, 'fornecedor');
  if (![1, 2].includes(payload.supplierType) || options.companyId !== payload.companyId || options.supplierType !== payload.supplierType) throw new ApiError('invalid-response', 'Revalide o fornecedor e o tipo de fornecimento.');
  if (payload.requiredWorkerCount != null && (!Number.isSafeInteger(payload.requiredWorkerCount) || payload.requiredWorkerCount < 0)) throw new ApiError('invalid-response', 'Quantidade de trabalhadores inválida.');
  const ids = new Set([...options.companyOnboarding, ...options.companyRecurring, ...options.workerOnboarding, ...options.workerRecurring].map(item => item.documentTypeId));
  if (payload.requiredDocumentTypeIds.some(id => !Number.isSafeInteger(id) || id <= 0 || !ids.has(id))) throw new ApiError('invalid-response', 'As exigências selecionadas não pertencem às opções revalidadas.');
  return { ...payload, requiredDocumentTypeIds: [...new Set(payload.requiredDocumentTypeIds)] };
}
export function getInitialDocumentSelection(
  options: DocumentOptions,
): Set<number> {
  const allItems = [
    ...options.companyOnboarding,
    ...options.companyRecurring,
    ...options.workerOnboarding,
    ...options.workerRecurring,
  ];

  return new Set(
    allItems
      .filter((item) => !item.isConditional)
      .map((item) => item.documentTypeId),
  );
}