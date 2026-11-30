import type { Company } from './company'
import type { SupplyRequest } from './supplyRequest'
import type { Worker, WorkerAllocation } from './worker'

// Frontend-derived relationships; none of these wrappers is an API DTO.
export type WorkSiteSupplierLink = { companyId: number; requests: SupplyRequest[] }
export type WorkSiteCompany = { company: Company; requests: SupplyRequest[] }
export type WorkSiteWorkerAllocation = { request: SupplyRequest; allocation: WorkerAllocation }
export type WorkSiteWorker = { worker: Worker; allocations: WorkSiteWorkerAllocation[] }
export type WorkSiteWorkerOptions = { companyId?: number; includeReleased?: boolean }
export type DocumentScope =
  | { workSiteId: number; companyId?: number }
  | { companyId: number; workSiteId?: never }
