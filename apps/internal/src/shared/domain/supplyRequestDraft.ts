import ApiError from '../api/ApiError';
import { assertPositiveId } from '../api/queryIntegrity';
import type { DocumentOptions, SupplyRequestCreateRequest } from '../types/supplyRequest';
import { validDateOnly } from "./expiration";

export function validateSupplyRequestDraft(payload: SupplyRequestCreateRequest, options: DocumentOptions): SupplyRequestCreateRequest {
  assertPositiveId(payload.workSiteId, 'obra');
  assertPositiveId(payload.companyId, 'fornecedor');
  if (![1, 2].includes(payload.supplierType) || options.companyId !== payload.companyId || options.supplierType !== payload.supplierType) throw new ApiError('invalid-response', 'Revalide o fornecedor e o tipo de fornecimento.');
  if (payload.requiredWorkerCount != null && (!Number.isSafeInteger(payload.requiredWorkerCount) || payload.requiredWorkerCount < 0)) throw new ApiError('invalid-response', 'Quantidade de trabalhadores inválida.');
  const ids = new Set([...options.companyOnboarding, ...options.companyRecurring, ...options.workerOnboarding, ...options.workerRecurring].map(item => item.documentTypeId));
  if (payload.requiredDocumentTypeIds.some(id => !Number.isSafeInteger(id) || id <= 0 || !ids.has(id))) throw new ApiError('invalid-response', 'As exigências selecionadas não pertencem às opções revalidadas.');
  const periodError = getSupplyRequestPeriodError(
    payload.supplierType,
    payload.startDate,
    payload.endDate,
  );

  if (periodError) {
    throw new ApiError(
      "invalid-response",
      periodError,
    );
  }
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

export function getSupplyRequestPeriodError(
  supplierType: number,
  startDate?: string | null,
  endDate?: string | null,
): string | null {
  if (supplierType !== 2) {
    return startDate || endDate
      ? "O período se aplica somente às solicitações de mão de obra."
      : null;
  }

  if (!startDate || !endDate) {
    return "Informe a data inicial e a data final da prestação de serviço.";
  }

  if (
    !validDateOnly(startDate) ||
    !validDateOnly(endDate) ||
    startDate.startsWith("0000-") ||
    endDate.startsWith("0000-")
  ) {
    return "Informe datas válidas.";
  }

  if (endDate < startDate) {
    return "A data final não pode ser anterior à data inicial.";
  }

  return null;
}

export function formatSupplyRequestPeriod(
  startDate?: string | null,
  endDate?: string | null,
): string {
  if (
    !startDate ||
    !endDate ||
    !validDateOnly(startDate) ||
    !validDateOnly(endDate)
  ) {
    return "Não informado";
  }

  const format = (date: string) =>
    date.split("-").reverse().join("/");

  return `${format(startDate)} a ${format(endDate)}`;
}