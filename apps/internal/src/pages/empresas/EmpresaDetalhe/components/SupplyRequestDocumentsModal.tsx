import { useConfirmation } from '../../../../shared/components/confirmationContext';
import { useFormOperation } from "../../../../app/workSite/useOperation";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  getSupplyRequestDocumentOptionsById,
  updateWorkSiteRequestDocuments,
} from "../../../../shared/api/supplyRequest";

import type {
  DocumentOption,
  DocumentOptions,
  SupplyRequest,
} from "../../../../shared/types/supplyRequest";

import { formatSupplyRequestPeriod } from "../../../../shared/domain/supplyRequestDraft";

import ModalSurface from "../../../../shared/components/ModalSurface";
import Icon from "../../../../shared/components/Icon";
import Skeleton from "../../../../shared/components/Skeleton";
import styles from "./SupplyRequestDocumentsModal.module.css";

type Props = {
  request: SupplyRequest;
  onClose: () => void;
  onSaved: () => void;
};

type SectionProps = {
  disabled: boolean;
  title: string;
  description: string;
  items: DocumentOption[];
  selectedIds: Set<number>;
  onToggle: (
    documentTypeId: number,
  ) => void;
};

function DocumentSection({
  disabled,
  title,
  description,
  items,
  selectedIds,
  onToggle,
}: SectionProps) {
  if (!items.length) {
    return null;
  }

  return (
    <section
      style={{
        border:
          "1px solid #e5e7eb",
        borderRadius: 12,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "14px 16px",
          background: "#f9fafb",
          borderBottom:
            "1px solid #e5e7eb",
        }}
      >
        <h4
          style={{
            margin: 0,
            fontSize: 14,
          }}
        >
          {title}
        </h4>

        <p
          style={{
            margin: "4px 0 0",
            color: "#6b7280",
            fontSize: 12,
          }}
        >
          {description}
        </p>
      </div>

      <div>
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
                gap: 12,
                padding:
                  "14px 16px",
                borderBottom:
                  "1px solid #f3f4f6",
                cursor: "pointer",
                alignItems:
                  "flex-start",
              }}
            >
              <input
                type="checkbox"
                disabled={disabled}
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
                    gap: 8,
                    flexWrap: "wrap",
                    alignItems:
                      "center",
                  }}
                >
                  <strong
                    style={{
                      fontSize: 13,
                      color:
                        "#111827",
                    }}
                  >
                    {
                      item.documentTypeName
                    }
                  </strong>

                  {item.suggested && (
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight:
                          700,
                        padding:
                          "3px 7px",
                        borderRadius:
                          999,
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
                        fontSize: 10,
                        fontWeight:
                          700,
                        padding:
                          "3px 7px",
                        borderRadius:
                          999,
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
                        fontSize: 10,
                        fontWeight:
                          700,
                        padding:
                          "3px 7px",
                        borderRadius:
                          999,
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
                    marginTop: 4,
                    fontSize: 11.5,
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
                      marginTop: 6,
                      fontSize: 12,
                      color:
                        "#6b7280",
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
      </div>
    </section>
  );
}

