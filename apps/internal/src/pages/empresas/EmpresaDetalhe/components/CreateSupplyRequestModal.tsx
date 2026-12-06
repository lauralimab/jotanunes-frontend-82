import { useConfirmation } from '../../../../shared/components/confirmationContext';
import RequestWorkSiteCombobox from './RequestWorkSiteCombobox';
import Icon from '../../../../shared/components/Icon';
import Skeleton from '../../../../shared/components/Skeleton';
import {
  validateSupplyRequestDraft,
  getInitialDocumentSelection,
  getSupplyRequestPeriodError,
} from "../../../../shared/domain/supplyRequestDraft";
import { useWorkSite } from "../../../../app/workSite/context";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useFormOperation } from "../../../../app/workSite/useOperation";
import { getWorkSite } from "../../../../shared/api/worksite";
import ModalSurface from '../../../../shared/components/ModalSurface';
import NovoFornecedorModal from '../../Empresas/components/NovoFornecedorModal';

import {
  createSupplyRequest,
  getSupplyRequestDocumentOptions,
} from "../../../../shared/api/supplyRequest";

import {
  getWorkSites,
} from "../../../../shared/api/worksite";
import { getCompanies } from "../../../../shared/api/company";

import Select from "../../../../shared/components/Select";

import type {
  DocumentOption,
  DocumentOptions,
  SupplierType,
} from "../../../../shared/types/supplyRequest";

import type {
  WorkSite,
} from "../../../../shared/types/worksite";
import type { Company } from "../../../../shared/types/company";
import styles from "./CreateSupplyRequestModal.module.css";

type Props = ({ mode?: "supplier"; companyId: number; supplierType: SupplierType | 3 } | { mode: "worksite"; workSite: WorkSite }) & {
  onClose: () => void;
  onCreated: () => void;
  initialWorkSiteId?: number;
};

type DocumentGroupProps = {
  title: string;
  description: string;
  items: DocumentOption[];
  selectedIds: Set<number>;
  onToggle: (
    documentTypeId: number,
  ) => void;
};

// Formato de exibicao brasileiro, sem alterar o formato da API.
function maskBrazilianDate(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4, 8)]
    .filter(Boolean)
    .join("/");
}

function toIsoDate(value: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return "";
  const [, day, month, year] = match;
  return `${year}-${month}-${day}`;
}

