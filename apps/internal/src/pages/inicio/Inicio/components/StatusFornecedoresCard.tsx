import { supplierCompliance } from '../../../../shared/domain/workSiteSummary';
import type { DashboardData } from '../useDashboardData';
import Skeleton from '../../../../shared/components/Skeleton';
import styles from '../dashboard.module.css';

const statuses = [
  { status: 1, label: 'Documentação pendente', color: '#a16207' },
  { status: 2, label: 'Habilitados', color: '#15803d' },
  { status: 3, label: 'Não habilitados', color: '#c2410c' },
  { status: 4, label: 'Bloqueados', color: '#c01a2b' },
];

export default function StatusFornecedoresCard({ data: dashboard }: { data: DashboardData }) {
  const data = dashboard.suppliers;
  const loading = dashboard.loading;
  const error = !loading && dashboard.suppliersError;
  const total = data?.length ?? 0;
  const pending = data?.filter(item => supplierCompliance(item.requests) === 'pending').length ?? 0;
  return <section className={'card ' + styles.statusCard} aria-labelledby="supplier-status-title" aria-busy={loading}>
    <div className={styles.heading}><div><h3 id="supplier-status-title">Status dos fornecedores</h3><p className={styles.description}>Situação cadastral global dos fornecedores vinculados à obra.</p></div>
      <div className={styles.statusTotal}>Fornecedores da obra<strong><Skeleton loading={loading} width={60} height={29}>{error ? '—' : total}</Skeleton></strong></div>
    </div>
    {error ? <p role="alert" className={styles.statusError}>Não foi possível comprovar o conjunto de fornecedores desta obra.</p> : <>
      <div className={styles.statusGrid}>{statuses.map(item => {
        const count = data?.filter(link => link.company.status === item.status).length ?? 0;
        return <div key={item.status}><div className={styles.statusLabel}><span>{item.label}</span><span style={{ color: item.color }}><Skeleton loading={loading} width={60} height={17}>{count}</Skeleton></span></div>
          <div className="progress-bar-track">{loading ? <Skeleton width="100%" height={6} /> : <div className="progress-bar-fill" style={{ width: (total ? count / total * 100 : 0) + '%', background: item.color }} />}</div></div>;
      })}</div>
      <h4>Conformidade documental na obra</h4>
      <div className={styles.statusGrid}>{[{ label: 'Regulares', value: 0 }, { label: 'Com pendências', value: pending }, { label: 'Indeterminados', value: total - pending }].map(item => <div key={item.label} className={styles.statusLabel}><span>{item.label}</span><strong><Skeleton loading={loading} width={40} height={17}>{item.value}</Skeleton></strong></div>)}</div>
      <p className={styles.description}>Pendências comprovadas são destacadas. Sem comprovação de todos os períodos exigidos, a regularidade permanece indeterminada; situação cadastral e parecer automático não comprovam regularidade documental.</p>
    </>}
  </section>;
}