export default function SupplyRequestDocumentsModal({
  request,
  onClose: closeModal,
  onSaved,
}: Props) {
  const [options, setOptions] =
    useState<DocumentOptions | null>(
      null,
    );

  const [
    selectedIds,
    setSelectedIds,
  ] = useState<Set<number>>(
    new Set(),
  );

  const [loading, setLoading] =
    useState(true);

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState("");

  const confirm = useConfirmation();
  const [dirty, setDirty] = useState(false);
  const { run: runOperation, finish } = useFormOperation(dirty);
  const submitting = useRef(false);
  const titleId = useId();
  const onClose = async () => {
    if (saving || submitting.current || (dirty && !(await confirm("Descartar alterações dos documentos exigidos?")))) return;
    if (submitting.current || !finish()) return;
    setDirty(false);
    closeModal();
  };

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    getSupplyRequestDocumentOptionsById(
      request.id, controller.signal,
    )
      .then((result) => {
        if (!active) {
          return;
        }

        setOptions(result);

        const allItems = [
          ...result.companyOnboarding,
          ...result.companyRecurring,
          ...result.workerOnboarding,
          ...result.workerRecurring,
        ];

        setSelectedIds(
          new Set(
            allItems
              .filter(
                (item) =>
                  item.selected,
              )
              .map(
                (item) =>
                  item.documentTypeId,
              ),
          ),
        );
      })
      .catch((cause) => {
        if (!active) {
          return;
        }

        setError(
          cause instanceof Error
            ? cause.message
            : "Não foi possível carregar os documentos.",
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [request.id]);

  const totalSelected =
    selectedIds.size;

  const totalAvailable =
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
    if (saving || submitting.current) return;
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

  async function handleSave() {
    if (submitting.current || saving || !options || request.status === 3 || request.status === 4) return;
    submitting.current = true;
    setSaving(true);
    setError("");

    try {
      await runOperation(() => updateWorkSiteRequestDocuments(request.workSiteId, request.companyId, request.id, [...selectedIds]));

      finish();
      setDirty(false);
      onSaved();
      closeModal();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível salvar os documentos.",
      );
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <ModalSurface labelledBy={titleId} busy={saving} onClose={onClose}>
      <div
        className={`modal-box ${styles.dialog}`}
        onClick={(event) =>
          event.stopPropagation()
        }
      >
        <div className={styles.header}>
          <div>
            <h3
              id={titleId}
              style={{
                margin: 0,
                fontSize: 18,
              }}
            >
              Documentos exigidos
            </h3>

            <p
              style={{
                margin:
                  "5px 0 0",
                color: "#6b7280",
                fontSize: 12.5,
              }}
            >
              Solicitação #
              {request.id} ·{" "}
              {request.workSiteName}
            </p>

            {request.supplierType === 2 && (
              <p
                style={{
                  margin: "6px 0 0",
                  fontSize: 12.5,
                  color: "#475569",
                }}
              >
                <strong>Período de prestação de serviço:</strong>{" "}
                {formatSupplyRequestPeriod(
                  request.startDate,
                  request.endDate,
                )}
              </p>
            )}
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
            <div role="status" aria-label="Carregando documentos exigidos" className={styles.skeleton}>
              <Skeleton width="100%" height={46} borderRadius={10} />
              {[0, 1].map(section => <div key={section} className={styles.skeletonSection}>
                <div className={styles.skeletonHeading}>
                  <Skeleton width="55%" height={16} />
                  <Skeleton width="80%" height={12} />
                </div>
                {[0, 1, 2].map(row => <div key={row} className={styles.skeletonRow}>
                  <Skeleton width={16} height={16} />
                  <div className={styles.skeletonText}>
                    <Skeleton width="70%" height={14} />
                    <Skeleton width="35%" height={11} />
                  </div>
                </div>)}
              </div>)}
            </div>
          ) : error && !options ? (
            <div
              role="alert"
              style={{
                padding: 16,
                borderRadius: 10,
                background: "#fff7f7",
                color: "#b91c1c",
              }}
            >
              {error}
            </div>
          ) : options ? (
            <>
              <div
                style={{
                  display: "flex",
                  justifyContent:
                    "space-between",
                  gap: 16,
                  marginBottom: 16,
                  padding: 14,
                  borderRadius: 10,
                  background: "#f9fafb",
                  fontSize: 12.5,
                }}
              >
                <span>
                  <strong>
                    {totalSelected}
                  </strong>{" "}
                  selecionado(s)
                </span>

                <span
                  style={{
                    color: "#6b7280",
                  }}
                >
                  {totalAvailable}{" "}
                  documento(s)
                  disponível(is)
                </span>
              </div>

              {totalAvailable === 0 && <p className={styles.empty}>Nenhum documento disponível para esta solicitação.</p>}
              <div className={styles.sections}>
                <DocumentSection
                  disabled={saving}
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

                <DocumentSection
                  disabled={saving}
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

                <DocumentSection
                  disabled={saving}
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

                <DocumentSection
                  disabled={saving}
                  title="Documentos de medição dos trabalhadores"
                  description="Documentos periódicos exigidos dos trabalhadores."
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

              {error && (
                <div
                  role="alert"
                  style={{
                    marginTop: 16,
                    color: "#b91c1c",
                    fontSize: 12.5,
                  }}
                >
                  {error}
                </div>
              )}

            </>
          ) : null}
        </div>

        {!loading && options && <div className={styles.footer}>
          <button
            type="button"
            className="btn btn-secondary btn-return"
            onClick={onClose}
            disabled={saving}
          >
            Cancelar
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={handleSave}
            disabled={saving}
          >
            {saving
              ? "Salvando..."
              : "Salvar documentos"}
          </button>
        </div>}
      </div>
    </ModalSurface>
  );
}
