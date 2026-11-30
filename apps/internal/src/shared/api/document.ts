
import type {
  Document,
  DocumentListFilters,
  DocumentPageResponse,
  DocumentRecord,
  DocumentAnalysisResult,
  DocumentOrderByCode,
  OrderDirectionCode,
} from "../types/document";

import { requestApi, jsonRequest } from "./client";
import ApiError from "./ApiError";
import { getAllWorkSiteSupplyRequests } from "./supplyRequest";
import { assertPositiveId, loadAllPages } from "./queryIntegrity";
import type { SupplyRequest } from "../types/supplyRequest";
import type { ChecklistDocumentItem, ComplianceChecklist } from "../types/compliance";
import type { DocumentScope } from '../types/workSiteRelationships';

const base = "/api/Document";
const PAGE_SIZE = 5;
const REQUEST_QUERY_CONCURRENCY = 5;
type DocumentOrder = { orderBy: DocumentOrderByCode; orderDirection: OrderDirectionCode };

/** Global supplier documents or the verified worksite/supplier intersection. */
export async function getDocumentsForScope(scope: DocumentScope, signal?: AbortSignal, order?: DocumentOrder): Promise<DocumentRecord[]> {
  if (scope.companyId !== undefined) assertPositiveId(scope.companyId, 'fornecedor');
  if (scope.workSiteId !== undefined) {
    assertPositiveId(scope.workSiteId, 'obra');
    const documents = await getDocumentsForWorkSite(scope.workSiteId, signal, order);
    signal?.throwIfAborted();
    return scope.companyId === undefined ? documents : documents.filter(document => document.companyId === scope.companyId);
  }
  assertPositiveId(scope.companyId!, 'fornecedor');
  return getDocumentsForCompany(scope.companyId!, signal, order);
}

/** Recheck applicability and the decision state immediately before a mutation. */
export async function decideDocumentInScope(scope: DocumentScope, id: number, decision: 'approve' | 'reject', reason?: string) {
  const document = (await getDocumentsForScope(scope)).find(item => item.id === id);
  if (!document || document.status !== 1) throw new ApiError('invalid-response', 'O documento não está pendente ou não pertence a este contexto. Atualize a consulta.');
  if (decision === 'reject' && !reason?.trim()) throw new ApiError('invalid-response', 'Informe o motivo da reprovação.');
  return decision === 'approve' ? approveDocument(id) : rejectDocument(id, reason!.trim());
}

function documentQuery(filters: DocumentListFilters): string {
  const names: Record<keyof DocumentListFilters, string> = {
    pageNumber: "PageNumber",
    pageSize: "PageSize",
    analysisStatus: "AnalysisStatus",
    analysisVerdict: "AnalysisVerdict",
    companyId: "CompanyId",
    workSiteId: "WorkSiteId",
    supplyRequestId: "SupplyRequestId",
    documentTypeId: "DocumentTypeId",
    workerId: "WorkerId",
    withoutSupplyRequest: "WithoutSupplyRequest",
    status: "Status",
    periodStart: "PeriodStart",
    periodEnd: "PeriodEnd",
    orderBy: "OrderBy",
    orderDirection: "OrderDirection",
  };
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(filters) as [keyof DocumentListFilters, DocumentListFilters[keyof DocumentListFilters]][]) {
    if (value !== undefined && value !== null) query.set(names[key], String(value));
  }

  return query.toString();
}

/** Returns a single server-paginated document page using the documented API filters. */
export function getDocumentsPage(
  filters: DocumentListFilters = {},
  signal?: AbortSignal,
): Promise<DocumentPageResponse> {
  const query = documentQuery(filters);
  return requestApi<DocumentPageResponse>(
    query ? `${base}?${query}` : base,
    "N\u00e3o foi poss\u00edvel listar os documentos.",
    { method: "GET", signal },
  );
}

/** Returns every document in the server-paginated list for a supplier. */
export async function getDocumentsForCompany(
  companyId: number,
  signal?: AbortSignal,
  order?: DocumentOrder,
): Promise<DocumentRecord[]> {
  if (!Number.isSafeInteger(companyId) || companyId <= 0) {
    throw new ApiError("invalid-response", "O identificador do fornecedor \u00e9 inv\u00e1lido.");
  }

  const documents = await loadAllPages<DocumentRecord>(
      (pageNumber, pageSize) => getDocumentsPage({ companyId, pageNumber, pageSize, ...order }, signal),
    "documentos do fornecedor",
    signal,
  );

  if (documents.some(document => document.companyId !== companyId)) {
    throw new ApiError("invalid-response", "A API retornou documentos sem v\u00ednculo confirmado com o fornecedor.");
  }

  return documents;
}

