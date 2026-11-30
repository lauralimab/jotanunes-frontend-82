import { useCallback, useState } from 'react';
import { getCompanies } from '../../../../shared/api/company';
import { validatePage } from '../../../../shared/api/queryIntegrity';
import useScopedQuery from '../../../../shared/hooks/useScopedQuery';
import ClearSearchButton from '../../../../shared/components/ClearSearchButton';
import ErrorState from '../../../../shared/components/ErrorState';
import Icon from '../../../../shared/components/Icon';
import TablePagination from '../../../../shared/components/TablePagination';
import SupplierCard, { SupplierCardSkeleton } from './SupplierCard';
import styles from '../../../obras/components/WorkSiteSuppliers.module.css';
import pageStyles from '../suppliers.module.css';

export default function GlobalSuppliers({ refreshKey, onSelect, onCreate }: { refreshKey: number; onSelect: (id: number) => void; onCreate: () => void }) {
  const [draft, setDraft] = useState('');
  const [filters, setFilters] = useState({ search: '', page: 1 });
  const query = useCallback(async (signal: AbortSignal) => {
    const term = filters.search.trim();
    const isCnpj = /^[\d./\s-]+$/.test(term);
    const page = await getCompanies({
      pageNumber: filters.page, pageSize: 10,
      corporateName: term && !isCnpj ? term : undefined,
      cnpj: term && isCnpj ? term.replace(/\D/g, '') : undefined,
    }, signal);
    validatePage(page, filters.page, 'fornecedores');
    return page;
  }, [filters]);
  const { data: page, loading, error } = useScopedQuery(JSON.stringify([filters, refreshKey]), query);

  return <section className={`card ${styles.section}`} aria-labelledby="global-suppliers-title" aria-busy={loading}>
    <div className={styles.sectionHeading}>
      <div><h2 id="global-suppliers-title">Todos os fornecedores</h2><p>Cadastros de fornecedores de todo o sistema.</p></div>
      <button type="button" className="btn btn-secondary btn-sm btn-page-action" onClick={onCreate}><Icon name="plus" size={14} />Cadastrar fornecedor</button>
    </div>
    <form className={pageStyles.search} onSubmit={event => { event.preventDefault(); setFilters({ search: draft.trim(), page: 1 }); }}>
      <label><span>Buscar fornecedor</span><div className={pageStyles.searchInput}>
        <input className="input-base" type="search" placeholder="Buscar por nome ou CNPJ" value={draft} onChange={event => setDraft(event.target.value)} />
        {draft && <ClearSearchButton onClear={() => setDraft('')} />}
      </div></label>
      <button type="submit" className="btn btn-primary btn-page-action" disabled={loading}><Icon name="search" size={15} />Buscar</button>
    </form>
    {error ? <ErrorState error={error} compact /> : <>
      <div className={`${styles.supplierGrid} ${pageStyles.results}`}>
        {loading ? Array.from({ length: 3 }, (_, index) => <SupplierCardSkeleton key={index} />) : page?.items.map(company => <SupplierCard key={company.id} company={company} onSelect={onSelect} />)}
      </div>
      {!loading && !page?.items.length && <p className={styles.empty} role="status">Nenhum fornecedor encontrado.</p>}
      <TablePagination ariaLabel="Páginas de todos os fornecedores" itemLabel="fornecedor(es)" totalCount={page?.totalCount ?? 0} currentPage={page?.currentPage || filters.page} totalPages={page?.totalPages ?? 0} loading={loading} onPageChange={next => setFilters(current => ({ ...current, page: next }))} />
    </>}
  </section>;
}
