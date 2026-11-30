import type {
  Company,
  CompanyCreateRequest,
  CompanyListFilters,
  CompanyPage,
  CompanyUpdateRequest,
  SupplierUser,
  SupplierUserCreateRequest,
  SupplierUserResetPasswordRequest,
} from '../types/company'

import { jsonRequest, requestApi } from './client'
import { getAllWorkSiteSupplyRequests, isNonCancelledSupplyRequest } from './supplyRequest'
import { assertPositiveId, mapRelationships } from './queryIntegrity'
import ApiError from './ApiError'
import type { WorkSiteSupplierLink, WorkSiteCompany } from '../types/workSiteRelationships'

function requestCompany<T>(path: string, fallback: string, options?: RequestInit): Promise<T> {
  return requestApi<T>(`/api/company${path}`, fallback, options, options?.method !== 'DELETE')
}

export function getCompanies(
  filters: CompanyListFilters = {},
  signal?: AbortSignal,
): Promise<CompanyPage> {
  const query = new URLSearchParams()

  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') {
      query.set(key, String(value))
    }
  }

  const search = query.toString()

  return requestCompany<CompanyPage>(
    search ? `?${search}` : '',
    'Não foi possível listar as empresas.',
    { method: 'GET', signal },
  )
}

export function assertCompanyIdentity(company: Company | null | undefined, requestedId: number): Company {
  assertPositiveId(requestedId, 'fornecedor')
  if (!company || company.id !== requestedId) throw new ApiError('invalid-response', 'Resposta inconsistente: o cadastro retornado não corresponde ao fornecedor solicitado.')
  return company
}

export async function getCompany(id: number, signal?: AbortSignal): Promise<Company> {
  assertPositiveId(id, 'fornecedor')
  signal?.throwIfAborted()
  const company = await requestCompany<Company>(
    `/${id}`,
    'Não foi possível consultar a empresa.',
    { method: 'GET', signal },
  )
  signal?.throwIfAborted()
  return assertCompanyIdentity(company, id)
}

/** Complete verified links, not a server-paginated list of unique companies (RN18). */
export async function resolveWorkSiteSupplierLinks(workSiteId: number, signal?: AbortSignal): Promise<WorkSiteSupplierLink[]> {
  const requests = await getAllWorkSiteSupplyRequests(workSiteId, {}, signal)
  const links = new Map<number, WorkSiteSupplierLink>()
  for (const request of requests) {
    signal?.throwIfAborted()
    if (!isNonCancelledSupplyRequest(request)) continue
    const link = links.get(request.companyId) ?? { companyId: request.companyId, requests: [] }
    link.requests.push(request)
    links.set(request.companyId, link)
  }
  return [...links.values()]
}

export async function getWorkSiteSupplierIds(workSiteId: number, signal?: AbortSignal): Promise<number[]> {
  return (await resolveWorkSiteSupplierLinks(workSiteId, signal)).map(link => link.companyId)
}

export async function getWorkSiteCompanies(workSiteId: number, signal?: AbortSignal): Promise<WorkSiteCompany[]> {
  const links = await resolveWorkSiteSupplierLinks(workSiteId, signal)
  return mapRelationships(links, async link => {
    const company = await getCompany(link.companyId, signal)
    if (!company || company.id !== link.companyId) throw new ApiError('invalid-response', 'Cadastro de fornecedor incompatível com o vínculo solicitado.')
    return { company, requests: link.requests }
  }, signal)
}

export function createCompany(data: CompanyCreateRequest): Promise<Company> {
  return requestCompany<Company>(
    '',
    'Não foi possível cadastrar a empresa.',
    jsonRequest('POST', data),
  )
}

export async function updateCompany(
  id: number,
  data: CompanyUpdateRequest,
): Promise<Company> {
  assertPositiveId(id, 'fornecedor')
  const company = await requestCompany<Company>(
    `/${id}`,
    'Não foi possível atualizar a empresa.',
    jsonRequest('PUT', data),
  )
  return assertCompanyIdentity(company, id)
}

export function deleteCompany(id: number): Promise<void> {
  return requestCompany<void>(
    `/${id}`,
    'Não foi possível excluir a empresa.',
    { method: 'DELETE' },
  )
}

export function getCompanyUsers(companyId: number): Promise<SupplierUser[]> {
  return requestCompany<SupplierUser[]>(
    `/${companyId}/users`,
    'Não foi possível listar os usuários da empresa.',
    { method: 'GET' },
  )
}

export function createCompanyUser(
  companyId: number,
  data: SupplierUserCreateRequest,
): Promise<SupplierUser> {
  return requestCompany<SupplierUser>(
    `/${companyId}/users`,
    'Não foi possível cadastrar o usuário da empresa.',
    jsonRequest('POST', data),
  )
}

export function activateCompanyUser(
  companyId: number,
  userId: number,
): Promise<SupplierUser> {
  return requestCompany<SupplierUser>(
    `/${companyId}/users/${userId}/activate`,
    'Não foi possível ativar o usuário da empresa.',
    { method: 'POST' },
  )
}

export function deactivateCompanyUser(
  companyId: number,
  userId: number,
): Promise<SupplierUser> {
  return requestCompany<SupplierUser>(
    `/${companyId}/users/${userId}/deactivate`,
    'Não foi possível desativar o usuário da empresa.',
    { method: 'POST' },
  )
}

export function resetCompanyUserPassword(
  companyId: number,
  userId: number,
  data: SupplierUserResetPasswordRequest,
): Promise<SupplierUser> {
  return requestCompany<SupplierUser>(
    `/${companyId}/users/${userId}/reset-password`,
    'Não foi possível redefinir a senha do usuário da empresa.',
    jsonRequest('POST', data),
  )
}
