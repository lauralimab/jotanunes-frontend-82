import { summarizeDocuments } from "../../../../shared/domain/workSiteSummary";
import Icon from "../../../../shared/components/Icon";
import Skeleton from "../../../../shared/components/Skeleton";
import type { DashboardData } from "../useDashboardData";
import styles from "../dashboard.module.css";

export default function EstatisticasCards({ data }: { data: DashboardData }) {
  const { pending: awaitingReview, rejected } = summarizeDocuments(data.documents);
  const stats = [
    { label: "Docs. em análise", value: data.documentsError ? "—" : awaitingReview, loading: data.loading, icon: "clock", color: "#a16207", bg: "#fef9c3" },
    { label: "Docs. reprovados", value: data.documentsError ? "—" : rejected, loading: data.loading, icon: "file", color: "#c01a2b", bg: "#fde8ea" },
    { label: "Solic. pendentes", value: data.requestsError ? "—" : data.pendingRequests.length, loading: data.loading, icon: "alert", color: "#c2410c", bg: "#ffedd5" },
    { label: "Solic. em andamento", value: data.requestsError ? "—" : data.inProgressRequestsCount, loading: data.loading, icon: "list", color: "#2563eb", bg: "#dbeafe" },
  ];
  return <div className={styles.metrics} aria-label="Indicadores do dashboard">
    {stats.map(stat => <div key={stat.label} className="stat-card" aria-label={stat.label} aria-busy={stat.loading}>
      <div className={styles.metricContent}>
        <div><div className="label">{stat.label}</div><div className="value" style={{ color: stat.color, marginTop: 8 }}><Skeleton loading={stat.loading} width={64} height="1em" borderRadius={6}>{typeof stat.value === "number" ? stat.value.toLocaleString("pt-BR") : stat.value}</Skeleton></div></div>
        <Skeleton loading={stat.loading} width={40} height={40} borderRadius={10}><span className={styles.metricIcon} style={{ background: stat.bg, color: stat.color }} aria-hidden="true"><Icon name={stat.icon} size={20} /></span></Skeleton>
      </div>
    </div>)}
  </div>;
}
