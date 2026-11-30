import { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import type { WorkSiteState, WorkSiteOperation } from './selection';

export type WorkSiteContextValue = WorkSiteState & {
  activeWorkSiteId: number | null;
  changeError: string | null;
  selectWorkSite: (id: number) => Promise<boolean>;
  clearSelection: () => Promise<boolean>;
  retryValidation: () => Promise<boolean>;
  registerOperation: (operation: WorkSiteOperation) => () => void;
};
export const WorkSiteContext = createContext<WorkSiteContextValue | null>(null);

export function useWorkSite() {
  const context = useContext(WorkSiteContext);
  if (!context) throw new Error('useWorkSite deve ser utilizado dentro de WorkSiteProvider.');
  return context;
}

/** Opt-in protection. Each form must register its dirty/saving state during its integration stage. */
export function useWorkSiteOperationGuard({ dirty, saving }: WorkSiteOperation) {
  const { registerOperation } = useWorkSite();
  const releaseRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    const release = registerOperation({ dirty, saving });
    releaseRef.current = release;
    return () => { release(); if (releaseRef.current === release) releaseRef.current = null; };
  }, [registerOperation, dirty, saving]);
  // Called only when this form was saved or its discard was explicitly approved.
  return useCallback(() => { releaseRef.current?.(); releaseRef.current = null; }, []);
}
