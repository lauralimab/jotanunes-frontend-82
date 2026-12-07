import { useEffect, useId, useState } from 'react';
import { useWorkSite } from '../../app/workSite/context';
import { getWorkSites } from '../api/worksite';
import type { WorkSite } from '../types/worksite';
import WorkSiteCard, { WorkSiteCardSkeleton } from '../../pages/obras/components/WorkSiteCard';
import { normalizeWorkSiteName } from '../../pages/obras/formatters';
import obrasStyles from '../../pages/obras/obras.module.css';
import ClearSearchButton from './ClearSearchButton';
import ErrorState from './ErrorState';
import Icon from './Icon';
import TablePagination from './TablePagination';
import styles from './NoWorkSiteSelected.module.css';

const PAGE_SIZE = 10;

/**
 * Sem obra selecionada: mostra o mesmo catálogo do menu Obras (busca, paginação e imagens),
 * mas cada card apenas seleciona a obra, sem abrir os detalhes.
 */
export default function NoWorkSiteSelected() {
  const { selectWorkSite, loading: selecting, pendingId } = useWorkSite();
  const titleId = useId();
  const [result, setResult] = useState<{ items: WorkSite[] | null; error: unknown } | null>(null);
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const controller = new AbortController();
    getWorkSites(controller.signal).then(items => {
      if (!controller.signal.aborted) setResult({ items, error: null });
    }).catch(error => { if (!controller.signal.aborted) setResult({ items: null, error }); });
    return () => controller.abort();
  }, []);

  const loading = result === null;
  const filtered = (result?.items ?? []).filter(workSite => normalizeWorkSiteName(workSite.name).includes(normalizeWorkSiteName(search)));
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(1, totalPages));

  return <section className={styles.container} aria-labelledby={titleId} data-empty-worksite>
    <div className={styles.intro}>
      <span className={styles.icon} aria-hidden="true"><Icon name="crane" size={22} /></span>
      <div>
        <h2 id={titleId}>Selecione uma obra</h2>
        <p>Escolha a obra em que deseja trabalhar para visualizar as informações desta seção.</p>
      </div>
    </div>
    <div className={`card ${obrasStyles.catalog}`}>
      <form className={obrasStyles.filters} role="search" onSubmit={event => { event.preventDefault(); setSearch(draftSearch.trim()); setPage(1); }}>
        <label className={obrasStyles.search}><span>Buscar obra</span><div className={obrasStyles.searchInput}><span><Icon name="search" size={15} /></span><input className="input-base" type="search" placeholder="Buscar por nome" value={draftSearch} onChange={event => setDraftSearch(event.target.value)} />{draftSearch && <ClearSearchButton onClear={() => setDraftSearch('')} />}</div></label>
        <button type="submit" className={`btn btn-primary ${obrasStyles.searchButton}`} disabled={loading || result?.error !== null}><Icon name="search" size={15} />Buscar</button>
      </form>
      {result?.error ? <ErrorState error={result.error} /> : <div className={obrasStyles.catalogPanel} aria-busy={loading || selecting}>
        <div className={obrasStyles.catalogGrid}>
          {loading ? Array.from({ length: 6 }, (_, index) => <WorkSiteCardSkeleton key={index} />)
            : filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE).map(workSite =>
              <WorkSiteCard key={workSite.id} workSite={workSite} actionLabel="Selecionar a obra" disabled={selecting}
                selected={selecting && pendingId === workSite.id} onActivate={() => void selectWorkSite(workSite.id)} />)}
        </div>
        {!loading && !filtered.length && <div className={obrasStyles.empty} role="status">Nenhuma obra encontrada.</div>}
      </div>}
      <TablePagination totalCount={filtered.length} currentPage={currentPage} totalPages={totalPages} itemLabel="obra(s)" ariaLabel="Páginas de obras" loading={loading} loadingText="Carregando obras..." onPageChange={setPage} />
    </div>
  </section>;
}