type ChecklistDocumentLink = {
  requestId: number;
  companyId: number;
  documentTypeId: number;
  workerId: number | null;
};

function invalidDocumentLink(): never {
  throw new ApiError("invalid-response", "A API retornou um vínculo documental incompleto ou incompatível com a obra.");
}

function checklistLinks(checklist: ComplianceChecklist, request: SupplyRequest): Map<number, ChecklistDocumentLink[]> {
  if (!checklist || checklist.supplyRequestId !== request.id || checklist.workSiteId !== request.workSiteId || checklist.companyId !== request.companyId) {
    invalidDocumentLink();
  }

  const links = new Map<number, ChecklistDocumentLink[]>();
  function addItems(items: ChecklistDocumentItem[] | null, workerId: number | null) {
    if (items === null) return;
    if (!Array.isArray(items)) invalidDocumentLink();
    for (const item of items) {
      if (!item || !Number.isSafeInteger(item.documentTypeId) || item.documentTypeId <= 0) invalidDocumentLink();
      if (item.documentId === null) continue;
      if (!Number.isSafeInteger(item.documentId) || item.documentId <= 0) invalidDocumentLink();
      const link = { requestId: request.id, companyId: request.companyId, documentTypeId: item.documentTypeId, workerId };
      links.set(item.documentId, [...(links.get(item.documentId) ?? []), link]);
    }
  }

  addItems(checklist.onboardingItems, null);
  addItems(checklist.recurringCompanyItems, null);
  if (checklist.workers !== null) {
    if (!Array.isArray(checklist.workers)) invalidDocumentLink();
    for (const worker of checklist.workers) {
      if (!worker || !Number.isSafeInteger(worker.workerId) || worker.workerId <= 0) invalidDocumentLink();
      addItems(worker.onboardingItems, worker.workerId);
      addItems(worker.items, worker.workerId);
    }
  }
  return links;
}

function matchesChecklistLink(document: DocumentRecord, link: ChecklistDocumentLink) {
  return document.companyId === link.companyId && document.documentTypeId === link.documentTypeId && document.workerId === link.workerId;
}

