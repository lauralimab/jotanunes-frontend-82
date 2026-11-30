import { useState } from "react";

import { useSearchParams } from "react-router-dom";

import { resetPassword } from "../../../shared/api/auth";
import Icon from "../../../shared/components/Icon";

type RedefinirSenhaPageProps = {
  onPasswordReset: () => void | Promise<void>;
  onGoToLogin: () => void;
  onRequestNewLink: () => void;
};

type PasswordFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
};

function PasswordField({
  id,
  label,
  value,
  onChange,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  const toggleLabel = visible ? "Ocultar senha" : "Mostrar senha";

  return (
    <div>
      <label
        htmlFor={id}
        style={{
          display: "block",
          marginBottom: 6,
          fontSize: 12.5,
          fontWeight: 600,
          color: "#374151",
        }}
      >
        {label}
      </label>

      <div style={{ position: "relative" }}>
        <input
          id={id}
          className="input-base"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          style={{ paddingRight: 44 }}
        />

        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          title={toggleLabel}
          aria-label={toggleLabel}
          style={{
            position: "absolute",
            right: 8,
            top: "50%",
            transform: "translateY(-50%)",
            width: 34,
            height: 34,
            border: "none",
            background: "transparent",
            color: "#64748b",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 7,
          }}
        >
          <Icon name={visible ? "eyeOff" : "eye"} size={17} />
        </button>
      </div>
    </div>
  );
}

// Destino do link enviado por e-mail: /redefinir-senha?email=...&token=...
export default function RedefinirSenhaPage({
  onPasswordReset,
  onGoToLogin,
  onRequestNewLink,
}: RedefinirSenhaPageProps) {
  const [searchParams] = useSearchParams();

  const email = searchParams.get("email") ?? "";
  const token = searchParams.get("token") ?? "";
  const isLinkComplete = Boolean(email && token);

  const [newPassword, setNewPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isDone, setIsDone] = useState(false);

  async function handleSubmit() {
    setError("");

    if (!newPassword || !confirmation) {
      setError("Preencha todos os campos.");
      return;
    }

    if (newPassword.length < 8) {
      setError("A nova senha deve ter pelo menos 8 caracteres.");
      return;
    }

    if (newPassword !== confirmation) {
      setError("A confirmação da nova senha não confere.");
      return;
    }

    try {
      setIsLoading(true);

      await resetPassword({
        email,
        token,
        newPassword,
        newPasswordConfirmation: confirmation,
      });

      setIsDone(true);

      // A redefinição revoga as sessões no servidor; limpa também a deste navegador.
      void onPasswordReset();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Não foi possível redefinir a senha.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  let title = "Crie uma nova senha";
  let description = `Defina a nova senha de acesso de ${email}.`;

  if (isDone) {
    title = "Senha redefinida";
    description = "Pronto! Entre no portal com a sua nova senha.";
  } else if (!isLinkComplete) {
    title = "Link inválido";
    description =
      "Este link está incompleto. Abra novamente o link recebido por e-mail ou peça um novo.";
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        background: "#f3f4f6",
      }}
    >
      <div
        style={{
          width: "min(420px, 100%)",
          background: "#fff",
          borderRadius: 16,
          padding: 40,
          boxShadow: "0 24px 60px rgba(0,0,0,0.15)",
        }}
      >
        <h2
          style={{
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 22,
            fontWeight: 700,
            margin: "0 0 6px",
          }}
        >
          {title}
        </h2>

        <p
          role={isDone ? "status" : undefined}
          style={{
            color: "#6b7280",
            fontSize: 13.5,
            lineHeight: 1.6,
            margin: "0 0 24px",
            overflowWrap: "anywhere",
          }}
        >
          {description}
        </p>

        {isDone && (
          <button
            type="button"
            className="btn btn-primary btn-lg"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={onGoToLogin}
          >
            Ir para o login
          </button>
        )}

        {!isDone && isLinkComplete && (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();

              if (!isLoading) {
                void handleSubmit();
              }
            }}
          >
            {error && (
              <div
                role="alert"
                style={{
                  padding: "10px 12px",
                  borderRadius: 8,
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#b91c1c",
                  fontSize: 12.5,
                  marginBottom: 18,
                }}
              >
                {error}
              </div>
            )}

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 16,
              }}
            >
              <PasswordField
                id="reset-password-new"
                label="Nova senha"
                value={newPassword}
                onChange={setNewPassword}
              />

              <PasswordField
                id="reset-password-confirmation"
                label="Confirmar nova senha"
                value={confirmation}
                onChange={setConfirmation}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{
                width: "100%",
                justifyContent: "center",
                marginTop: 22,
              }}
              disabled={isLoading}
            >
              {isLoading ? "Salvando..." : "Redefinir senha"}
            </button>
          </form>
        )}

        {!isDone && (
          <button
            type="button"
            className={
              isLinkComplete ? "btn btn-ghost" : "btn btn-primary btn-lg"
            }
            style={{
              width: "100%",
              justifyContent: "center",
              marginTop: 8,
            }}
            disabled={isLoading}
            onClick={onRequestNewLink}
          >
            Pedir um novo link
          </button>
        )}
      </div>
    </div>
  );
}
