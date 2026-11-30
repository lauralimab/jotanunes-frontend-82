import { useCallback } from 'react';
import { useWorkSite } from '../../../app/workSite/context';
import { getDocumentsForWorkSite } from '../../../shared/api/document';
import { getAllWorkSiteSupplyRequests } from '../../../shared/api/supplyRequest';
import { getWorkSiteCompanies } from '../../../shared/api/company';
import { summarizeDocuments, summarizeRequests } from '../../../shared/domain/workSiteSummary';
import useScopedQuery from '../../../shared/hooks/useScopedQuery';
import type { Document } from '../../../shared/types/document';
import type { SupplyRequest } from '../../../shared/types/supplyRequest';
import type { WorkSiteCompany } from '../../../shared/types/workSiteRelationships';

export type DashboardData = {
  documents: Document[]; pendingRequests: SupplyRequest[]; inProgressRequestsCount: number;
  loadingDocuments: boolean; loadingRequests: boolean; documentsError: boolean; requestsError: boolean;
  loading: boolean; suppliers: WorkSiteCompany[]; suppliersError: boolean;
};

export default function useDashboardData(): DashboardData {
  const { activeWorkSiteId } = useWorkSite();
  const documentsQuery = useCallback(async (signal: AbortSignal) => {
    if (!activeWorkSiteId) throw new Error('Selecione uma obra.');
    const documents = await getDocumentsForWorkSite(activeWorkSiteId, signal);
    summarizeDocuments(documents);
    return documents;
  }, [activeWorkSiteId]);
  const requestsQuery = useCallback(async (signal: AbortSignal) => {
    if (!activeWorkSiteId) throw new Error('Selecione uma obra.');
    return summarizeRequests(await getAllWorkSiteSupplyRequests(activeWorkSiteId, {}, signal));
  }, [activeWorkSiteId]);
  const suppliersQuery = useCallback(async (signal: AbortSignal) => {
    if (!activeWorkSiteId) throw new Error('Selecione uma obra.');
    const companies = await getWorkSiteCompanies(activeWorkSiteId, signal);
    if (companies.some(item => ![1, 2, 3, 4].includes(item.company.status))) throw new Error('Situação cadastral desconhecida.');
    return companies;
  }, [activeWorkSiteId]);
  const documents = useScopedQuery(String(activeWorkSiteId), documentsQuery);
  const requests = useScopedQuery(String(activeWorkSiteId), requestsQuery);
  const suppliers = useScopedQuery(String(activeWorkSiteId), suppliersQuery);
  return {
    documents: documents.data ?? [], pendingRequests: requests.data?.pendingRequests ?? [],
    inProgressRequestsCount: requests.data?.inProgressRequestsCount ?? 0,
    loadingDocuments: documents.loading, loadingRequests: requests.loading,
    documentsError: Boolean(documents.error), requestsError: Boolean(requests.error),
    loading: documents.loading || requests.loading || suppliers.loading,
    suppliers: suppliers.data ?? [], suppliersError: Boolean(suppliers.error),
  };
}
