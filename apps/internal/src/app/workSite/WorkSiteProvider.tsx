import { useCallback, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useBlocker } from 'react-router-dom';
import { getWorkSite } from '../../shared/api/worksite';
import { WorkSiteContext } from './context';
import { navigationDiscardsState } from './navigation';
import { useConfirmation } from '../../shared/components/confirmationContext';
import {
  approveWorkSiteChange, createWorkSiteValidator, initialWorkSiteState, readSelection,
  saveSelection, workSiteChangeDestination, workSiteReducer, type SelectionStorage, type WorkSiteOperation,
} from './selection';

function browserStorage(): SelectionStorage {
  try { return window.localStorage; } catch { return null; }
}

export default function WorkSiteProvider({ children }: { children: ReactNode }) {
  const confirm = useConfirmation();
  const [storage] = useState(browserStorage);
  const [saved] = useState(() => readSelection(storage));
  const [state, dispatch] = useReducer(workSiteReducer, saved, initialWorkSiteState);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [validator] = useState(() => createWorkSiteValidator(getWorkSite, dispatch, storage));
  const operations = useRef(new Map<symbol, WorkSiteOperation>());
  const operationVersion = useRef(0);
  const lastNavigationRevision = useRef(0);
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    // StrictMode's setup/cleanup replay should not issue two initial API calls.
    queueMicrotask(() => { if (active && saved.id !== null) void validator.validate(saved.id, { restoring: true }); });
    return () => { active = false; validator.cancel(); };
  }, [validator, saved.id]);

  useEffect(() => {
    if (lastNavigationRevision.current === state.revision) return;
    lastNavigationRevision.current = state.revision;
    if (!state.navigateOnChange) return;
    const destination = workSiteChangeDestination(pathname, search);
    if (destination) navigate(destination, { replace: true });
  }, [state.revision, state.navigateOnChange, pathname, search, navigate]);

  const blocker = useBlocker(useCallback(({ currentLocation, nextLocation }) => {
    if (!navigationDiscardsState(currentLocation, nextLocation)) return false;
    const current = [...operations.current.values()];
    return current.some(operation => operation.saving || operation.dirty);
  }, []));
  const blockedNavigation = useRef(blocker);
  const navigationConfirmation = useRef<symbol | null>(null);
  useEffect(() => () => { navigationConfirmation.current = null; }, []);
  useEffect(() => {
    blockedNavigation.current = blocker;
    if (blocker.state !== 'blocked' || navigationConfirmation.current) return;
    const current = [...operations.current.values()];
    if (current.some(operation => operation.saving)) {
      setChangeError('Aguarde a gravação terminar antes de navegar.'); blocker.reset(); return;
    }
    if (!current.some(operation => operation.dirty)) { blocker.proceed(); return; }
    const token = Symbol();
    navigationConfirmation.current = token;
    const checkedVersion = operationVersion.current;
    const targetKey = blocker.location.key;
    void confirm('Descartar alterações não salvas e sair desta página?', { confirmLabel: 'Descartar e sair' }).then(approved => {
      if (navigationConfirmation.current !== token) return;
      navigationConfirmation.current = null;
      const latest = blockedNavigation.current;
      if (latest.state !== 'blocked') return;
      if (approved && latest.location.key === targetKey && operationVersion.current === checkedVersion &&
        ![...operations.current.values()].some(operation => operation.saving)) latest.proceed();
      else latest.reset();
    });
  }, [blocker, confirm]);

  const registerOperation = useCallback((operation: WorkSiteOperation) => {
    const key = Symbol();
    operations.current.set(key, operation); operationVersion.current += 1;
    return () => { operations.current.delete(key); operationVersion.current += 1; };
  }, []);

  const approveChange = useCallback(async () => {
    const checkedVersion = operationVersion.current;
    const result = await approveWorkSiteChange([...operations.current.values()], () =>
      confirm('Existem alterações não salvas. Deseja descartá-las e trocar de obra?', { title: 'Trocar de obra', confirmLabel: 'Descartar e trocar' }));
    if (result.allowed && operationVersion.current !== checkedVersion) {
      setChangeError('Os dados foram alterados durante a confirmação. Tente novamente.'); return false;
    }
    setChangeError(result.error);
    return result.allowed;
  }, [confirm]);

  const selectWorkSite = useCallback(async (id: number) => {
    if (state.activeWorkSite?.id === id && !state.error && !state.loading) return true;
    const checkedVersion = operationVersion.current;
    if (!await approveChange()) return false;
    return validator.validate(id, { userChange: true, beforeCommit: async () =>
      operationVersion.current === checkedVersion || await approveChange(),
    });
  }, [state.activeWorkSite?.id, state.error, state.loading, approveChange, validator]);

  const clearSelection = useCallback(async () => {
    const checkedVersion = operationVersion.current;
    if (!await approveChange()) return false;
    if (operationVersion.current !== checkedVersion && !await approveChange()) return false;
    validator.cancel();
    dispatch({ type: 'cleared', persistenceError: saveSelection(storage, null) });
    return true;
  }, [approveChange, validator, storage]);

  const retryValidation = useCallback(() => {
    const id = state.pendingId ?? state.activeWorkSite?.id;
    return id === undefined || id === null ? Promise.resolve(false) : validator.validate(id);
  }, [state.pendingId, state.activeWorkSite?.id, validator]);

  return <WorkSiteContext.Provider value={{ ...state, activeWorkSiteId: state.activeWorkSite?.id ?? null,
    changeError, selectWorkSite, clearSelection, retryValidation, registerOperation }}>{children}</WorkSiteContext.Provider>;
}
