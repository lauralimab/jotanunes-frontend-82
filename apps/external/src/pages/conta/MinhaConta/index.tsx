import { useState } from "react";
import type { FormEvent } from "react";

import { useAuth } from "../../../app/auth";

import Header from "../../../shared/components/Header";
import Icon from "../../../shared/components/Icon";
import PageWrapper from "../../../shared/components/PageWrapper";

import ProfileTabs, {
  type ProfileTabId,
} from "./components/ProfileTabs";

import DadosCadastraisTab from "./components/DadosCadastraisTab";
import HistoricoTab from "./components/HistoricoTab";

const fieldGrid = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
  gap: "18px 24px",
};

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
}

function formatDate(value: string | null) {
  if (!value) return "Não informado";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Não informado"
    : date.toLocaleString("pt-BR");
}

function formatCnpj(value: string) {
  const digits = value.replace(/\D/g, "");

  if (digits.length !== 14) {
    return value;
  }

  return digits.replace(
    /^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/,
    "$1.$2.$3/$4-$5",
  );
}

function Field({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <div style={{ minWidth: 0 }}>
      <div
        style={{
          fontSize: 11.5,
          fontWeight: 600,
          color: "#475569",
          marginBottom: 6,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
        }}
      >
        {label}
      </div>

      <div
        style={{
          fontSize: 13.5,
          fontWeight: 500,
          color: "#0f172a",
          padding: "9px 0",
          borderBottom: "1px solid #e2e8f0",
          overflowWrap: "anywhere",
        }}
      >
        {value?.trim() || "Não informado"}
      </div>
    </div>
  );
}

