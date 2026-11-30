type LocationTarget = { pathname: string; search: string; hash?: string };

/** Query parameters can mount/unmount forms; editar is part of the resource state. */
export function navigationDiscardsState(current: LocationTarget, next: LocationTarget): boolean {
  const currentQuery = new URLSearchParams(current.search);
  const nextQuery = new URLSearchParams(next.search);
  currentQuery.sort(); nextQuery.sort();
  return current.pathname !== next.pathname || currentQuery.toString() !== nextQuery.toString() ||
    (current.hash ?? '') !== (next.hash ?? '');
}

export type ContextId = { kind: 'absent' } | { kind: 'invalid' } | { kind: 'valid'; id: number };

/** Positive decimal IDs represented exactly by the frontend's numeric DTOs. */
export function parseContextId(query: URLSearchParams, name: string): ContextId {
  const values = query.getAll(name);
  if (values.length === 0) return { kind: 'absent' };
  const raw = values[0];
  if (values.length !== 1 || !/^\d+$/.test(raw)) return { kind: 'invalid' };
  const id = Number(raw);
  return Number.isSafeInteger(id) && id > 0 ? { kind: 'valid', id } : { kind: 'invalid' };
}
