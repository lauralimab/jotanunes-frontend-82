function formatDateOnly(value?: string | null): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return value.split("-").reverse().join("/");
}

export function formatSubmissionRange(start?: string | null, end?: string | null): string | null {
  if (!start || !end || start > end) return null;
  const first = formatDateOnly(start);
  const last = formatDateOnly(end);
  return first && last ? `${first} a ${last}` : null;
}

export function getSubmissionWindowState(status?: number) {
  switch (status) {
    case 1: return { label: "Janela ainda não iniciada", color: "#475569", background: "#f8fafc" };
    case 2: return { label: "Janela aberta", color: "#15803d", background: "#f0fdf4" };
    case 3: return { label: "Janela encerrada", color: "#b45309", background: "#fffbeb" };
    default: return { label: "Situação não informada", color: "#475569", background: "#f8fafc" };
  }
}

export function getSubmissionResult(submittedLate?: boolean | null): string | null {
  return submittedLate === true ? "Enviado com atraso" : submittedLate === false ? "Enviado sem atraso" : null;
}
