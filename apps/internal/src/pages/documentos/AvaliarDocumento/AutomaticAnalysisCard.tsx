import type { DocumentAnalysisResult, AnalysisFinding } from '../../../shared/types/document';
import Icon from '../../../shared/components/Icon';
import { AutomaticAnalysisSkeleton } from './AnalysisSkeletons';
import styles from './analysis.module.css';

function severity(item: AnalysisFinding) {
  return item.severityDescription?.toLowerCase() || ({1:'info',2:'warning',3:'blocking'}[item.severity] ?? 'unknown');
}

export default function AutomaticAnalysisCard({ analysis, loading, error, verdict }: { analysis: DocumentAnalysisResult | null; loading: boolean; error: string | null; verdict: string }) {
  const findings = analysis?.findings;
  const verdictColor = ({ conforming: 'badge-success', needsattention: 'badge-warning', nonconforming: 'badge-danger' } as Record<string, string>)[analysis?.verdictDescription?.toLowerCase() ?? ''] ?? 'badge-gray';
  return <section className={`card ${styles.panel}`} aria-labelledby="automatic-analysis-title" aria-busy={loading}>
    <div className={styles.panelHeading}><h3 id="automatic-analysis-title"><Icon name="shield" size={18} />Análise Automática</h3>
      {!loading && !error && analysis && <span className={`badge ${verdictColor} ${styles.resultBadge}`}>{verdict}</span>}
    </div>
    {loading ? <AutomaticAnalysisSkeleton /> : error ? <p role="alert" className={styles.error}>{error}</p> : analysis ? <>
      <div className={styles.indicators}>{[{label:'Bloqueios',key:'blocking'},{label:'Alertas',key:'warning'}].map(item => <div key={item.key} data-tone={findings ? item.key : 'unavailable'}><strong>{findings ? findings.filter(finding => severity(finding) === item.key).length : '—'}</strong><span>{item.label}</span></div>)}</div>
      {analysis.failureReason && <p className={styles.findingWarning}>{analysis.failureReason}</p>}
      <div className={styles.findings}>{findings?.map((finding,index) => <div key={`${finding.code}-${index}`} className={severity(finding) === 'blocking' ? styles.findingDanger : severity(finding) === 'warning' ? styles.findingWarning : styles.findingInfo}>
        <Icon name={severity(finding) === 'blocking' || severity(finding) === 'warning' ? 'alert' : 'info'} size={16} />
        <div><strong>{severity(finding) === 'blocking' ? 'Problema bloqueante' : severity(finding) === 'warning' ? 'Alerta' : severity(finding) === 'info' ? 'Informação' : finding.severityDescription || 'Ocorrência'}</strong><p>{finding.message || 'Descrição não informada.'}</p></div>
      </div>)}</div>
      <p className={styles.note}>{findings?.length === 0 ? 'Nenhuma ocorrência detalhada registrada.' : !findings ? 'Ocorrências detalhadas não disponíveis.' : null}</p>
    </> : <p className={styles.note}>Análise não disponível.</p>}
    <p className={styles.disclaimer}>A análise automática é auxiliar. A decisão final é do analista.</p>
  </section>;
}
