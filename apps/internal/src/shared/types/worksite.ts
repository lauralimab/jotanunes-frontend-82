export type WorkSite = {
  id: number
  name: string
  renewalPeriodDays: number
  /** Caminho da imagem relativo à API interna; nulo quando a obra não tem imagem. */
  imageUrl?: string | null
  createdAt: string
  updatedAt: string
}

export type WorkSiteRequest = {
  name: string
  renewalPeriodDays: number
}
