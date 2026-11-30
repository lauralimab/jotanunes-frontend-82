import { useState } from "react";

import { forgotPassword } from "../../../shared/api/auth";

type EsqueciSenhaPageProps = {
  onBack: () => void;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EsqueciSenhaPage({
  onBack,
}: EsqueciSenhaPageProps) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);

  async function handleSubmit() {
    setError("");

    const normalizedEmail = email.trim();

    if (!EMAIL_PATTERN.test(normalizedEmail)) {
      setError("Informe um e-mail válido.");
      return;
    }

    try {
      setIsLoading(true);

      await forgotPassword({ email: normalizedEmail });

      setIsSent(true);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Não foi possível solicitar a redefinição de senha.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        width: "100%",
        background: "#f3f4f6",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          width: "min(420px, 92vw)",
          background: "#fff",
          borderRadius: 16,
          padding: 40,
          boxShadow: "0 24px 60px rgba(0,0,0,0.15)",
        }}
      >
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          style={{ marginBottom: 20 }}
          onClick={onBack}
        >
          ← Voltar
        </button>

        <h2
          style={{
            fontFamily: "'DM Sans', sans-serif",
            fontSize: 22,
            fontWeight: 700,
            margin: "0 0 6px",
          }}
        >
          {isSent ? "Verifique seu e-mail" : "Recuperar senha"}
        </h2>

        {/* Mesma mensagem com ou sem cadastro, para não revelar quais e-mails existem. */}
        <p
          role={isSent ? "status" : undefined}
          style={{
            color: "#6b7280",
            fontSize: 13.5,
            lineHeight: 1.6,
            margin: "0 0 24px",
            overflowWrap: "anywhere",
          }}
        >
          {isSent
            ? `Se ${email.trim()} estiver cadastrado, você receberá um link válido por 60 minutos. Confira também o spam e aguarde 2 minutos antes de pedir um novo.`
            : "Informe seu e-mail para receber as instruções."}
        </p>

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

        {isSent ? (
          <button
            type="button"
            className="btn btn-primary btn-lg"
            style={{ width: "100%", justifyContent: "center" }}
            onClick={() => setIsSent(false)}
          >
            Pedir novamente
          </button>
        ) : (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();

            if (!isLoading) {
              void handleSubmit();
            }
          }}
        >
        <label
          htmlFor="forgot-password-email"
          style={{
            fontSize: 12.5,
            fontWeight: 600,
            color: "#374151",
            display: "block",
            marginBottom: 6,
          }}
        >
          E-mail
        </label>

        <input
          id="forgot-password-email"
          className="input-base"
          type="email"
          autoComplete="email"
          placeholder="seu@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{ marginBottom: 16 }}
        />

        <button
          type="submit"
          disabled={isLoading}
          className="btn btn-primary btn-lg"
          style={{
            width: "100%",
            justifyContent: "center",
          }}
        >
          {isLoading ? "Enviando..." : "Enviar instruções"}
        </button>
        </form>
        )}
      </div>
    </div>
  );
}