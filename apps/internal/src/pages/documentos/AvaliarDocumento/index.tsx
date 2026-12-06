import { useConfirmation } from '../../../shared/components/confirmationContext';
import Breadcrumb, { type BreadcrumbItem } from "../../../shared/components/Breadcrumb";
import { DocumentPreviewSkeleton } from './AnalysisSkeletons';
import DocumentTable from './DocumentTable';
import AutomaticAnalysisCard from './AutomaticAnalysisCard';
import styles from './analysis.module.css';
import useScopedQuery from "../../../shared/hooks/useScopedQuery";
import { useFormOperation } from "../../../app/workSite/useOperation";
import Toast from '../../../shared/components/Toast';
import { useCallback, useEffect, useRef, useState } from "react";

import ReprovarDocumentoModal from "./components/ReprovarDocumentoModal";
import SolicitarCorrecaoModal from "./components/SolicitarCorrecaoModal";
import ConfirmarCorrecaoModal from "./components/ConfirmarCorrecaoModal";
import ConfirmarAprovacaoModal from "./components/ConfirmarAprovacaoModal";

import Header from "../../../shared/components/Header";
import Icon from "../../../shared/components/Icon";
import PageWrapper from "../../../shared/components/PageWrapper";
import StatusBadge from "../../../shared/components/StatusBadge";

import type { Screen } from "../../../shared/types/portal";
import type { WorkSite } from "../../../shared/types/worksite";
import type { Company } from "../../../shared/types/company";
import type {
  Document,
} from "../../../shared/types/document";

import {
  getDocumentsForScope,
  decideDocumentInScope,
  downloadDocument,
  getDocumentAnalysis,
} from "../../../shared/api/document";
import { getWorkSite } from "../../../shared/api/worksite";
import { getCompany } from "../../../shared/api/company";

