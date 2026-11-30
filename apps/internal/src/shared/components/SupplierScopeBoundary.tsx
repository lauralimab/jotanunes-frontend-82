import { useCallback, type ReactNode } from 'react';
import { getAllWorkSiteSupplyRequests, isNonCancelledSupplyRequest } from '../api/supplyRequest';
import useScopedQuery from '../hooks/useScopedQuery';
import Header from './Header';
import PageWrapper from './PageWrapper';
import Skeleton from './Skeleton';
import ErrorState from './ErrorState';

export default function SupplierScopeBoundary({ workSiteId, companyId, children }: { workSiteId: number; companyId: number; children: ReactNode }) {
  const query = useCallback(async (signal: AbortSignal) =>
    (await getAllWorkSiteSupplyRequests(workSiteId, { companyId }, signal)).some(isNonCancelledSupplyRequest), [workSiteId, companyId]);
  const result = useScopedQuery(`${workSiteId}:${companyId}`, query);
  if (!result.loading && !result.error && result.data) return children;
  return <><Header title="Detalhes do Fornecedor" /><PageWrapper><section className="card">
    {result.loading ? <Skeleton width="60%" height={20} /> : result.error ? <ErrorState error={result.error} /> : <div role="alert"><h2>Fornecedor incompatível com a obra</h2><p>Não foi encontrado vínculo não cancelado deste fornecedor com a obra consultada. Selecione explicitamente outra obra no cabeçalho para consultar seu contexto.</p></div>}
  </section></PageWrapper></>;
}
