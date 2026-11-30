import { requestApi } from './client'
import type { Worker, WorkerAllocation } from '../types/worker'
import type { WorkSiteWorker, WorkSiteWorkerAllocation, WorkSiteWorkerOptions } from '../types/workSiteRelationships'
import { getAllWorkSiteSupplyRequests, isNonCancelledSupplyRequest } from './supplyRequest'
import { assertPositiveId, mapRelationships } from './queryIntegrity'
import ApiError from './ApiError'

const base = '/api/worker'

export async function getWorker(id: number, signal?: AbortSignal): Promise<Worker> {
  assertPositiveId(id, 'trabalhador')
  signal?.throwIfAborted()
  const worker = await requestApi<Worker>(`${base}/${id}`, 'Não foi possível carregar os dados do funcionário.', { method: 'GET', signal })
  signal?.throwIfAborted()
  if (!worker || worker.id !== id) throw new ApiError('invalid-response', 'O cadastro retornado não corresponde ao trabalhador solicitado.')
  return worker
}

/** Raw allocation DTOs; workerActive describes registration, releasedAt describes allocation. */
export async function getSupplyRequestWorkers(supplyRequestId: number, includeReleased = false, signal?: AbortSignal): Promise<WorkerAllocation[]> {
  assertPositiveId(supplyRequestId, 'solicitação')
  signal?.throwIfAborted()
  const allocations = await requestApi<WorkerAllocation[]>(`/api/SupplyRequest/${supplyRequestId}/workers?includeReleased=${includeReleased}`, 'Não foi possível carregar as alocações.', { method: 'GET', signal })
  signal?.throwIfAborted()
  if (!Array.isArray(allocations)) throw new ApiError('invalid-response', 'Resposta de alocações inválida.')
  const ids = new Set<number>()
  for (const allocation of allocations) {
    if (!allocation) throw new ApiError('invalid-response', 'Alocação inválida.')
    assertPositiveId(allocation.id, 'alocação')
    assertPositiveId(allocation.workerId, 'trabalhador')
    if (ids.has(allocation.id) || allocation.supplyRequestId !== supplyRequestId || typeof allocation.workerActive !== 'boolean' ||
      typeof allocation.allocatedAt !== 'string' || !Number.isFinite(Date.parse(allocation.allocatedAt)) ||
      (allocation.releasedAt !== null && (typeof allocation.releasedAt !== 'string' || !Number.isFinite(Date.parse(allocation.releasedAt)) || Date.parse(allocation.releasedAt) < Date.parse(allocation.allocatedAt)))) {
      throw new ApiError('invalid-response', 'Alocação sem vínculo ou datas compatíveis com a solicitação.')
    }
    ids.add(allocation.id)
  }
  return includeReleased ? allocations : allocations.filter(allocation => allocation.releasedAt === null)
}

export async function getWorkSiteWorkerAllocations(workSiteId: number, options: WorkSiteWorkerOptions = {}, signal?: AbortSignal): Promise<WorkSiteWorkerAllocation[]> {
  const requests = (await getAllWorkSiteSupplyRequests(workSiteId, { companyId: options.companyId }, signal)).filter(isNonCancelledSupplyRequest)
  const batches = await mapRelationships(requests, async request => {
    const allocations = await getSupplyRequestWorkers(request.id, options.includeReleased ?? false, signal)
    return allocations.map(allocation => ({ request, allocation }))
  }, signal)
  const links = batches.flat()
  const ids = new Set<number>()
  for (const { allocation } of links) {
    if (ids.has(allocation.id)) throw new ApiError('invalid-response', 'Uma alocação foi repetida em solicitações diferentes.')
    ids.add(allocation.id)
  }
  return links
}

export async function getWorkSiteWorkerHistory(workSiteId: number, options: Omit<WorkSiteWorkerOptions, 'includeReleased'> = {}, signal?: AbortSignal): Promise<WorkSiteWorkerAllocation[]> {
  return (await getWorkSiteWorkerAllocations(workSiteId, { ...options, includeReleased: true }, signal)).filter(link => link.allocation.releasedAt !== null)
}

export async function getWorkSiteWorkers(workSiteId: number, options: WorkSiteWorkerOptions = {}, signal?: AbortSignal): Promise<WorkSiteWorker[]> {
  const links = await getWorkSiteWorkerAllocations(workSiteId, options, signal)
  const byWorker = new Map<number, WorkSiteWorkerAllocation[]>()
  for (const link of links) {
    const allocations = byWorker.get(link.allocation.workerId) ?? []
    allocations.push(link)
    byWorker.set(link.allocation.workerId, allocations)
  }
  return mapRelationships([...byWorker], async ([id, allocations]) => {
    const worker = await getWorker(id, signal)
    if (!worker || worker.id !== id || allocations.some(link => link.request.companyId !== worker.companyId)) {
      throw new ApiError('invalid-response', 'Cadastro de trabalhador incompatível com as alocações verificadas.')
    }
    return { worker, allocations }
  }, signal)
}
