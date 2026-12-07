import { jsonRequest, requestApi } from './client'
import type { WorkSite, WorkSiteRequest } from '../types/worksite'

const base = '/api/worksite'

export function getWorkSites(signal?: AbortSignal, name?: string): Promise<WorkSite[]> {
  const query = name?.trim() ? `?${new URLSearchParams({ Name: name.trim() })}` : ''
  return requestApi(`${base}${query}`, 'Não foi possível carregar as obras.', { method: 'GET', signal })
}

export function getWorkSite(id: number, signal?: AbortSignal): Promise<WorkSite> {
  return requestApi(`${base}/${id}`, 'Não foi possível carregar os dados da obra.', { method: 'GET', signal })
}

/** Sem imagem usa JSON; com imagem usa multipart na mesma rota, como a API aceita. */
export function createWorkSite(data: WorkSiteRequest, image?: File | null): Promise<WorkSite> {
  if (!image) return requestApi(base, 'Não foi possível cadastrar a obra.', jsonRequest('POST', data))
  const body = new FormData()
  body.append('name', data.name)
  body.append('renewalPeriodDays', String(data.renewalPeriodDays))
  body.append('image', image, image.name)
  return requestApi(base, 'Não foi possível cadastrar a obra.', { method: 'POST', body })
}

export function updateWorkSite(id: number, data: WorkSiteRequest): Promise<WorkSite> {
  return requestApi(`${base}/${id}`, 'Não foi possível atualizar a obra.', jsonRequest('PUT', data))
}

export function deleteWorkSite(id: number): Promise<void> {
  return requestApi(`${base}/${id}`, 'Não foi possível excluir a obra. Verifique se ela possui vínculos ativos.', { method: 'DELETE' }, false)
}

export function setWorkSiteImage(id: number, image: File, signal?: AbortSignal): Promise<WorkSite> {
  const body = new FormData()
  body.append('image', image, image.name)
  return requestApi(`${base}/${id}/image`, 'Não foi possível salvar a imagem da obra.', { method: 'PUT', body, signal })
}

export function removeWorkSiteImage(id: number, signal?: AbortSignal): Promise<WorkSite> {
  return requestApi(`${base}/${id}/image`, 'Não foi possível remover a imagem da obra.', { method: 'DELETE', signal })
}
