import type { Document } from '../types/document';

export function validDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** The OpenAPI does not specify which expiration field is authoritative (RN13). */
export function assessExpiration(document: Document) {
  const dates = [document.expirationDate, document.expirationDateForReview].filter((value): value is string => value != null);
  if (dates.some(value => !validDateOnly(value))) return { state: 'invalid' as const, label: 'Data inválida — revisar' };
  if (new Set(dates).size > 1) return { state: 'divergent' as const, label: 'Datas divergentes — revisar' };
  if (!dates.length) return { state: 'missing' as const, label: 'Validade não informada' };
  return { state: 'unverified' as const, label: 'Aguardando confirmação da fonte de validade' };
}
