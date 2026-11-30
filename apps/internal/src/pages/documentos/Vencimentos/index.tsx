import { useCallback, useState } from 'react';
import { useWorkSite } from '../../../app/workSite/context';
import { getDocumentsForWorkSite } from '../../../shared/api/document';
import { assessExpiration } from '../../../shared/domain/expiration';
import useScopedQuery from '../../../shared/hooks/useScopedQuery';
import Header from '../../../shared/components/Header';
import PageWrapper from '../../../shared/components/PageWrapper';
import Skeleton from '../../../shared/components/Skeleton';
import ErrorState from '../../../shared/components/ErrorState';
import TablePagination from '../../../shared/components/TablePagination';

export default function VencimentosPage({ onAnalyze }: { onAnalyze?: (id: number) => void }) {
  const { activeWorkSiteId } = useWorkSite();
  const [version, setVersion] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const query = useCallback(async (signal: AbortSignal) => {
    if (!activeWorkSiteId) throw new Error('Selecione uma obra.');
    return getDocumentsForWorkSite(activeWorkSiteId, signal);
  }, [activeWorkSiteId]);
  const result = useScopedQuery(String(activeWorkSiteId) + ':' + version, query);
  const all = (result.data ?? []).map(document => ({ document, assessment: assessExpiration(document) }));
  const items = all.filter(item => (filter === 'all' || item.assessment.state === filter) &&
    [item.document.documentTypeName, item.document.companyCorporateName].join(' ').toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')));
  const totalPages = Math.ceil(items.length / 5);
  const safePage = Math.min(page, Math.max(1, totalPages));
  const stats = [{ label: 'Documentos da obra', count: all.length }, { label: 'Datas divergentes', count: all.filter(item => item.assessment.state === 'divergent').length }, { label: 'Sem validade informada', count: all.filter(item => item.assessment.state === 'missing').length }, { label: 'Aguardando validação', count: all.filter(item => item.assessment.state !== 'missing').length }];
  return <><Header title="Vencimentos" subtitle="Controle de validade dos documentos da obra" /><PageWrapper>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 24 }}>{stats.map(item => <div key={item.label} className="stat-card"><div className="label">{item.label}</div><div className="value"><Skeleton loading={result.loading} width={50} height={32}>{result.error ? '—' : item.count}</Skeleton></div></div>)}</div>
    <section className="card table-card">
      <p role="status">A fonte oficial e a precedência das datas ainda precisam ser definidas. Datas informadas, propostas e revisões são exibidas para conferência; nenhum documento é classificado como válido ou vencido sem essa definição.</p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <input className="input-base" aria-label="Buscar documento ou fornecedor" placeholder="Buscar documento ou fornecedor" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
        <select className="select-base" aria-label="Situação da validade" value={filter} onChange={event => { setFilter(event.target.value); setPage(1); }}><option value="all">Todos</option><option value="divergent">Datas divergentes</option><option value="missing">Sem validade</option><option value="invalid">Datas inválidas</option><option value="unverified">Aguardando confirmação</option></select>
        <button className="btn btn-secondary" onClick={() => setVersion(current => current + 1)}>Atualizar</button>
      </div>
      {result.error ? <ErrorState error={result.error} /> : <><div style={{ overflowX: 'auto' }}><table className="table-base"><thead><tr><th>Documento</th><th>Fornecedor</th><th>Data informada</th><th>Data para revisão</th><th>Revisão registrada em</th><th>Situação</th><th>Ação</th></tr></thead><tbody>
        {result.loading ? <tr><td colSpan={7}><Skeleton width="100%" height={25} /></td></tr> : items.slice((safePage - 1) * 5, safePage * 5).map(({ document, assessment }) => <tr key={document.id}><td>{document.documentTypeName || document.originalFileName}</td><td>{document.companyCorporateName || '—'}</td><td>{document.expirationDate || '—'}</td><td>{document.expirationDateForReview || '—'}</td><td>{document.expirationDateReviewedAt ? new Date(document.expirationDateReviewedAt).toLocaleString('pt-BR') : '—'}</td><td>{assessment.label}</td><td><button className="btn btn-secondary btn-sm" onClick={() => onAnalyze?.(document.id)}>{document.status === 2 || document.status === 3 ? "Visualizar" : "Analisar"}</button></td></tr>)}
        {!result.loading && !items.length && <tr><td colSpan={7}>Nenhum documento corresponde à consulta.</td></tr>}
      </tbody></table></div><TablePagination ariaLabel="Páginas de documentos com validade" totalCount={items.length} currentPage={safePage} totalPages={totalPages} itemLabel="documento(s)" loading={result.loading} onPageChange={setPage} /></>}
    </section>
  </PageWrapper></>;
}
