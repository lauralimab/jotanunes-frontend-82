import { useCallback, useEffect, useRef } from 'react';
import { useWorkSite, useWorkSiteOperationGuard } from './context';

/** Synchronous saving lock also covers the time before React commits a render. */
export function useFormOperation(dirty = false) {
  const { registerOperation } = useWorkSite();
  const running = useRef(false);
  const releaseDirty = useWorkSiteOperationGuard({ dirty, saving: false });
  const unloadRef = useRef<((event: BeforeUnloadEvent) => void) | null>(null);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    unloadRef.current = beforeUnload;
    window.addEventListener('beforeunload', beforeUnload);
    return () => { window.removeEventListener('beforeunload', beforeUnload); if (unloadRef.current === beforeUnload) unloadRef.current = null; };
  }, [dirty]);
  const finish = useCallback(() => {
    if (running.current) return false;
    releaseDirty();
    if (unloadRef.current) window.removeEventListener('beforeunload', unloadRef.current);
    unloadRef.current = null;
    return true;
  }, [releaseDirty]);
  const run = useCallback(async <T,>(operation: () => Promise<T>): Promise<T> => {
    if (running.current) throw new Error('Uma operação já está em andamento.');
    running.current = true;
    const release = registerOperation({ dirty, saving: true });
    const beforeUnload = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', beforeUnload);
    try { return await operation(); }
    finally { window.removeEventListener('beforeunload', beforeUnload); release(); running.current = false; }
  }, [registerOperation, dirty]);
  return { run, finish };
}

/** Existing consumers keep the callable API; forms can opt in to explicit completion. */
export default function useOperation(dirty = false) { return useFormOperation(dirty).run; }
