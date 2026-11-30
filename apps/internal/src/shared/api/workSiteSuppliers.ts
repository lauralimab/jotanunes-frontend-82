import ApiError from './ApiError';
import { assertPositiveId, invalidPage, validatePage } from './queryIntegrity';
import type { CompanyListFilters, CompanyPage } from '../types/company';

/** Application query, not parameters accepted by today's Company endpoint. */
export type WorkSiteSupplierQuery = CompanyListFilters & {
  workSiteId: number;
  pageNumber: number;
  pageSize: number;
  orderBy: 1 | 2 | 3 | 4;
  orderDirection: 1 | 2;
};
export type WorkSiteSupplierTransport = (query: WorkSiteSupplierQuery, signal?: AbortSignal) => Promise<CompanyPage>;
export interface WorkSiteSupplierAdapter {
  readonly available: boolean;
  list: WorkSiteSupplierTransport;
}

/** Supply a transport only after the API guarantees unique suppliers scoped to a worksite.
 * No global Company request, derived pagination, retry loop or invented route lives here. */
export function createWorkSiteSupplierAdapter(transport?: WorkSiteSupplierTransport): WorkSiteSupplierAdapter {
  return {
    available: Boolean(transport),
    async list(query, signal) {
      signal?.throwIfAborted();
      assertPositiveId(query.workSiteId, 'obra');
      assertPositiveId(query.pageNumber, 'página');
      assertPositiveId(query.pageSize, 'tamanho da página');
      if (![1, 2, 3, 4].includes(query.orderBy) || ![1, 2].includes(query.orderDirection)) {
        throw new ApiError('configuration', 'Ordenação de fornecedores inválida.');
      }
      if (!transport) throw new ApiError('configuration', 'A listagem paginada de fornecedores por obra ainda não está disponível.');
      const page = await transport({ ...query }, signal);
      signal?.throwIfAborted();
      validatePage(page, query.pageNumber, 'fornecedores da obra');
      if (!Array.isArray(page.items) || page.pageSize !== query.pageSize || (page.totalCount > 0 && query.pageNumber > page.totalPages)) invalidPage('fornecedores da obra');
      return page;
    },
  };
}

export const workSiteSuppliers = createWorkSiteSupplierAdapter();
