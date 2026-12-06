import { useEffect, useState } from "react";

import Icon from "../../../../shared/components/Icon";

import { getProfileHistory } from "../../../../shared/api/profile";

import type {
  ProfileHistoryPage,
} from "../../../../shared/types/profile";

type Props = {
  accessToken: string;
};

function getActionLabel(type: number) {
  switch (type) {
    case 1:
      return "Senha alterada";

    case 2:
      return "Senha redefinida";

    case 3:
      return "Senha provisória emitida";

    default:
      return "Alteração de acesso";
  }
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Data não informada";
  }

  return date.toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function HistoricoTab({
  accessToken,
}: Props) {
  const [history, setHistory] =
    useState<ProfileHistoryPage | null>(null);

  const [pageNumber, setPageNumber] =
    useState(1);

  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    getProfileHistory(
      accessToken,
      pageNumber,
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return;

        setHistory(result);
        setError("");
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;

        setHistory(null);

        setError(
          cause instanceof Error
            ? cause.message
            : "Não foi possível carregar o histórico.",
        );
      });

    return () => controller.abort();
  }, [accessToken, pageNumber]);

  function changePage(page: number) {
    setHistory(null);
    setError("");
    setPageNumber(page);
  }

  return (
    <div className="card">
      <h3
        style={{
          margin: "0 0 6px",
          fontSize: 15,
          fontWeight: 700,
        }}
      >
        Histórico de Alterações
      </h3>

      <p
        style={{
          margin: "0 0 20px",
          fontSize: 12.5,
          color: "#475569",
        }}
      >
        Consulte as alterações realizadas nas
        credenciais de acesso da sua conta.
      </p>

      {error ? (
        <div
          role="alert"
          style={{ color: "#b91c1c" }}
        >
          {error}
        </div>
      ) : !history ? (
        <div
          role="status"
          style={{
            padding: 24,
            textAlign: "center",
            color: "#475569",
          }}
        >
          Carregando histórico...
        </div>
      ) : history.items.length === 0 ? (
        <div
          style={{
            padding: 32,
            textAlign: "center",
            color: "#475569",
          }}
        >
          <Icon
            name="history"
            size={28}
          />

          <p>
            Nenhuma alteração registrada até o momento.
          </p>
        </div>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gap: 10,
            }}
          >
            {history.items.map((item) => (
              <div
                key={item.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 14,
                  padding: 15,
                  border: "1px solid #e2e8f0",
                  borderRadius: 10,
                  background: "rgba(255,255,255,0.65)",
                }}
              >
                <div
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 10,
                    background: "#dcfce7",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Icon
                    name="shield"
                    size={20}
                    color="#15803d"
                  />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 13.5,
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    {getActionLabel(item.type)}
                  </div>

                  <div
                    style={{
                      marginTop: 4,
                      fontSize: 12,
                      color: "#475569",
                      overflowWrap: "anywhere",
                    }}
                  >
                    Responsável: {item.performedByName}
                  </div>
                </div>

                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: "#475569",
                  }}
                >
                  {formatDateTime(item.changedAt)}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
              marginTop: 20,
            }}
          >
            <span
              style={{
                fontSize: 12,
                color: "#475569",
              }}
            >
              {history.totalCount} registro(s)
            </span>

            {history.totalPages > 1 && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                }}
              >
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={pageNumber <= 1}
                  onClick={() =>
                    changePage(pageNumber - 1)
                  }
                >
                  Anterior
                </button>

                <span
                  style={{
                    fontSize: 12,
                    color: "#475569",
                  }}
                >
                  {history.currentPage} de{" "}
                  {history.totalPages}
                </span>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={
                    pageNumber >= history.totalPages
                  }
                  onClick={() =>
                    changePage(pageNumber + 1)
                  }
                >
                  Próxima
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}