export default function MinhaContaPage() {
  const { auth, handleChangePassword } = useAuth();

  const [activeTab, setActiveTab] =
    useState<ProfileTabId>("dados");

  const [showPasswordForm, setShowPasswordForm] =
    useState(false);

  const [passwordForm, setPasswordForm] = useState({
    atual: "",
    nova: "",
    confirmar: "",
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const user = auth?.user;

  if (!auth || !user) {
    return null;
  }

  function clearPasswordForm() {
    setPasswordForm({
      atual: "",
      nova: "",
      confirmar: "",
    });

    setError("");
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setError("");
    setSuccess("");

    const { atual, nova, confirmar } =
      passwordForm;

    if (!atual || !nova || !confirmar) {
      setError("Preencha todos os campos.");
      return;
    }

    if (nova.length < 8) {
      setError(
        "A nova senha deve ter pelo menos 8 caracteres.",
      );
      return;
    }

    if (atual === nova) {
      setError(
        "A nova senha deve ser diferente da senha atual.",
      );
      return;
    }

    if (nova !== confirmar) {
      setError("As senhas não conferem.");
      return;
    }

    try {
      setSaving(true);

      await handleChangePassword({
        currentPassword: atual,
        newPassword: nova,
        newPasswordConfirmation: confirmar,
      });

      clearPasswordForm();
      setShowPasswordForm(false);

      setSuccess("Senha alterada com sucesso.");
    } catch (changeError) {
      setError(
        changeError instanceof Error
          ? changeError.message
          : "Não foi possível alterar a senha.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Header
        title="Meu Perfil"
        subtitle="Consulte os dados cadastrais e as informações de acesso da sua empresa"
      />

      <PageWrapper>
        {/* IDENTIFICAÇÃO DO FORNECEDOR */}

        <div
          className="card"
          style={{
            padding: "24px 28px",
            marginBottom: 20,
            display: "flex",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 20,
          }}
        >
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 18,
              background:
                "linear-gradient(135deg, #8b1220, #c01a2b)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 26,
              fontWeight: 800,
              color: "#fff",
              flexShrink: 0,
            }}
          >
            {getInitials(user.companyCorporateName)}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <h2
              style={{
                margin: 0,
                fontSize: 20,
                fontWeight: 800,
                color: "#0f172a",
                overflowWrap: "anywhere",
              }}
            >
              {user.companyCorporateName}
            </h2>

            <div
              style={{
                marginTop: 8,
                display: "flex",
                alignItems: "center",
                gap: 7,
                color: "#475569",
                fontSize: 13,
              }}
            >
              <Icon name="building" size={15} />

              CNPJ: {formatCnpj(user.companyCnpj)}
            </div>
          </div>

          <span className="badge badge-blue">
            Fornecedor
          </span>
        </div>

        {/* ABAS DO PERFIL */}

        <ProfileTabs
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        {/* DADOS CADASTRAIS */}

        {activeTab === "dados" && (
          <div
            style={{
              display: "grid",
              gap: 16,
            }}
          >
            <DadosCadastraisTab
              key={user.id}
              accessToken={auth.accessToken}
            />

            <div className="card">
              <h3
                style={{
                  margin: "0 0 20px",
                  fontSize: 15,
                  fontWeight: 700,
                }}
              >
                Usuário responsável pelo acesso
              </h3>

              <div style={fieldGrid}>
                <Field
                  label="Nome"
                  value={user.name}
                />

                <Field
                  label="E-mail"
                  value={user.email}
                />
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "14px 16px",
                borderRadius: 10,
                border: "1px solid #cbd5e1",
                background: "#f8fafc",
                color: "#475569",
                fontSize: 13,
                lineHeight: 1.5,
              }}
            >
              <div style={{ flexShrink: 0 }}>
                <Icon name="shield" size={19} />
              </div>

              <span>
                Os dados cadastrais são gerenciados
                pela Jotanunes. Caso seja necessário
                atualizar alguma informação, entre
                em contato com a equipe responsável.
              </span>
            </div>
          </div>
        )}

        {/* ACESSO E SEGURANÇA */}

        {activeTab === "acesso" && (
          <div className="card">
            <h3
              style={{
                margin: "0 0 20px",
                fontSize: 15,
                fontWeight: 700,
              }}
            >
              Credenciais de Acesso
            </h3>

            <div style={fieldGrid}>
              <Field
                label="E-mail de login"
                value={user.email}
              />

              <Field
                label="Último acesso"
                value={formatDate(user.lastAccessAt)}
              />
            </div>

            {success && (
              <p
                role="status"
                style={{
                  color: "#15803d",
                  fontSize: 13,
                }}
              >
                {success}
              </p>
            )}

            {!showPasswordForm ? (
              <button
                type="button"
                className="btn btn-secondary"
                style={{ marginTop: 20 }}
                onClick={() => {
                  setSuccess("");
                  setError("");
                  setShowPasswordForm(true);
                }}
              >
                <Icon name="shield" size={15} />

                Alterar senha
              </button>
            ) : (
              <form
                onSubmit={handleSubmit}
                style={{
                  marginTop: 24,
                  maxWidth: 440,
                  display: "grid",
                  gap: 14,
                }}
              >
                {(
                  [
                    {
                      key: "atual",
                      label: "Senha atual",
                      autoComplete: "current-password",
                    },
                    {
                      key: "nova",
                      label: "Nova senha",
                      autoComplete: "new-password",
                    },
                    {
                      key: "confirmar",
                      label: "Confirmar nova senha",
                      autoComplete: "new-password",
                    },
                  ] as const
                ).map((field) => (
                  <label key={field.key}>
                    <div
                      style={{
                        marginBottom: 6,
                        fontSize: 13,
                        fontWeight: 600,
                        color: "#475569",
                      }}
                    >
                      {field.label}
                    </div>

                    <input
                      className="input-base"
                      type="password"
                      autoComplete={field.autoComplete}
                      required
                      disabled={saving}
                      value={passwordForm[field.key]}
                      onChange={(event) =>
                        setPasswordForm((current) => ({
                          ...current,
                          [field.key]: event.target.value,
                        }))
                      }
                    />
                  </label>
                ))}

                {error && (
                  <div
                    role="alert"
                    style={{
                      color: "#b91c1c",
                      fontSize: 13,
                    }}
                  >
                    {error}
                  </div>
                )}

                <div
                  style={{
                    display: "flex",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={saving}
                    onClick={() => {
                      clearPasswordForm();
                      setShowPasswordForm(false);
                    }}
                  >
                    Cancelar
                  </button>

                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                  >
                    {saving
                      ? "Alterando..."
                      : "Alterar senha"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* HISTÓRICO DE ALTERAÇÕES */}

        {activeTab === "historico" && (
          <HistoricoTab
            key={user.id}
            accessToken={auth.accessToken}
          />
        )}
      </PageWrapper>
    </>
  );
}