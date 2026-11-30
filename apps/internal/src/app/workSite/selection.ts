import ApiError from '../../shared/api/ApiError';
import type { WorkSite } from '../../shared/types/worksite';

export const WORK_SITE_STORAGE_KEY = 'jotanunes.internal.workSiteId';
export type SelectionStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
export type WorkSiteState = {
  activeWorkSite: WorkSite | null;
  pendingId: number | null;
  initialized: boolean;
  loading: boolean;
  revalidating: boolean;
  error: string | null;
  persistenceError: string | null;
  revision: number;
  navigateOnChange: boolean;
};
export type SelectionAction =
  | { type: 'validating'; id: number; restoring: boolean }
  | { type: 'selected'; workSite: WorkSite; userChange: boolean; persistenceError: string | null }
  | { type: 'failed'; id: number; missing: boolean; error: string; persistenceError?: string | null }
  | { type: 'cleared'; persistenceError: string | null }
  | { type: 'cancelled' };

export function validWorkSite(value: WorkSite | null | undefined): value is WorkSite {
  return Boolean(value && Number.isSafeInteger(value.id) && value.id > 0 && typeof value.name === 'string' && value.name.trim());
}

export function readSelection(storage: SelectionStorage): { id: number | null; error: string | null } {
  try {
    const raw = storage?.getItem(WORK_SITE_STORAGE_KEY);
    if (raw == null) return { id: null, error: null };
    const id = Number(raw);
    if (/^[1-9]\d*$/.test(raw) && Number.isSafeInteger(id)) return { id, error: null };
    storage?.removeItem(WORK_SITE_STORAGE_KEY);
    return { id: null, error: null };
  } catch {
    return { id: null, error: 'Não foi possível recuperar a obra salva neste navegador.' };
  }
}

export function saveSelection(storage: SelectionStorage, id: number | null): string | null {
  try {
    if (!storage) return 'A seleção funciona nesta sessão, mas não pode ser salva neste navegador.';
    if (id === null) storage.removeItem(WORK_SITE_STORAGE_KEY);
    else storage.setItem(WORK_SITE_STORAGE_KEY, String(id));
    return null;
  } catch {
    return 'Não foi possível salvar a seleção neste navegador.';
  }
}

export function initialWorkSiteState(saved: { id: number | null; error: string | null }): WorkSiteState {
  return {
    activeWorkSite: null, pendingId: saved.id, initialized: saved.id === null,
    loading: saved.id !== null, revalidating: saved.id !== null,
    error: null, persistenceError: saved.error, revision: 0, navigateOnChange: false,
  };
}

export function workSiteReducer(state: WorkSiteState, action: SelectionAction): WorkSiteState {
  switch (action.type) {
    case 'validating': return { ...state, pendingId: action.id, loading: true, revalidating: action.restoring, error: null };
    case 'selected': return {
      ...state, activeWorkSite: action.workSite, pendingId: null, initialized: true, loading: false, revalidating: false,
      error: null, persistenceError: action.persistenceError, revision: state.revision + 1,
      navigateOnChange: action.userChange && state.activeWorkSite?.id !== action.workSite.id,
    };
    case 'failed': return {
      ...state, activeWorkSite: action.missing && state.activeWorkSite?.id === action.id ? null : state.activeWorkSite,
      pendingId: action.missing ? null : action.id, initialized: true, loading: false, revalidating: false,
      error: action.error, persistenceError: action.persistenceError ?? state.persistenceError,
    };
    case 'cleared': return {
      ...initialWorkSiteState({ id: null, error: action.persistenceError }), revision: state.revision + 1, navigateOnChange: true,
    };
    case 'cancelled': return { ...state, initialized: true, pendingId: null, loading: false, revalidating: false };
  }
}

/** Coordinates API validation only; the React reducer remains the source of selection state. */
export function createWorkSiteValidator(
  fetchWorkSite: (id: number, signal: AbortSignal) => Promise<WorkSite>,
  dispatch: (action: SelectionAction) => void,
  storage: SelectionStorage,
) {
  let version = 0;
  let controller: AbortController | null = null;
  function cancel() { version += 1; controller?.abort(); }
  async function validate(id: number, options: { restoring?: boolean; userChange?: boolean; beforeCommit?: () => Promise<boolean> } = {}) {
    cancel();
    const requestVersion = version;
    controller = new AbortController();
    const signal = controller.signal;
    dispatch({ type: 'validating', id, restoring: Boolean(options.restoring) });
    try {
      if (!Number.isSafeInteger(id) || id <= 0) throw new ApiError('invalid-response', 'Identificador da obra inválido.');
      const workSite = await fetchWorkSite(id, signal);
      if (signal.aborted || version !== requestVersion) return false;
      if (!validWorkSite(workSite) || workSite.id !== id) throw new ApiError('invalid-response', 'A API retornou uma obra inválida.');
      if (options.beforeCommit && !await options.beforeCommit()) {
        if (version === requestVersion && !signal.aborted) dispatch({ type: 'cancelled' });
        return false;
      }
      if (signal.aborted || version !== requestVersion) return false;
      dispatch({ type: 'selected', workSite, userChange: Boolean(options.userChange), persistenceError: saveSelection(storage, id) });
      return true;
    } catch (error) {
      if (signal.aborted || version !== requestVersion) return false;
      const missing = error instanceof ApiError && error.status === 404;
      const persisted = readSelection(storage).id;
      const persistenceError = missing && persisted === id ? saveSelection(storage, null) : undefined;
      dispatch({ type: 'failed', id, missing, persistenceError,
        error: missing ? 'Esta obra não está mais disponível. Selecione outra obra.' : error instanceof Error ? error.message : 'Não foi possível validar a obra. Tente novamente.',
      });
      return false;
    }
  }
  return { validate, cancel };
}

export function workSiteChangeDestination(pathname: string, search: string): string | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/obras' || /^\/obras\/\d+$/.test(path) || path === '/tipos-documentos') return null;
  const params = new URLSearchParams(search);
  if (path === '/fornecedores' && params.get('aba') === 'todos') return null;
  if (/^\/fornecedores\/\d+$/.test(path) || (path === '/documentos/analise' && (params.has('documentId') || params.has('companyId')))) return '/dashboard';
  const lists = ['/dashboard', '/fornecedores', '/documentos/analise', '/vencimentos', '/boletim-pagamento', '/autorizacoes-excepcionais', '/recebimento-material', '/notificacoes', '/historico'];
  return lists.includes(path) ? path : null;
}

export type WorkSiteOperation = { dirty: boolean; saving: boolean };
export async function approveWorkSiteChange(operations: WorkSiteOperation[], confirmDiscard: () => boolean | Promise<boolean>): Promise<{ allowed: boolean; error: string | null }> {
  if (operations.some(operation => operation.saving)) return { allowed: false, error: 'Aguarde a gravação terminar antes de trocar de obra.' };
  if (operations.some(operation => operation.dirty) && !await confirmDiscard()) return { allowed: false, error: null };
  return { allowed: true, error: null };
}
