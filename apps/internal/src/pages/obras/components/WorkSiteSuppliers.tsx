import SupplierCard, { SupplierCardSkeleton } from '../../empresas/Empresas/components/SupplierCard';
import type { WorkSiteCompany } from '../../../shared/types/workSiteRelationships';
import { useEffect, useState } from "react";
import { getWorkSiteCompanies } from "../../../shared/api/company";

import Icon from "../../../shared/components/Icon";
import styles from "./WorkSiteSuppliers.module.css";


export default function WorkSiteSuppliers({ workSiteId, refreshKey, onSelect, onCreateRequest, onCreateSupplier, description = 'Fornecedores vinculados a esta obra.' }: { workSiteId: number; refreshKey: number; onSelect: (companyId: number) => void; onCreateRequest: () => void; onCreateSupplier?: () => void; description?: string }) {
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ workSiteId: number; refreshKey: number; retry: number; suppliers: WorkSiteCompany[]; error?: unknown } | null>(null);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    getWorkSiteCompanies(workSiteId, controller.signal)
      .then(suppliers => { if (active) setResult({ workSiteId, refreshKey, retry, suppliers }); })
      .catch(error => { if (active) setResult({ workSiteId, refreshKey, retry, suppliers: [], error }); });
    return () => { active = false; controller.abort(); };
  }, [workSiteId, refreshKey, retry]);

  const state = result?.workSiteId === workSiteId && result.refreshKey === refreshKey && result.retry === retry ? result : null;
  const loading = state === null;

  return <section className={`card ${styles.section}`} aria-labelledby={`worksite-suppliers-${workSiteId}`} aria-busy={loading}>
    <div className={styles.sectionHeading}>
      <div><h2 id={`worksite-suppliers-${workSiteId}`}>Fornecedores da obra</h2><p>{description}</p></div>
      <div className={styles.headingActions}>
        {!loading && !state?.error && <span className={styles.count}>{state?.suppliers.length.toLocaleString("pt-BR")} fornecedor(es)</span>}
        <div className={styles.actionButtons}>
          {onCreateSupplier && <button type="button" className="btn btn-secondary btn-sm btn-page-action" onClick={onCreateSupplier}><Icon name="plus" size={14} />Cadastrar fornecedor</button>}
          <button type="button" className="btn btn-secondary btn-sm btn-md" onClick={onCreateRequest}><Icon name="plus" size={14} />Nova solicitação</button>
        </div>
      </div>
    </div>

    {state?.error ? <div className={styles.error} role="alert"><p>{state.error instanceof Error ? state.error.message : "Não foi possível carregar os fornecedores desta obra."}</p><button type="button" className="btn btn-secondary btn-sm" onClick={() => setRetry(value => value + 1)}>Tentar novamente</button></div> : <>
      <div className={styles.supplierGrid}>
        {loading ? Array.from({ length: 3 }, (_, index) => <SupplierCardSkeleton key={index} />) : state.suppliers.map(({ company, requests }) => {
          return <SupplierCard key={company.id} company={company} onSelect={onSelect} openRequestCount={requests.filter(request => request.status === 1).length} />;
        })}
      </div>
      {!loading && !state?.suppliers.length && <p className={styles.empty} role="status">Nenhum fornecedor vinculado a esta obra.</p>}
    </>}
  </section>;
}
