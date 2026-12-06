import type { ComplianceChecklist } from "../types/compliance";
import type { Document as SupplierDocument } from "../types/documents";
import { formatSubmissionRange, getSubmissionWindowState, getSubmissionResult } from "../domain/submissionWindow";

export function SubmissionWindowNotice({ checklist }: { checklist: ComplianceChecklist }) {
  const window = formatSubmissionRange(checklist.submissionWindowStart, checklist.submissionWindowEnd);
  const next = formatSubmissionRange(checklist.nextSubmissionWindowStart, checklist.nextSubmissionWindowEnd);
  const state = getSubmissionWindowState(checklist.submissionWindowStatus);

  if (!window) {
    return <p style={{ color: "#475569", fontSize: 12 }}>Janela de envio não informada pela API.</p>;
  }

  return (
    <div style={{ padding: 14, marginBottom: 18, border: "1px solid #e2e8f0", borderRadius: 10, background: state.background, color: state.color, fontSize: 12.5, lineHeight: 1.6 }}>
      <strong>{state.label}</strong>
      <div>Janela de envio: <strong>{window}</strong></div>
      {next && next !== window && <div>Próxima janela: {next}</div>}
      {checklist.submissionWindowStatus === 3 && <div>O envio continua permitido; novos documentos deste período enviados agora serão registrados com atraso.</div>}
    </div>
  );
}

export function DocumentSubmissionInfo({ document, showPeriod = true }: { document: SupplierDocument; showPeriod?: boolean }) {
  const window = formatSubmissionRange(document.submissionWindowStart, document.submissionWindowEnd);
  const period = formatSubmissionRange(document.referencePeriodStart, document.referencePeriodEnd);
  const result = getSubmissionResult(document.submittedLate);
  if (!window && !result && !(showPeriod && period)) return null;

  return (
    <div style={{ padding: "9px 11px", border: "1px solid #e2e8f0", borderRadius: 8, color: "#475569", fontSize: 11.5, lineHeight: 1.6, overflowWrap: "anywhere" }}>
      {showPeriod && period && <div><strong>Período de medição:</strong> {period}</div>}
      {window && <div><strong>Janela de envio:</strong> {window}</div>}
      {result && <div style={{ fontWeight: 600, color: document.submittedLate ? "#b45309" : "#15803d" }}>{result}</div>}
    </div>
  );
}
