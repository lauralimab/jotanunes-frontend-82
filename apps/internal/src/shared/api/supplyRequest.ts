import type {
  DocumentOptions,
  SupplierType,
  SupplyRequestCreateRequest,
  SupplyRequestDocumentsUpdateRequest,
  SupplyRequestFilters,
  SupplyRequestPage,
  SupplyRequest,
  WorkSiteSupplyRequestFilters,
  AllWorkSiteSupplyRequestFilters,
} from "../types/supplyRequest";
import ApiError from './ApiError';
import { SupplyRequestStatuses } from '../types/supplyRequest';
import { assertPositiveId, loadAllPages, validatePage } from './queryIntegrity';

import {
  jsonRequest,
  requestApi,
} from "./client";

const base =
  "/api/supplyrequest";

  export function getSupplyRequests(
  filters: SupplyRequestFilters = {},
  signal?: AbortSignal,
): Promise<SupplyRequestPage> {
  const query =
    new URLSearchParams();

  for (
    const [key, value]
    of Object.entries(filters)
  ) {
    if (
      value !== undefined &&
      value !== null
    ) {
      query.set(
        key,
        String(value),
      );
    }
  }

  const search =
    query.toString();

  return requestApi<SupplyRequestPage>(
    search
      ? `${base}?${search}`
      : base,
    "Não foi possível carregar as solicitações.",
    {
      method: "GET",
      signal,
    },
  );
}

/** One server page of requests; totals refer to requests, never to unique suppliers. */
export async function getWorkSiteSupplyRequestsPage(
  workSiteId: number,
  filters: WorkSiteSupplyRequestFilters = {},
  signal?: AbortSignal,
): Promise<SupplyRequestPage> {
  assertPositiveId(workSiteId, 'obra');
  const pageNumber = filters.pageNumber ?? 1;
  const pageSize = filters.pageSize ?? 50;
  assertPositiveId(pageNumber, 'página');
  assertPositiveId(pageSize, 'tamanho da página');
  if (filters.companyId !== undefined) assertPositiveId(filters.companyId, 'fornecedor');
  signal?.throwIfAborted();
  const page = await getSupplyRequests({ ...filters, workSiteId, pageNumber, pageSize }, signal);
  signal?.throwIfAborted();
  validatePage(page, pageNumber, 'solicitações da obra');
  for (const request of page.items ?? []) {
    if (request.workSiteId !== workSiteId || !Number.isSafeInteger(request.companyId) || request.companyId <= 0 ||
      ![1, 2, 3, 4].includes(request.status) ||
      (filters.companyId !== undefined && request.companyId !== filters.companyId) ||
      (filters.status !== undefined && request.status !== filters.status) ||
      (filters.supplierType !== undefined && request.supplierType !== filters.supplierType)) {
      throw new ApiError('invalid-response', 'A API retornou uma solicitação sem vínculo confirmado com a obra ou com os filtros informados.');
    }
  }
  return { ...page, items: page.items ?? [] };
}

/** Complete verified request set, or an integrity error; no unfiltered fallback. */
export function getAllWorkSiteSupplyRequests(
  workSiteId: number,
  filters: AllWorkSiteSupplyRequestFilters = {},
  signal?: AbortSignal,
): Promise<SupplyRequest[]> {
  return loadAllPages(
    (pageNumber, pageSize) => getWorkSiteSupplyRequestsPage(workSiteId, { ...filters, pageNumber, pageSize }, signal),
    'solicitações da obra', signal, filters.pageSize ?? 50,
  );
}

/** RN05 uses the domain enum, independently of company status or display descriptions. */
export function isNonCancelledSupplyRequest(request: SupplyRequest): boolean {
  if (request.status === SupplyRequestStatuses.Cancelled) return false;
  if ([SupplyRequestStatuses.Open, SupplyRequestStatuses.InProgress, SupplyRequestStatuses.Completed].some(status => status === request.status)) return true;
  throw new ApiError('invalid-response', 'Status da solicitação não reconhecido pelo contrato disponível.');
}

export async function updateWorkSiteRequestDocuments(workSiteId: number, companyId: number, requestId: number, documentTypeIds: number[]) {
  assertPositiveId(workSiteId, 'obra');
  assertPositiveId(companyId, 'fornecedor');
  assertPositiveId(requestId, 'solicitação');
  const request = await requestApi<SupplyRequest>(`${base}/${requestId}`, 'Não foi possível revalidar a solicitação.', { method: 'GET' });
  if (!request || request.id !== requestId || request.workSiteId !== workSiteId || request.companyId !== companyId || ![1, 2].includes(request.status)) throw new ApiError('invalid-response', 'A solicitação foi encerrada ou não pertence ao contexto informado.');
  const options = await getSupplyRequestDocumentOptionsById(requestId);
  const allowed = new Set([...options.companyOnboarding, ...options.companyRecurring, ...options.workerOnboarding, ...options.workerRecurring].map(item => item.documentTypeId));
  if (options.supplyRequestId !== requestId || options.companyId !== companyId || documentTypeIds.some(id => !allowed.has(id))) throw new ApiError('invalid-response', 'Revalide as exigências documentais da solicitação.');
  return updateSupplyRequestDocuments(requestId, { documentTypeIds: [...new Set(documentTypeIds)] });
}

export function getSupplyRequestDocumentOptions(
  companyId: number,
  supplierType: SupplierType,
  signal?: AbortSignal,
): Promise<DocumentOptions> {
  const query =
    new URLSearchParams({
      companyId:
        String(companyId),

      supplierType:
        String(supplierType),
    });

  return requestApi<DocumentOptions>(
    `${base}/document-options?${query.toString()}`,
    "Não foi possível carregar os documentos disponíveis.",
    {
      method: "GET", signal,
    },
  );
}

export function getSupplyRequestDocumentOptionsById(
  supplyRequestId: number,
  signal?: AbortSignal,
): Promise<DocumentOptions> {
  return requestApi<DocumentOptions>(
    `${base}/${supplyRequestId}/document-options`,
    "Não foi possível carregar os documentos da solicitação.",
    {
      method: "GET", signal,
    },
  );
}

export function createSupplyRequest(
  data: SupplyRequestCreateRequest,
) {
  return requestApi(
    base,
    "Não foi possível criar a solicitação.",
    jsonRequest(
      "POST",
      data,
    ),
  );
}

export function updateSupplyRequestDocuments(
  supplyRequestId: number,
  data: SupplyRequestDocumentsUpdateRequest,
) {
  return requestApi(
    `${base}/${supplyRequestId}/documents`,
    "Não foi possível atualizar os documentos exigidos.",
    jsonRequest(
      "PUT",
      data,
    ),
  );
}
