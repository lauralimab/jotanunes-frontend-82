import { useId, useState } from 'react';
import type { Document } from '../../../shared/types/document';
import Icon from '../../../shared/components/Icon';
import StatusBadge from '../../../shared/components/StatusBadge';
import Skeleton from '../../../shared/components/Skeleton';
import TablePagination from '../../../shared/components/TablePagination';
import styles from './analysis.module.css';

type Props = {
  documents: Document[]; total: number; loading: boolean; selectedId: number | null;
  search: string; onSearch: (value: string) => void; onApplySearch: () => void;
  status: string; onStatus: (value: string) => void;
  order: string; onOrder: (value: string) => void;
  page: number; pages: number; onPage: (page: number) => void; onSelect: (id: number) => void;
};

export default function DocumentTable(props: Props) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  return <section className={`card ${styles.documentTable}`} aria-label="Documentos da obra" aria-busy={props.loading}>
    <div className={styles.toolbar}>
      <div className={styles.tableTitle}><h2>Documentos da obra</h2></div>
      <form className={styles.search} onSubmit={event => { event.preventDefault(); props.onApplySearch(); }}>
        <input id="document-search" aria-label="Buscar documento" className="input-base" type="search" placeholder="Documento ou fornecedor" value={props.search} onChange={event => props.onSearch(event.target.value)} />
        <button type="submit" className="btn btn-primary btn-page-action" disabled={props.loading}><Icon name="search" size={15} />Buscar</button>
      </form>
      <div className={styles.filter}><select className="select-base" aria-label="Filtrar situação" value={props.status} onChange={event => props.onStatus(event.target.value)} disabled={props.loading}>
        <option value="all">Todas as situações</option><option value="1">Pendente</option><option value="2">Aprovado</option><option value="3">Recusado</option>
      </select><span className={styles.selectChevron} aria-hidden="true"><Icon name="chevron-right" size={14} /></span></div>
      <div className={styles.filter}><select className="select-base" aria-label="Ordenar documentos" value={props.order} onChange={event => props.onOrder(event.target.value)} disabled={props.loading}>
        <option value="asc">Nome: A–Z</option><option value="desc">Nome: Z–A</option>
      </select><span className={styles.selectChevron} aria-hidden="true"><Icon name="chevron-right" size={14} /></span></div>
      <button type="button" className="btn btn-secondary btn-sm btn-md btn-return" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(value => !value)}>
        <span className={`${styles.chevron} ${expanded ? styles.chevronOpen : ''}`}><Icon name="chevron-right" size={16} /></span>{expanded ? 'Recolher tabela' : 'Expandir tabela'}
      </button>
      <div className={styles.pagination}><TablePagination totalCount={props.total} currentPage={props.page} totalPages={props.pages} itemLabel="documento(s)" ariaLabel="Páginas de documentos" onPageChange={props.onPage} loading={props.loading} /></div>
    </div>
    <div id={id} className={`${styles.collapsible} ${expanded ? styles.expanded : ''}`} aria-hidden={!expanded} inert={!expanded}>
      <div className={styles.collapseInner}><div className={styles.tableScroll} tabIndex={expanded ? 0 : -1} role="region" aria-label="Tabela de documentos">
        <table className="table-base"><thead><tr>{['DOCUMENTO','FORNECEDOR','OBRA','SITUAÇÃO','AÇÃO'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody>{props.loading ? Array.from({length:4},(_,row)=><tr key={row} aria-hidden="true">{Array.from({length:5},(_,col)=><td key={col}><Skeleton width="90%" height={20} /></td>)}</tr>) : props.documents.map(item => <tr key={item.id} aria-selected={props.selectedId === item.id} className={props.selectedId === item.id ? styles.selectedRow : ''}>
            <td title={item.documentTypeName || 'Documento'}>{item.documentTypeName || 'Documento'}</td>
            <td title={item.companyCorporateName || 'Não informado'}>{item.companyCorporateName || 'Não informado'}</td>
            <td title={item.workSiteName || 'Não informada'}>{item.workSiteName || 'Não informada'}</td>
            <td><StatusBadge status={item.status === 1 ? 'pending' : item.status === 2 ? 'approved' : item.status === 3 ? 'rejected' : 'Situação desconhecida'} />{item.submittedLate === true && <div style={{ color: '#b45309', fontSize: 11.5, fontWeight: 600, marginTop: 4 }}>Enviado com atraso</div>}</td>
            <td><button type="button" className="btn btn-secondary btn-sm btn-md" onClick={() => props.onSelect(item.id)}><Icon name="eye" size={14} />{item.status === 2 || item.status === 3 ? 'Visualizar' : 'Analisar'}</button></td>
          </tr>)}{!props.loading && props.documents.length === 0 && <tr><td colSpan={5}>Nenhum documento encontrado.</td></tr>}</tbody>
        </table>
      </div></div>
    </div>
  </section>;
}