// FORMATAÇÃO DE DATAS
function formatDateOnlyRange(start?: string | null, end?: string | null): string | null {
  if (!start || !end || !/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return null;
  return `${start.split('-').reverse().join('/')} a ${end.split('-').reverse().join('/')}`;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "Não informada";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("pt-BR");
}

function getStatus(status: number): string {
  return status === 1 ? 'pending' : status === 2 ? 'approved' : status === 3 ? 'rejected' : 'Situação desconhecida';
}

// TRADUÇÃO DO RESULTADO DA ANÁLISE
function getVerdict(value: string | null | undefined): string {
  switch (value?.toLowerCase()) {
    case "conforming":
      return "Conforme";

    case "nonconforming":
      return "Não conforme";

    case "needsattention":
      return "Requer atenção";

    default:
      return value || "Não disponível";
  }
}

type Props = {
  onNav: (s: Screen) => void;
  workSiteId?: number;
  invalidWorkSiteId?: boolean;
  companyId?: number;
  invalidCompanyId?: boolean;
  requestedDocumentId?: number;
  invalidDocumentId?: boolean;
  breadcrumbParents?: BreadcrumbItem[];
};

export default function AvaliarDocumentoPage({
  workSiteId,
  invalidWorkSiteId = false,
  companyId,
  invalidCompanyId = false,
  requestedDocumentId,
  invalidDocumentId = false,
  breadcrumbParents = [{ label: "Análise de Documentos", to: "/documentos/analise" }],
}: Props) {
  const confirm = useConfirmation();
  const contextualMode = workSiteId !== undefined || companyId !== undefined || invalidWorkSiteId || invalidCompanyId;
  const scopeKey = invalidWorkSiteId ? "invalid-worksite" : invalidCompanyId ? "invalid-supplier" : workSiteId !== undefined ? `worksite:${workSiteId}:supplier:${companyId ?? "all"}` : companyId !== undefined ? `supplier:${companyId}` : "global";
  const [documents, setDocuments] = useState<Document[]>([]);
  const [documentsScope, setDocumentsScope] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [documentSelectionError, setDocumentSelectionError] = useState<string | null>(null);
  const [contextNameState, setContextNameState] = useState<{ scope: string; name: string | null } | null>(null);

  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("asc");
  const itemsPerPage = 4;

  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [documentsError, setDocumentsError] = useState<string | null>(null);

  const [fileState, setFileState] = useState<{ key: string; url?: string; error?: string } | null>(null);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [fileVersion, setFileVersion] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const viewerRef = useRef<HTMLDivElement>(null);

  // ANÁLISE AUTOMÁTICA


  // APROVAÇÃO
  const [approving, setApproving] = useState(false);

  const [pendingApproval, setPendingApproval] = useState<{
    id: number;
    name: string;
  } | null>(null);

  // RESULTADO DAS DECISÕES
  const [decisionError, setDecisionError] = useState<string | null>(null);

  const [decisionSuccess, setDecisionSuccess] = useState<string | null>(null);

  // REPROVAÇÃO
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [rejectError, setRejectError] = useState<string | null>(null);

  // SOLICITAÇÃO DE CORREÇÃO
  const [showCorrectionModal, setShowCorrectionModal] = useState(false);
  const [sendingCorrection, setSendingCorrection] = useState(false);
  const [correctionError, setCorrectionError] = useState<string | null>(null);
  const [correctionReason, setCorrectionReason] = useState("");
  const correctionSubmitting = useRef(false);

  const [pendingCorrection, setPendingCorrection] = useState<{
    documentId: number;
    documentName: string;
    reason: string;
  } | null>(null);

  const { run: runOperation, finish: finishDecision } = useFormOperation(Boolean(pendingApproval || pendingCorrection || showCorrectionModal || correctionReason));

  const scopedDocuments = documentsScope === scopeKey ? documents : [];
  const scopedSelectedId = documentsScope === scopeKey ? selectedId : null;
  const scopedLoading = documentsScope !== scopeKey || loadingDocuments;
  const scopedError = documentsScope === scopeKey ? documentsError : null;
  const scopedContextName = contextNameState?.scope === scopeKey ? contextNameState.name : null;
  const doc = scopedDocuments.find((item) => item.id === scopedSelectedId) ?? null;

  const filteredDocuments = scopedDocuments.filter((item) => {
    if (statusFilter !== "all" && item.status !== Number(statusFilter)) return false;
    const search = appliedSearch.trim().toLocaleLowerCase("pt-BR");

    if (!search) return true;

    const searchableText = [
      item.documentTypeName,
      item.companyCorporateName,
      item.originalFileName,
      item.uploadedByName,
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("pt-BR");

    return searchableText.includes(search);
  });

  const sortedDocuments = [...filteredDocuments].sort((a, b) => {
    const nameComparison = (a.documentTypeName ?? "").localeCompare(
      b.documentTypeName ?? "",
      "pt-BR",
      { sensitivity: "base" }
    );

    if (nameComparison !== 0) return nameComparison;

    const companyComparison = (a.companyCorporateName ?? "").localeCompare(
      b.companyCorporateName ?? "",
      "pt-BR",
      { sensitivity: "base" }
    );

    return companyComparison !== 0 ? companyComparison : a.id - b.id;
  });

  if (sortOrder === "desc") sortedDocuments.reverse();

  const totalPages = Math.max(
    1,
    Math.ceil(sortedDocuments.length / itemsPerPage)
  );

  const paginatedDocuments = sortedDocuments.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Always resolve the explicit worksite, optionally intersecting the supplier.
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const requestScope = scopeKey;

    async function loadDocuments() {
      setLoadingDocuments(true);
      setDocumentsError(null);
      setDocumentSelectionError(null);
      setDocuments([]);
      setSelectedId(null);
      setCurrentPage(1);
      setContextNameState({ scope: requestScope, name: null });

      if (invalidWorkSiteId || invalidCompanyId) {
        setDocumentsError("O contexto de obra ou fornecedor na URL est\u00e1 ausente ou n\u00e3o \u00e9 v\u00e1lido.");
        setDocumentsScope(requestScope);
        setLoadingDocuments(false);
        return;
      }

      let contextName: string | null = null;
      try {
        if (workSiteId !== undefined) {
          const workSite: WorkSite = await getWorkSite(workSiteId, controller.signal);
          if (!active) return;
          contextName = workSite.name;
        } else if (companyId !== undefined) {
          const company: Company = await getCompany(companyId);
          if (!active) return;
          contextName = company.corporateName || company.tradeName || "Fornecedor";
        }
        setContextNameState({ scope: requestScope, name: contextName });

        if (workSiteId === undefined) throw new Error("Selecione uma obra para consultar documentos.");
        const result = await getDocumentsForScope({ workSiteId, companyId }, controller.signal);

        if (!active) return;
        setDocuments(result);
        if (invalidDocumentId) {
          setSelectedId(null);
          setDocumentSelectionError("O identificador do documento na URL n\u00e3o \u00e9 v\u00e1lido.");
        } else if (requestedDocumentId !== undefined) {
          const sortedResult = [...result].sort((a, b) => {
            const nameComparison = (a.documentTypeName ?? "").localeCompare(b.documentTypeName ?? "", "pt-BR", { sensitivity: "base" });
            if (nameComparison !== 0) return nameComparison;
            const companyComparison = (a.companyCorporateName ?? "").localeCompare(b.companyCorporateName ?? "", "pt-BR", { sensitivity: "base" });
            return companyComparison !== 0 ? companyComparison : a.id - b.id;
          });
          const selectedIndex = sortedResult.findIndex(document => document.id === requestedDocumentId);
          if (selectedIndex < 0) {
            setSelectedId(null);
            setDocumentSelectionError("Este documento n\u00e3o foi encontrado entre os documentos desta obra.");
          } else {
            setSelectedId(requestedDocumentId);
            setCurrentPage(Math.floor(selectedIndex / itemsPerPage) + 1);
          }
        }
        setDocumentsScope(requestScope);
      } catch (error) {
        if (!active) return;
        setContextNameState({ scope: requestScope, name: contextName });
        setDocuments([]);
        setDocumentsError(
          error instanceof Error
            ? error.message
            : "N\u00e3o foi poss\u00edvel carregar os documentos."
        );
        setDocumentsScope(requestScope);
      } finally {
        if (active) setLoadingDocuments(false);
      }
    }

    void loadDocuments();
    return () => {
      active = false;
      controller.abort();
    };
  }, [scopeKey, workSiteId, invalidWorkSiteId, companyId, invalidCompanyId, requestedDocumentId, invalidDocumentId]);

  const fileKey = scopeKey + ':' + scopedSelectedId + ':' + fileVersion;
  const fileUrl = fileState?.key === fileKey ? fileState.url ?? null : null;
  const loadingFile = scopedSelectedId !== null && fileState?.key !== fileKey;
  const fileError = viewerError ?? (fileState?.key === fileKey ? fileState.error ?? null : null);
  useEffect(() => {
    if (scopedSelectedId === null) return;
    const controller = new AbortController();
    let objectUrl: string | null = null;
    downloadDocument(scopedSelectedId, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setFileState({ key: fileKey, url: objectUrl });
    }).catch(error => {
      if (!controller.signal.aborted) setFileState({ key: fileKey, error: error instanceof Error ? error.message : 'Falha no documento.' });
    });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [scopedSelectedId, fileKey]);
  const analysisQuery = useCallback(async (signal: AbortSignal) => scopedSelectedId === null ? null : getDocumentAnalysis(scopedSelectedId, signal), [scopedSelectedId]);
  const analysisState = useScopedQuery(scopeKey + ':' + scopedSelectedId, analysisQuery);
  const analysis = analysisState.data ?? null;
  const loadingAnalysis = scopedSelectedId !== null && analysisState.loading;
  const analysisError = analysisState.error instanceof Error ? analysisState.error.message : null;

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(document.fullscreenElement === viewerRef.current);
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === viewerRef.current) {
        await document.exitFullscreen();
      } else if (!document.fullscreenElement) {
        await viewerRef.current?.requestFullscreen();
      }
    } catch {
      setViewerError("Não foi possível alterar o modo de tela cheia.");
    }
  }

  async function selectDocument(id: number) {
    if (approving || rejecting || sendingCorrection) return;
    if ((pendingApproval || pendingCorrection || showRejectModal || showCorrectionModal) && !(await confirm("Descartar a decisao em preparo?"))) return;
    setViewerError(null);
    setSelectedId(id);
    setDocumentSelectionError(null);

    setDecisionError(null);
    setDecisionSuccess(null);

    setShowRejectModal(false);
    setShowCorrectionModal(false);

    setPendingApproval(null);
    setPendingCorrection(null);
    setCorrectionReason("");

    setRejectError(null);
    setCorrectionError(null);
  }

  async function reloadCurrentDocumentList() {
    try {
      if (workSiteId === undefined) throw new Error("Contexto indisponivel.");
      const updatedDocuments = await getDocumentsForScope({ workSiteId, companyId });
      setDocuments(updatedDocuments);
      setDocumentsScope(scopeKey);
    } catch {
      setDecisionError("A decis\u00e3o foi registrada, mas n\u00e3o foi poss\u00edvel atualizar a lista. Recarregue a p\u00e1gina.");
    }
  }

  async function handleRejectDocument(reason: string) {
    if (!doc || rejecting || approving || sendingCorrection) {
      return;
    }

    const status = doc.status === 2 ? "approved" : doc.status === 3 ? "rejected" : "pending";

    if (status === "approved" || status === "rejected") {
      setRejectError("Este documento já possui uma decisão final.");
      return;
    }

    const documentId = doc.id;

    try {
      setRejecting(true);
      setRejectError(null);
      setDecisionError(null);
      setDecisionSuccess(null);

      await runOperation(async () => { await decideDocumentInScope({ workSiteId: workSiteId!, companyId }, documentId, "reject", reason); await reloadCurrentDocumentList(); });

      setShowRejectModal(false);


    } catch (error) {
      setRejectError(
        error instanceof Error
          ? error.message
          : "Não foi possível reprovar o documento."
      );
    } finally {
      setRejecting(false);
    }
  }

  async function closeCorrection() {
    if (sendingCorrection || correctionSubmitting.current) return;
    if (correctionReason.length > 0 && !(await confirm("Descartar o motivo de correção não salvo?"))) return;
    if (correctionSubmitting.current || !finishDecision()) return;
    setPendingCorrection(null);
    setShowCorrectionModal(false);
    setCorrectionReason("");
    setCorrectionError(null);
  }

  function handleRequestCorrection(reason: string) {
    if (!doc || sendingCorrection || correctionSubmitting.current || approving || rejecting) {
      return;
    }

    const status = getStatus(doc.status);

    if (status === "approved" || status === "rejected") {
      setCorrectionError("Este documento já possui uma decisão final.");
      return;
    }

    if (!reason.trim()) {
      setCorrectionError(
        "Informe o que precisa ser corrigido no documento."
      );
      return;
    }

    setCorrectionError(null);

    setPendingCorrection({
      documentId: doc.id,
      documentName: doc.documentTypeName ?? "Documento",
      reason: reason.trim(),
    });

    setShowCorrectionModal(false);
  }

  // CONFIRMAR SOLICITAÇÃO DE CORREÇÃO
  async function confirmRequestCorrection() {
    if (!pendingCorrection || sendingCorrection || correctionSubmitting.current || pendingCorrection.documentId !== doc?.id || doc.status !== 1) return;

    const { documentId, reason } = pendingCorrection;
    correctionSubmitting.current = true;

    try {
      setSendingCorrection(true);
      setCorrectionError(null);
      setDecisionError(null);
      setDecisionSuccess(null);

      const justification = `Correção solicitada: ${reason}`;

      // O BACKEND REGISTRA ESSA AÇÃO COMO REPROVAÇÃO
      await runOperation(async () => { await decideDocumentInScope({ workSiteId: workSiteId!, companyId }, documentId, "reject", justification); await reloadCurrentDocumentList(); });

      finishDecision();
      setPendingCorrection(null);
      setShowCorrectionModal(false);
      setCorrectionReason("");
      setDecisionSuccess("Correção registrada como reprovação, com a justificativa informada.");


    } catch (error) {
      setPendingCorrection(null);
      setShowCorrectionModal(true);

      setCorrectionError(
        error instanceof Error
          ? error.message
          : "Não foi possível registrar a solicitação."
      );
    } finally {
      correctionSubmitting.current = false;
      setSendingCorrection(false);
    }
  }

  // PREPARAR APROVAÇÃO
  function handleApproveDocument() {
    if (!doc || approving || rejecting || sendingCorrection) {
      return;
    }

    const status = getStatus(doc.status);

    if (status === "approved" || status === "rejected") {
      setDecisionError("Este documento já possui uma decisão final.");
      return;
    }

    setDecisionError(null);

    setPendingApproval({
      id: doc.id,
      name: doc.documentTypeName ?? "Documento",
    });
  }

  async function confirmApproveDocument() {
    if (!pendingApproval || approving || pendingApproval.id !== doc?.id || doc.status !== 1) return;

    const documentId = pendingApproval.id;

    try {
      setApproving(true);
      setDecisionError(null);
      setDecisionSuccess(null);

      await runOperation(async () => { await decideDocumentInScope({ workSiteId: workSiteId!, companyId }, documentId, "approve"); await reloadCurrentDocumentList(); });

      setPendingApproval(null);


    } catch (error) {
      setDecisionError(
        error instanceof Error
          ? error.message
          : "Não foi possível aprovar o documento."
      );

      setPendingApproval(null);
    } finally {
      setApproving(false);
    }
  }

  const finalStatus = doc ? getStatus(doc.status) : "pending";

  const hasFinalDecision =
    finalStatus !== "pending";

  const processing = approving || rejecting || sendingCorrection;

  return (
    <>
      <Header
        title={contextualMode ? (workSiteId === undefined && scopedContextName ? `Análise de Documentos — ${scopedContextName}` : "Análise de Documentos") : "Análise de Documento"}
        subtitle={
          contextualMode
            ? "Documentos relacionados a esta obra"
            : doc
              ? (doc.documentTypeName ?? "Documento")
              : "Consultar e analisar documentos enviados"
        }
      />

      <PageWrapper>
        {(doc || requestedDocumentId !== undefined || invalidDocumentId || breadcrumbParents[0]?.to !== "/documentos/analise") && <Breadcrumb items={[...breadcrumbParents.map((item, index) => companyId && index === breadcrumbParents.length - 1 && doc?.companyCorporateName ? { ...item, label: doc.companyCorporateName } : item), { label: doc?.documentTypeName || doc?.originalFileName || (requestedDocumentId !== undefined || invalidDocumentId ? loadingDocuments ? "Documento" : "Documento indisponível" : "Análise de Documentos") }]} />}
        {decisionError && (
          <div
            className="card"
            role="alert"
            style={{
              marginBottom: 16,
              color: "#b91c1c",
              border: "1px solid #fca5a5",
            }}
          >
            {decisionError}
          </div>
        )}

        {!scopedLoading && scopedError && (
          <div
            className="card"
            role="alert"
            style={{
              marginBottom: 16,
              color: "#b91c1c",
            }}
          >
            {scopedError}
          </div>
        )}

        {!scopedLoading && documentSelectionError && (
          <div className="card" role="alert" style={{ marginBottom: 16, color: "#b91c1c" }}>
            {documentSelectionError}
          </div>
        )}

        {!scopedError && <DocumentTable key={scopeKey} documents={paginatedDocuments} total={filteredDocuments.length} loading={scopedLoading} selectedId={scopedSelectedId}
          search={searchText} onSearch={setSearchText} onApplySearch={() => { setAppliedSearch(searchText); setCurrentPage(1); }}
          status={statusFilter} onStatus={value => { setStatusFilter(value); setCurrentPage(1); }}
          order={sortOrder} onOrder={value => { setSortOrder(value); setCurrentPage(1); }}
          page={currentPage} pages={totalPages} onPage={setCurrentPage} onSelect={id => void selectDocument(id)} />}

        {doc && <div className={styles.workspace}>
          <section ref={viewerRef} className={`card ${styles.viewer}`} aria-label="Visualização do documento" aria-busy={loadingFile}>
            <div className={styles.viewerHeader}>
              <h3><Icon name="file" size={18} />Visualização do Documento</h3>
              <div className={styles.viewerActions}>
                <button type="button" className="btn btn-ghost btn-sm" disabled={loadingFile} onClick={() => setFileVersion(value => value + 1)}><Icon name="refresh" size={13} />Recarregar</button>
                <button type="button" className={isFullscreen ? "btn btn-ghost btn-sm btn-return" : "btn btn-ghost btn-sm"} disabled={!fileUrl} onClick={() => void toggleFullscreen()}><Icon name={isFullscreen ? "minimize" : "eye"} size={13} />{isFullscreen ? "Sair da tela cheia" : "Tela cheia"}</button>
              </div>
            </div>
            <div className={styles.preview}>
              {loadingFile ? <DocumentPreviewSkeleton /> : fileError ? <span role="alert" className={styles.error}>{fileError}</span> : fileUrl ? doc.contentType?.startsWith("image/") ? <img src={fileUrl} alt={doc.originalFileName ?? "Documento"} /> : <iframe src={fileUrl} title={doc.originalFileName ?? "Documento"} /> : <span>Arquivo indisponível.</span>}
            </div>
          </section>
          <div className={styles.rightColumn}>
            <section className={`card ${styles.panel}`} aria-labelledby="document-metadata-title">
              <div className={styles.panelHeading}><h3 id="document-metadata-title"><Icon name="file" size={18} />Metadados do Documento</h3></div>
              <dl className={styles.metadata}>
                {[
                  {label:'Tipo',value:doc.documentTypeName,icon:'file'},
                  {label:'Fornecedor',value:doc.companyCorporateName,icon:'users'},
                  {label:'Obra',value:doc.workSiteName,icon:'building'},
                  {label:'Enviado em',value:formatDate(doc.createdAt),icon:'calendar'},
                  {label:'Validade',value:formatDate(doc.expirationDate),icon:'calendar'},
                ].map(item => <div key={item.label}><dt><Icon name={item.icon} size={13} />{item.label}</dt><dd>{item.value || 'Não informado'}</dd></div>)}
                 {formatDateOnlyRange(doc.referencePeriodStart, doc.referencePeriodEnd) && <div><dt><Icon name="calendar" size={13} />Período de medição</dt><dd>{formatDateOnlyRange(doc.referencePeriodStart, doc.referencePeriodEnd)}</dd></div>}
                 {formatDateOnlyRange(doc.submissionWindowStart, doc.submissionWindowEnd) && <div><dt><Icon name="calendar" size={13} />Janela de envio</dt><dd>{formatDateOnlyRange(doc.submissionWindowStart, doc.submissionWindowEnd)}</dd></div>}
                 {typeof doc.submittedLate === 'boolean' && <div><dt><Icon name="clock" size={13} />Prazo de envio</dt><dd style={{ color: doc.submittedLate ? '#b45309' : '#15803d', fontWeight: 600 }}>{doc.submittedLate ? 'Enviado com atraso' : 'Enviado sem atraso'}</dd></div>}
                <div><dt><Icon name="info" size={13} />Status</dt><dd><StatusBadge status={finalStatus} /></dd></div>
              </dl>
            </section>
            <AutomaticAnalysisCard analysis={analysis} loading={loadingAnalysis} error={analysisError} verdict={getVerdict(analysis?.verdictDescription)} />
            <section className={`card ${styles.panel}`} aria-labelledby="document-decision-title">
              <div className={styles.panelHeading}><h3 id="document-decision-title"><Icon name="check" size={18} />Decisão</h3></div>
              <p className={styles.subtitle}>Conclua a análise deste documento.</p>
              <div className={styles.decisions}>
                <button type="button" className="btn btn-success" onClick={() => handleApproveDocument()} disabled={processing || hasFinalDecision}><Icon name="check" size={20} /><strong>{approving ? "Aprovando..." : "Aprovar documento"}</strong><small>Confirmar a aprovação do documento.</small></button>
                <button type="button" className="btn btn-secondary" onClick={() => { setCorrectionError(null); setShowCorrectionModal(true); }} disabled={processing || hasFinalDecision}><Icon name="edit" size={20} /><strong>Solicitar correção</strong><small>Informar os ajustes necessários.</small></button>
                <button type="button" className="btn decision-reject" onClick={() => { setRejectError(null); setShowRejectModal(true); }} disabled={processing || hasFinalDecision}><Icon name="x" size={20} /><strong>Reprovar documento</strong><small>Registrar o motivo da reprovação.</small></button>
              </div>
            </section>
          </div>
        </div>}
      </PageWrapper>

      {/* MODAL DE REPROVAÇÃO */}

      {showRejectModal && doc && (
        <ReprovarDocumentoModal
          doc={{
            name: doc.documentTypeName ?? "Documento",
            person: doc.companyCorporateName ?? "",
          }}
          onClose={() => setShowRejectModal(false)}
          onConfirm={handleRejectDocument}
          loading={rejecting}
          error={rejectError}
        />
      )}

      {/* MODAL DE SOLICITAÇÃO DE CORREÇÃO */}

      {showCorrectionModal && doc && (
        <SolicitarCorrecaoModal
          doc={{
            name: doc.documentTypeName ?? "Documento",
            person: doc.companyCorporateName ?? "",
          }}
          onClose={() => void closeCorrection()}
          onConfirm={handleRequestCorrection}
          reason={correctionReason}
          onReasonChange={setCorrectionReason}
          loading={sendingCorrection}
          error={correctionError}
        />
      )}

      {/* CONFIRMAÇÃO DA CORREÇÃO */}

      {pendingCorrection && (
        <ConfirmarCorrecaoModal
          documentName={pendingCorrection.documentName}
          reason={pendingCorrection.reason}
          loading={sendingCorrection}
          onCancel={() => {
            if (correctionSubmitting.current) return;
            setPendingCorrection(null);
            setShowCorrectionModal(true);
          }}
          onConfirm={() => void confirmRequestCorrection()}
        />
      )}

      {/* CONFIRMAÇÃO DA APROVAÇÃO */}

      {pendingApproval && (
        <ConfirmarAprovacaoModal
          documentName={pendingApproval.name}
          loading={approving}
          onCancel={() => setPendingApproval(null)}
          onConfirm={() => void confirmApproveDocument()}
        />
      )}
      {decisionSuccess && <Toast message={decisionSuccess} onClose={() => setDecisionSuccess(null)} />}
    </>
  );
}