/** Returns direct documents, verified request documents and explicitly reused checklist documents. */
export async function getDocumentsForWorkSite(
  workSiteId: number,
  signal?: AbortSignal,
  order?: DocumentOrder,
): Promise<DocumentRecord[]> {
  if (!Number.isSafeInteger(workSiteId) || workSiteId <= 0) {
    throw new ApiError("invalid-response", "O identificador da obra \u00e9 inv\u00e1lido.");
  }

  const [directDocuments, workSiteRequests] = await Promise.all([
    loadAllPages<DocumentRecord>(
      (pageNumber, pageSize) => getDocumentsPage({ workSiteId, pageNumber, pageSize, ...order }, signal),
      "documentos da obra",
      signal,
    ),
    getAllWorkSiteSupplyRequests(workSiteId, { pageSize: PAGE_SIZE }, signal),
  ]);

  if (workSiteRequests.some(request => request.workSiteId !== workSiteId || !Number.isSafeInteger(request.companyId) || request.companyId <= 0)) {
    throw new ApiError("invalid-response", "A API retornou uma solicita\u00e7\u00e3o sem v\u00ednculo confirmado com a obra.");
  }

  const requestDocuments: { request: SupplyRequest; documents: DocumentRecord[] }[] = [];
  const reusedLinks = new Map<number, ChecklistDocumentLink[]>();
  for (let index = 0; index < workSiteRequests.length; index += REQUEST_QUERY_CONCURRENCY) {
    signal?.throwIfAborted();
    const batch = await Promise.all(workSiteRequests.slice(index, index + REQUEST_QUERY_CONCURRENCY).map(async request => {
      const documents = await loadAllPages<DocumentRecord>(
        (pageNumber, pageSize) => getDocumentsPage({ supplyRequestId: request.id, pageNumber, pageSize, ...order }, signal),
        "documentos da solicitação",
        signal,
      );
      signal?.throwIfAborted();
      const checklist = await requestApi<ComplianceChecklist>(
        `${base}/checklist/${request.id}`,
        "Não foi possível comprovar os documentos reutilizados nesta obra.",
        { method: "GET", signal },
      );
      signal?.throwIfAborted();
      return { request, documents, links: checklistLinks(checklist, request) };
    }));
    for (const { request, documents, links } of batch) {
      requestDocuments.push({ request, documents });
      for (const [id, references] of links) reusedLinks.set(id, [...(reusedLinks.get(id) ?? []), ...references]);
    }
  }

  // A checklist is evidence of reuse even when the original document belongs to another worksite/request.
  const documentsById = new Map<number, DocumentRecord>();
  const requestsById = new Map(workSiteRequests.map(request => [request.id, request]));
  function hasReuse(document: DocumentRecord, requestId?: number) {
    return (reusedLinks.get(document.id) ?? []).some(link =>
      (requestId === undefined || link.requestId === requestId) && matchesChecklistLink(document, link));
  }
  function add(document: DocumentRecord) {
    documentsById.set(document.id, documentsById.get(document.id) ?? document);
  }
  for (const document of directDocuments) {
    const request = document.supplyRequestId === null ? undefined : requestsById.get(document.supplyRequestId);
    const linkedRequest = document.workSiteId === null && request !== undefined && document.companyId === request.companyId;
    if (document.workSiteId !== workSiteId && !linkedRequest && !hasReuse(document)) invalidDocumentLink();
    add(document);
  }
  for (const { request, documents } of requestDocuments) {
    for (const document of documents) {
      const linkedRequest = document.supplyRequestId === request.id && document.companyId === request.companyId &&
        (document.workSiteId === null || document.workSiteId === workSiteId);
      if (!linkedRequest && !hasReuse(document, request.id)) invalidDocumentLink();
      add(document);
    }
  }

  const missingIds = [...reusedLinks.keys()].filter(id => !documentsById.has(id));
  for (let index = 0; index < missingIds.length; index += REQUEST_QUERY_CONCURRENCY) {
    signal?.throwIfAborted();
    const documents = await Promise.all(missingIds.slice(index, index + REQUEST_QUERY_CONCURRENCY).map(id => getDocumentById(id, signal)));
    signal?.throwIfAborted();
    documents.forEach((document, offset) => {
      if (!document || document.id !== missingIds[index + offset]) invalidDocumentLink();
      add(document);
    });
  }
  for (const [id, links] of reusedLinks) {
    const document = documentsById.get(id);
    if (!document || links.some(link => !matchesChecklistLink(document, link))) invalidDocumentLink();
  }
  signal?.throwIfAborted();
  return [...documentsById.values()];
}

export function getDocumentById(id: number, signal?: AbortSignal): Promise<Document> {
  return requestApi<Document>(
    `${base}/${id}`,
    "Não foi possível consultar o documento.",
    { method: "GET", signal }
  );
}

export async function getDocumentAnalysis(
  id: number, signal?: AbortSignal
): Promise<DocumentAnalysisResult> {
  assertPositiveId(id, 'documento');
  signal?.throwIfAborted();
  const analysis = await requestApi<DocumentAnalysisResult>(
    `${base}/${id}/analysis`,
    "Não foi possível carregar a análise automática.",
    { method: "GET", signal }
  );
  signal?.throwIfAborted();
  if (!analysis || analysis.documentId !== id) throw new ApiError('invalid-response', 'A análise retornada não corresponde ao documento solicitado.');
  return analysis;
}

export function approveDocument(id: number): Promise<void> {
  return requestApi<void>(
    `${base}/${id}/approve`,
    "Não foi possível aprovar o documento.",
    { method: "POST" },
    false
  );
}

export function rejectDocument(
  id: number,
  reason: string
): Promise<void> {
  return requestApi<void>(
    `${base}/${id}/reject`,
    "Não foi possível reprovar o documento.",
    jsonRequest("POST", { reason }),
    false
  );
}

export async function downloadDocument(
  id: number, signal?: AbortSignal
): Promise<Blob> {
  const apiUrl = import.meta.env.VITE_API_URL
    ?.trim()
    .replace(/\/+$/, "");

  if (!apiUrl) {
    throw new ApiError(
      "configuration",
      "A URL do backend não está configurada."
    );
  }

  let response: Response;

  try {
    response = await fetch(
      `${apiUrl}${base}/${id}/download`, { signal }
    );
  } catch (cause) {
    if (signal?.aborted) throw cause;
    throw new ApiError(
      "connection",
      "Não foi possível conectar ao serviço de documentos."
    );
  }

  if (!response.ok) {
    throw new ApiError(
      "http",
      "Não foi possível baixar o documento.",
      response.status
    );
  }

  return response.blob();
}
