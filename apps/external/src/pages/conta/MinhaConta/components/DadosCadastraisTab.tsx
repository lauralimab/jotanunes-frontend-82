import { useEffect, useState } from "react";

import { getProfileCompany } from "../../../../shared/api/profile";

import type {
  CompanyProfile,
} from "../../../../shared/types/profile";

type Props = {
  accessToken: string;
};

const fieldGrid = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
  gap: "18px 24px",
};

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

function formatPhone(value?: string) {
  if (!value) return "";

  const digits = value.replace(/\D/g, "");

  if (digits.length === 11) {
    return digits.replace(
      /^(\d{2})(\d{5})(\d{4})$/,
      "($1) $2-$3",
    );
  }

  if (digits.length === 10) {
    return digits.replace(
      /^(\d{2})(\d{4})(\d{4})$/,
      "($1) $2-$3",
    );
  }

  return value;
}

function formatCep(value?: string) {
  if (!value) return "";

  const digits = value.replace(/\D/g, "");

  return digits.length === 8
    ? digits.replace(
        /^(\d{5})(\d{3})$/,
        "$1-$2",
      )
    : value;
}

function getSupplierType(type: number) {
  switch (type) {
    case 1:
      return "Material";

    case 2:
      return "Mão de obra";

    case 3:
      return "Material e mão de obra";

    default:
      return "Não informado";
  }
}

export default function DadosCadastraisTab({
  accessToken,
}: Props) {
  const [company, setCompany] =
    useState<CompanyProfile | null>(null);

  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    getProfileCompany(
      accessToken,
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return;

        setCompany(result);
        setError("");
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;

        setCompany(null);

        setError(
          cause instanceof Error
            ? cause.message
            : "Não foi possível carregar o cadastro.",
        );
      });

    return () => controller.abort();
  }, [accessToken]);

  if (error) {
    return (
      <div
        className="card"
        role="alert"
        style={{ color: "#b91c1c" }}
      >
        {error}
      </div>
    );
  }

  if (!company) {
    return (
      <div
        className="card"
        role="status"
        style={{
          padding: 24,
          textAlign: "center",
          color: "#475569",
        }}
      >
        Carregando dados cadastrais...
      </div>
    );
  }

  const address = company.address;

  return (
    <>
      <div className="card">
        <h3
          style={{
            margin: "0 0 20px",
            fontSize: 15,
            fontWeight: 700,
          }}
        >
          Dados da Empresa
        </h3>

        <div style={fieldGrid}>
          <Field
            label="Nome fantasia"
            value={company.tradeName}
          />

          <Field
            label="Inscrição estadual"
            value={company.stateRegistration}
          />

          <Field
            label="Tipo de fornecimento"
            value={getSupplierType(company.supplierType)}
          />

          <Field
            label="Responsável cadastrado"
            value={company.responsibleName}
          />
        </div>
      </div>

      <div className="card">
        <h3
          style={{
            margin: "0 0 20px",
            fontSize: 15,
            fontWeight: 700,
          }}
        >
          Contato
        </h3>

        <div style={fieldGrid}>
          <Field
            label="Telefone"
            value={formatPhone(company.phone)}
          />

          <Field
            label="E-mail da empresa"
            value={company.email}
          />
        </div>
      </div>

      <div className="card">
        <h3
          style={{
            margin: "0 0 20px",
            fontSize: 15,
            fontWeight: 700,
          }}
        >
          Endereço
        </h3>

        <div style={fieldGrid}>
          <Field
            label="Logradouro"
            value={address?.street}
          />

          <Field
            label="Número"
            value={address?.number}
          />

          <Field
            label="Complemento"
            value={address?.complement}
          />

          <Field
            label="Bairro"
            value={address?.neighborhood}
          />

          <Field
            label="Cidade / UF"
            value={[
              address?.city,
              address?.state,
            ]
              .filter(Boolean)
              .join(" / ")}
          />

          <Field
            label="CEP"
            value={formatCep(address?.zipCode)}
          />
        </div>
      </div>
    </>
  );
}