function DocumentGroup({
  title,
  description,
  items,
  selectedIds,
  onToggle,
}: DocumentGroupProps) {
  if (!items.length) {
    return null;
  }

  return (
    <section
      style={{
        border:
          "1px solid #e5e7eb",
        borderRadius: 10,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "12px 14px",
          background: "#f9fafb",
          borderBottom:
            "1px solid #e5e7eb",
        }}
      >
        <div
          style={{
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          {title}
        </div>

        <div
          style={{
            marginTop: 3,
            fontSize: 11.5,
            color: "#6b7280",
          }}
        >
          {description}
        </div>
      </div>

      {items.map((item) => {
        const checked =
          selectedIds.has(
            item.documentTypeId,
          );

        return (
          <label
            key={
              item.documentTypeId
            }
            style={{
              display: "flex",
              gap: 10,
              padding: "12px 14px",
              alignItems: "flex-start",
              borderBottom:
                "1px solid #f3f4f6",
              cursor: "pointer",
            }}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() =>
                onToggle(
                  item.documentTypeId,
                )
              }
              style={{
                marginTop: 3,
              }}
            />

            <div
              style={{
                flex: 1,
                minWidth: 0,
              }}
            >
              <div
                style={{
                  display: "flex",
                  gap: 6,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <span
                  style={{
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: "#374151",
                  }}
                >
                  {
                    item.documentTypeName
                  }
                </span>

                {item.suggested && (
                  <span
                    style={{
                      padding:
                        "2px 6px",
                      borderRadius: 999,
                      fontSize: 9.5,
                      fontWeight: 700,
                      background:
                        "#e0f2fe",
                      color:
                        "#0369a1",
                    }}
                  >
                    Sugerido
                  </span>
                )}

                {item.isConditional && (
                  <span
                    style={{
                      padding:
                        "2px 6px",
                      borderRadius: 999,
                      fontSize: 9.5,
                      fontWeight: 700,
                      background:
                        "#fef3c7",
                      color:
                        "#92400e",
                    }}
                  >
                    Condicional
                  </span>
                )}

                {item.companyAlreadyHas && (
                  <span
                    style={{
                      padding:
                        "2px 6px",
                      borderRadius: 999,
                      fontSize: 9.5,
                      fontWeight: 700,
                      background:
                        "#dcfce7",
                      color:
                        "#15803d",
                    }}
                  >
                    Já entregue
                  </span>
                )}
              </div>

              <div
                style={{
                  marginTop: 3,
                  fontSize: 10.5,
                  color: "#9ca3af",
                }}
              >
                Código:{" "}
                {
                  item.documentTypeCode
                }
              </div>

              {item.conditionDescription && (
                <div
                  style={{
                    marginTop: 5,
                    fontSize: 11.5,
                    color: "#6b7280",
                  }}
                >
                  {
                    item.conditionDescription
                  }
                </div>
              )}
            </div>
          </label>
        );
      })}
    </section>
  );
}

export default function CreateSupplyRequestModal(props: Props) {
  const confirm = useConfirmation();
  const modalTitleId = useId();
  const { activeWorkSiteId } = useWorkSite();
  const isWorkSiteMode = props.mode === "worksite";
  const originId = isWorkSiteMode ? props.workSite.id : props.initialWorkSiteId ?? activeWorkSiteId;
  const [requestType, setRequestType] = useState<SupplierType>(1);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [creatingSupplier, setCreatingSupplier] = useState(false);
  const [resumingSupplier, setResumingSupplier] = useState(false);
  const [registrationNotice, setRegistrationNotice] = useState('');
  const supplierInputRef = useRef<HTMLInputElement>(null);
  const restoreSupplierFocus = useRef(false);
  const restoredDocumentSelection = useRef<{ companyId: number; ids: Set<number> } | null>(null);
  useEffect(() => {
    if (resumingSupplier) {
      // Let the registration dialog finish its native close/overflow cleanup before reopening.
      const frame = requestAnimationFrame(() => setResumingSupplier(false));
      return () => cancelAnimationFrame(frame);
    }
    if (!creatingSupplier && restoreSupplierFocus.current) {
      const frame = requestAnimationFrame(() => {
        supplierInputRef.current?.focus();
        restoreSupplierFocus.current = false;
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [creatingSupplier, resumingSupplier]);
  const companyId = isWorkSiteMode ? selectedCompany?.id ?? null : props.companyId;
  const companyType = isWorkSiteMode ? selectedCompany?.supplierType ?? null : props.supplierType;
  const supplierType = companyType === 3 ? requestType : companyType;
  const [workSiteId, setWorkSiteId] = useState(originId ? String(originId) : "");
  const [requiredWorkerCount, setRequiredWorkerCount] = useState("");
  const [startDateInput, setStartDateInput] = useState("");
  const [endDateInput, setEndDateInput] = useState("");
  const startDate = toIsoDate(startDateInput);
  const endDate = toIsoDate(endDateInput);
  const periodFieldError =
    supplierType === 2 && startDate && endDate
      ? getSupplyRequestPeriodError(supplierType, startDate, endDate)
      : null;
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [workSiteResult, setWorkSiteResult] = useState<{ sites: WorkSite[]; error?: unknown } | null>(null);
  const [documentResult, setDocumentResult] = useState<{ key: string; options?: DocumentOptions; error?: unknown } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [supplierSearch, setSupplierSearch] = useState("");
  const [supplierResults, setSupplierResults] = useState<Company[]>([]);
  const [supplierTotalPages, setSupplierTotalPages] = useState(0);
  const [supplierPageNumber, setSupplierPageNumber] = useState(1);
  const [supplierLoading, setSupplierLoading] = useState(false);
  const [supplierError, setSupplierError] = useState("");
  const [supplierMenuOpen, setSupplierMenuOpen] = useState(false);
  const [activeSupplierIndex, setActiveSupplierIndex] = useState(-1);
  const supplierSearchVersion = useRef(0);
  const supplierLoadingMore = useRef(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    getWorkSites(controller.signal)
      .then(sites => { if (active) setWorkSiteResult({ sites }); })
      .catch(cause => { if (active) setWorkSiteResult({ sites: [], error: cause }); });
    return () => { active = false; controller.abort(); };
  }, [isWorkSiteMode]);

  const documentKey = companyId && supplierType && workSiteId ? `${workSiteId}:${companyId}:${supplierType}` : "";
  useEffect(() => {
    if (!documentKey || companyId === null || supplierType === null) return;
    let active = true;
    const controller = new AbortController();
    getSupplyRequestDocumentOptions(companyId, supplierType, controller.signal)
      .then(options => {
        if (!active) return;
        setDocumentResult({ key: documentKey, options });
        const allItems = [...options.companyOnboarding, ...options.companyRecurring, ...options.workerOnboarding, ...options.workerRecurring];
        const restored = restoredDocumentSelection.current;
        if (restored?.companyId === companyId) {
          setSelectedIds(new Set(allItems.filter(item => restored.ids.has(item.documentTypeId)).map(item => item.documentTypeId)));
          restoredDocumentSelection.current = null;
        } else {
          setSelectedIds(
            getInitialDocumentSelection(options),
          );
        }
      })
      .catch(cause => { if (active) setDocumentResult({ key: documentKey, error: cause }); });
    return () => { active = false; controller.abort(); };
  }, [documentKey, companyId, supplierType]);

  const documentState = documentResult?.key === documentKey ? documentResult : null;
  const options = documentState?.options ?? null;
  const documentLoading = Boolean(documentKey) && documentState === null;
  const workSites = workSiteResult?.sites ?? [];
  const workSiteLoading = workSiteResult === null;
  const loadError = workSiteResult?.error ? workSiteResult.error : documentState?.error;
  const loading = workSiteLoading;
  const [dirty, setDirty] = useState(false);
  const { run: runOperation, finish: finishOperation } = useFormOperation(dirty);
  const submitRef = useRef(false);
  const onClose = async () => {
    if (saving || submitRef.current || (dirty && !(await confirm('Descartar alterações da solicitação?')))) return;
    if (submitRef.current || !finishOperation()) return;
    setDirty(false);
    props.onClose();
  };
  const onCreated = props.onCreated;

  const searchSuppliers = useCallback(async (query: string, pageNumber: number, append: boolean, version: number) => {
    setSupplierLoading(true);
    setSupplierError("");
    try {
      const results = await Promise.allSettled([
        getCompanies({ pageNumber, pageSize: 10, corporateName: query }),
        getCompanies({ pageNumber, pageSize: 10, tradeName: query }),
      ]);
      if (version !== supplierSearchVersion.current) return;
      const pages = results.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
      if (!pages.length) throw results.find(result => result.status === "rejected")?.reason ?? new Error("Não foi possível pesquisar fornecedores.");
      const companies = pages.flatMap(page => page.items).filter((company, index, all) => all.findIndex(item => item.id === company.id) === index);
      setSupplierResults(current => append
        ? [...current, ...companies.filter(company => !current.some(item => item.id === company.id))]
        : companies);
      setSupplierTotalPages(Math.max(...pages.map(page => page.totalPages)));
      setSupplierPageNumber(pageNumber);
      setSupplierError(results.some(result => result.status === "rejected") ? "Parte dos resultados não pôde ser carregada." : "");
    } catch (cause) {
      if (version !== supplierSearchVersion.current) return;
      if (!append) setSupplierResults([]);
      setSupplierError(cause instanceof Error ? cause.message : "Não foi possível pesquisar fornecedores.");
    } finally {
      if (version === supplierSearchVersion.current) setSupplierLoading(false);
      if (version === supplierSearchVersion.current) supplierLoadingMore.current = false;
    }
  }, []);

  useEffect(() => {
    if (!isWorkSiteMode) return;
    if (selectedCompany) return;
    const query = supplierSearch.trim();
    const version = ++supplierSearchVersion.current;
    supplierLoadingMore.current = false;
    if (!query) return;
    const timer = window.setTimeout(() => { void searchSuppliers(query, 1, false, version); }, 300);
    return () => window.clearTimeout(timer);
  }, [supplierSearch, selectedCompany, isWorkSiteMode, searchSuppliers]);

  function loadMoreSuppliers() {
    if (supplierLoading || supplierLoadingMore.current || supplierPageNumber >= supplierTotalPages) return;
    supplierLoadingMore.current = true;
    void searchSuppliers(supplierSearch.trim(), supplierPageNumber + 1, true, supplierSearchVersion.current);
  }

  function selectSupplier(company: Company, preserveDraft = false) {
    supplierSearchVersion.current += 1;
    setSelectedCompany(company);
    setSupplierSearch(company.corporateName || company.tradeName || `Fornecedor #${company.id}`);
    setSupplierMenuOpen(false);
    setSupplierLoading(false);
    if (preserveDraft) restoredDocumentSelection.current = options ? { companyId: company.id, ids: new Set(selectedIds) } : null;
    else {
      restoredDocumentSelection.current = null;
      setRequiredWorkerCount("");
      setStartDateInput("");
      setEndDateInput("");
      setRegistrationNotice('');
    }
    setSelectedIds(new Set());
    setError("");
  }

  function resumeRequest(company?: Company) {
    restoreSupplierFocus.current = true;
    setResumingSupplier(true);
    setCreatingSupplier(false);
    if (!company) return;
    if (Number.isSafeInteger(company.id) && company.id > 0 && [1, 2, 3].includes(company.supplierType)) {
      selectSupplier(company, true);
      setDirty(true);
      setRegistrationNotice('Fornecedor cadastrado e selecionado. O vínculo com a obra será criado somente ao salvar a solicitação.');
    } else {
      setSelectedCompany(null);
      setSelectedIds(new Set());
      setSupplierSearch(company.corporateName || company.tradeName || '');
      setDirty(true);
      setRegistrationNotice('Fornecedor cadastrado. Pesquise e selecione o cadastro para continuar a solicitação.');
    }
  }

  function clearSupplier() {
    setRegistrationNotice('');
    supplierSearchVersion.current += 1;
    setSelectedCompany(null);
    setSupplierSearch("");
    setSupplierResults([]);
    setSupplierMenuOpen(false);
    setSupplierLoading(false);
    setSelectedIds(new Set());
    setRequiredWorkerCount("");
    setStartDateInput("");
    setEndDateInput("");
    setError("");
  }

  const totalDocuments =
    useMemo(() => {
      if (!options) {
        return 0;
      }

      return (
        options.companyOnboarding
          .length +
        options.companyRecurring
          .length +
        options.workerOnboarding
          .length +
        options.workerRecurring
          .length
      );
    }, [options]);

  function toggleDocument(
    documentTypeId: number,
  ) {
    setDirty(true);
    setSelectedIds(
      (current) => {
        const next =
          new Set(current);

        if (
          next.has(documentTypeId)
        ) {
          next.delete(
            documentTypeId,
          );
        } else {
          next.add(
            documentTypeId,
          );
        }

        return next;
      },
    );
  }

  async function handleSubmit() {
    if (submitRef.current || saving) return;
    const requestWorkSiteId = Number(workSiteId);
    if (!requestWorkSiteId) {
      setError(
        "Selecione uma obra.",
      );
      return;
    }

    if (!companyId || !supplierType) {
      setError("Selecione um fornecedor.");
      return;
    }

    if (!options) {
      setError("Aguarde o carregamento dos documentos do fornecedor.");
      return;
    }

    const workerCount =
      requiredWorkerCount.trim()
        ? Number(
          requiredWorkerCount,
        )
        : null;

    if (
      supplierType === 2 &&
      workerCount !== null &&
      (
        !Number.isInteger(
          workerCount,
        ) ||
        workerCount < 0
      )
    ) {
      setError(
        "Informe uma quantidade válida de trabalhadores.",
      );
      return;
    }

    const periodError = getSupplyRequestPeriodError(
      supplierType,
      supplierType === 2 ? startDate : null,
      supplierType === 2 ? endDate : null,
    );

    if (periodError) {
      setError(periodError);
      return;
    }

    setSaving(true);
    setError("");

    try {
      submitRef.current = true;
      await runOperation(async () => {
        const verifiedSite = await getWorkSite(requestWorkSiteId);
        if (!verifiedSite || verifiedSite.id !== requestWorkSiteId || documentState?.key !== documentKey) throw new Error("Revalide a obra e os documentos antes de salvar.");
        await createSupplyRequest(validateSupplyRequestDraft({
          companyId,
          workSiteId: requestWorkSiteId,
          supplierType,
          requiredWorkerCount:
            supplierType === 2
              ? workerCount
              : null,
          ...(supplierType === 2
            ? { startDate, endDate }
            : {}),
          requiredDocumentTypeIds:
            Array.from(
              selectedIds,
            ),
        }, options));

      });
      onCreated();
      props.onClose();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível criar a solicitação.",
      );
    } finally {
      submitRef.current = false;
      setSaving(false);
    }
  }

  // Keep this component's draft alive, with only one native modal mounted at a time.
  if (creatingSupplier) return <NovoFornecedorModal onClose={() => resumeRequest()} onSaved={resumeRequest} />;
  if (resumingSupplier) return null;

  return (
    <ModalSurface labelledBy={modalTitleId} busy={saving} onClose={onClose}
      onChange={() => setDirty(true)}
    >
      <div
        className={`modal-box ${styles.dialog}`}
        onClick={(event) =>
          event.stopPropagation()
        }
      >
        <div className={styles.header}>
          <div>
            <h3 id={modalTitleId} className={styles.title}>
              Nova solicitação
            </h3>

            <p className={styles.description}>
              {isWorkSiteMode ? "A obra de origem está preenchida e pode ser alterada. Selecione o fornecedor e os documentos exigidos." : "Defina a obra e os documentos que serão exigidos do fornecedor."}
            </p>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-icon btn-return"
            aria-label="Fechar modal"
            onClick={onClose}
            disabled={saving}
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className={styles.body} aria-busy={loading}>
          {loading ? (
            <div role="status" aria-label="Carregando dados da solicitação" className={`${styles.fields} ${isWorkSiteMode ? styles.worksiteFields : ""}`}>
              {(isWorkSiteMode ? [0, 1] : [0]).map(field => <div key={field} className={styles.skeletonField}>
                <Skeleton width="35%" height={12} />
                <Skeleton width="100%" height={40} borderRadius={8} />
              </div>)}
            </div>
          ) : !workSiteResult?.error ? (
            <>
              <div className={`${styles.fields} ${isWorkSiteMode ? styles.worksiteFields : ""}`}>
                <RequestWorkSiteCombobox sites={workSites} value={workSiteId} disabled={saving}
                  onChange={value => {
                    setWorkSiteId(value);
                    setSelectedIds(new Set());
                    setRequiredWorkerCount("");
                    setStartDateInput("");
                    setEndDateInput("");
                    setError("");
                    setDirty(true);
                  }} />

                {isWorkSiteMode && <div className={styles.supplierPicker}>
                  <label htmlFor="supply-request-supplier-search" style={{ display: "block", fontSize: 11.5, fontWeight: 600, color: "#6b7280" }}>Fornecedor</label>
                  <div className={styles.supplierCombobox}>
                    <input
                      ref={supplierInputRef}
                      id="supply-request-supplier-search"
                      className={`input-base ${styles.supplierInput}`}
                      type="text"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={supplierMenuOpen}
                      aria-controls="supply-request-supplier-options"
                      aria-activedescendant={activeSupplierIndex >= 0 ? `supply-request-supplier-option-${activeSupplierIndex}` : undefined}
                      placeholder="Digite o nome do fornecedor..."
                      value={selectedCompany ? (selectedCompany.corporateName || selectedCompany.tradeName || `Fornecedor #${selectedCompany.id}`) : supplierSearch}
                      onFocus={() => { if (!selectedCompany && supplierSearch.trim()) setSupplierMenuOpen(true); }}
                      onBlur={() => setSupplierMenuOpen(false)}
                      onChange={event => {
                        if (selectedCompany) {
                          setSelectedCompany(null);
                          setSelectedIds(new Set());
                          setRequiredWorkerCount("");
                          setStartDateInput("");
                          setEndDateInput("");
                          setError("");
                        }
                        supplierSearchVersion.current += 1;
                        setRegistrationNotice('');
                        setSupplierSearch(event.target.value);
                        setSupplierResults([]);
                        setSupplierTotalPages(0);
                        setSupplierPageNumber(1);
                        setSupplierLoading(Boolean(event.target.value.trim()));
                        setSupplierError("");
                        setActiveSupplierIndex(-1);
                        setSupplierMenuOpen(Boolean(event.target.value.trim()));
                      }}
                      onKeyDown={event => {
                        if (event.key === "ArrowDown") {
                          event.preventDefault();
                          setSupplierMenuOpen(true);
                          setActiveSupplierIndex(index => Math.min(index + 1, supplierResults.length - 1));
                        } else if (event.key === "ArrowUp") {
                          event.preventDefault();
                          setActiveSupplierIndex(index => Math.max(index - 1, 0));
                        } else if (event.key === "Enter" && supplierMenuOpen && activeSupplierIndex >= 0) {
                          event.preventDefault();
                          const company = supplierResults[activeSupplierIndex];
                          if (company) selectSupplier(company);
                        } else if (event.key === "Escape" && supplierMenuOpen) {
                          event.preventDefault(); event.stopPropagation(); setSupplierMenuOpen(false);
                        }
                      }}
                    />
                    {selectedCompany && <button type="button" className={styles.supplierClear} aria-label="Limpar fornecedor selecionado" onClick={clearSupplier}>{"\u00d7"}</button>}
                    {supplierMenuOpen && !selectedCompany && <div id="supply-request-supplier-options" className={styles.supplierOptions} role="listbox" aria-label="Fornecedores encontrados" onScroll={event => {
                      const element = event.currentTarget;
                      if (element.scrollHeight - element.scrollTop - element.clientHeight < 40) loadMoreSuppliers();
                    }}>
                      {supplierResults.map((company, index) => <button
                        key={company.id}
                        id={`supply-request-supplier-option-${index}`}
                        type="button"
                        className={styles.supplierOption}
                        role="option"
                        aria-selected={activeSupplierIndex === index}
                        onMouseDown={event => event.preventDefault()}
                        onMouseEnter={() => setActiveSupplierIndex(index)}
                        onClick={() => selectSupplier(company)}
                      >{company.corporateName || company.tradeName || `Fornecedor #${company.id}`}</button>)}
                      {supplierLoading && <div className={styles.supplierStatus} role="status">Carregando fornecedores...</div>}
                      {supplierError && <div className={`${styles.supplierStatus} ${styles.supplierError}`} role="alert">{supplierError}</div>}
                      {!supplierLoading && !supplierError && supplierSearch.trim() && !supplierResults.length && <div className={styles.supplierStatus} role="status">Nenhum fornecedor encontrado</div>}
                    </div>}
                  </div>
                  <button type="button" className={styles.registerSupplier} disabled={saving}
                    onClick={() => { setSupplierMenuOpen(false); setRegistrationNotice(''); setCreatingSupplier(true); }}><Icon name="plus" size={13} />Fornecedor não encontrado? Cadastrar novo</button>
                  {registrationNotice && <p className={styles.registrationNotice} role="status">{registrationNotice}</p>}
                </div>}

                {companyType !== null && <div className={styles.supplyTypeField}>
                  <label
                    style={{
                      display: "block",
                      marginBottom: 6,
                      fontSize: 11.5,
                      fontWeight: 600,
                      color: "#6b7280",
                    }}
                  >
                    Tipo de fornecimento
                  </label>

                  {companyType === 3 ? <Select label="Tipo de fornecimento da solicitação" value={String(requestType)} options={[{ value: "1", label: "Material" }, { value: "2", label: "Mão de obra" }]} disabled={saving} onChange={value => {
                    setRequestType(Number(value) as SupplierType);
                    setSelectedIds(new Set());
                    setStartDateInput("");
                    setEndDateInput("");
                    setError("");
                    setDirty(true);
                  }} /> : isWorkSiteMode ? <input
                    className={`input-base ${styles.fixedField}`}
                    aria-label="Tipo de fornecimento"
                    disabled
                    value={supplierType === 1 ? "Material" : supplierType === 2 ? "Mão de obra" : "Selecione um fornecedor"}
                  /> : <div
                    className="input-base"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      minHeight: 38,
                      background: "#f9fafb",
                      color: "#374151",
                    }}
                  >
                    {supplierType === 1 ? "Material" : supplierType === 2 ? "Mão de obra" : "Selecione um fornecedor"}
                  </div>}
                </div>}

                {supplierType === 2 && (
                  <div>
                    <label
                      htmlFor="required-worker-count"
                      style={{
                        display: "block",
                        marginBottom: 6,
                        fontSize: 11.5,
                        fontWeight: 600,
                        color: "#6b7280",
                      }}
                    >
                      Quantidade de
                      trabalhadores
                    </label>

                    <input
                      id="required-worker-count"
                      type="number"
                      min="0"
                      step="1"
                      className="input-base"
                      placeholder="Ex.: 10"
                      value={
                        requiredWorkerCount
                      }
                      onChange={(event) =>
                        setRequiredWorkerCount(
                          event.target
                            .value,
                        )
                      }
                    />
                  </div>
                )}

                {supplierType === 2 && (
                  <div className={styles.periodSection}>
                    <div className={styles.periodTitle}>
                      Período de prestação de serviço
                    </div>

                    <p className={styles.periodDescription}>
                      Informe o período contratado para a prestação
                      dos serviços de mão de obra.
                    </p>

                    <div className={styles.periodFields}>
                      <div>
                        <label
                          htmlFor="supply-start-date"
                          className={styles.fieldLabel}
                        >
                          Data inicial *
                        </label>

                        <input
                          id="supply-start-date"
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          placeholder="dd/mm/aaaa"
                          maxLength={10}
                          pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}"
                          className="input-base"
                          value={startDateInput}
                          required
                          disabled={saving}
                          onChange={(event) => {
                            setStartDateInput(maskBrazilianDate(event.target.value));
                            setDirty(true);
                            setError("");
                          }}
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="supply-end-date"
                          className={styles.fieldLabel}
                        >
                          Data final *
                        </label>

                        <input
                          id="supply-end-date"
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          placeholder="dd/mm/aaaa"
                          maxLength={10}
                          pattern="[0-9]{2}/[0-9]{2}/[0-9]{4}"
                          className="input-base"
                          value={endDateInput}
                          required
                          disabled={saving}
                          onChange={(event) => {
                            setEndDateInput(maskBrazilianDate(event.target.value));
                            setDirty(true);
                            setError("");
                          }}
                        />
                      </div>
                    </div>

                    {periodFieldError && (
                      <p
                        role="alert"
                        className={styles.periodError}
                      >
                        {periodFieldError}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div aria-busy={documentLoading}>
                {documentLoading ? <section className={styles.documents} role="status" aria-label="Carregando documentos aplicáveis">
                  <div className={styles.documentsHeader}>
                    <div className={styles.skeletonField}>
                      <Skeleton width={170} height={16} />
                      <Skeleton width={230} height={12} />
                    </div>
                    <Skeleton width={110} height={12} />
                  </div>
                  <div className={styles.skeletonDocuments}>
                    <div className={styles.skeletonField}>
                      <Skeleton width="55%" height={14} />
                      <Skeleton width="80%" height={12} />
                    </div>
                    {[0, 1, 2].map(row => <div key={row} className={styles.skeletonRow}>
                      <Skeleton width={16} height={16} />
                      <Skeleton width="65%" height={14} />
                    </div>)}
                  </div>
                </section> : options ? <>
                  <section className={styles.documents}>
                    <div className={styles.documentsHeader}>
                      <div>
                        <div className={styles.documentsTitle}>
                          Documentos exigidos
                        </div>

                        <div className={styles.documentsDescription}>
                          Os documentos aplicáveis são selecionados
                          automaticamente. Documentos condicionais
                          podem ser adicionados conforme a necessidade.
                        </div>
                      </div>

                      <span className={styles.documentsCount}>
                        {selectedIds.size} de{" "}
                        {totalDocuments}{" "}
                        selecionado(s)
                      </span>
                    </div>

                    {totalDocuments === 0 && <p className={styles.documentsDescription}>Nenhum documento disponível para esta solicitação.</p>}
                    <div className={styles.documentList}>
                      <DocumentGroup
                        title="Habilitação da empresa"
                        description="Documentos de cadastro inicial da empresa."
                        items={
                          options.companyOnboarding
                        }
                        selectedIds={
                          selectedIds
                        }
                        onToggle={
                          toggleDocument
                        }
                      />

                      <DocumentGroup
                        title="Documentos de medição da empresa"
                        description="Documentos exigidos a cada período de medição desta solicitação."
                        items={
                          options.companyRecurring
                        }
                        selectedIds={
                          selectedIds
                        }
                        onToggle={
                          toggleDocument
                        }
                      />

                      <DocumentGroup
                        title="Habilitação dos trabalhadores"
                        description="Documentos de cadastro inicial dos trabalhadores."
                        items={
                          options.workerOnboarding
                        }
                        selectedIds={
                          selectedIds
                        }
                        onToggle={
                          toggleDocument
                        }
                      />

                      <DocumentGroup
                        title="Documentos de medição dos trabalhadores"
                        description="Documentos periódicos dos trabalhadores."
                        items={
                          options.workerRecurring
                        }
                        selectedIds={
                          selectedIds
                        }
                        onToggle={
                          toggleDocument
                        }
                      />
                    </div>
                  </section>
                </> : documentState?.error ? <p role="alert" className={styles.optionsError}>
                  {documentState.error instanceof Error ? documentState.error.message : "Não foi possível carregar os documentos."}
                </p> : null}
              </div>

              {error && (
                <div
                  role="alert"
                  style={{
                    marginTop: 16,
                    padding: 12,
                    borderRadius: 8,
                    background:
                      "#fff7f7",
                    color: "#b91c1c",
                    fontSize: 12.5,
                  }}
                >
                  {error}
                </div>
              )}


            </>
          ) : (
            <div
              role="alert"
              style={{
                padding: 16,
                borderRadius: 10,
                background: "#fff7f7",
                color: "#b91c1c",
              }}
            >
              {error || (loadError instanceof Error ? loadError.message : "Não foi possível carregar os dados.")}
            </div>
          )}
        </div>
        <footer className={styles.footer}>
          <button type="button" className="btn btn-secondary btn-return" onClick={onClose} disabled={saving}>Cancelar</button>
          <button type="button" className="btn btn-primary" onClick={handleSubmit} disabled={saving || !workSiteId || !companyId || !supplierType || !options || documentLoading}>
            {saving ? "Criando..." : "Criar solicita\u00e7\u00e3o"}
          </button>
        </footer>
      </div>
    </ModalSurface>
  );
}
