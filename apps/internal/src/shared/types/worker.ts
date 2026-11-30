export type Worker = {
  id: number
  companyId: number
  companyCorporateName: string
  name: string
  cpf: string
  formattedCpf: string
  active: boolean
  createdAt: string
  updatedAt: string
}

/** WorkerAllocationDto from GET /api/SupplyRequest/{id}/workers. */
export type WorkerAllocation = {
  id: number
  supplyRequestId: number
  workerId: number
  workerName: string | null
  workerCpf: string | null
  workerFormattedCpf: string | null
  workerActive: boolean
  allocatedAt: string
  releasedAt: string | null
}

export type WorkerPage = {
  items: Worker[]
  currentPage: number
  totalPages: number
  pageSize: number
  totalCount: number
}
