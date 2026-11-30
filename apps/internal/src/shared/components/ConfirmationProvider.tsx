import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Modal from './Modal';
import { ConfirmationContext, type Confirm, type ConfirmationOptions } from './confirmationContext';
import styles from './SystemConfirmation.module.css';

export default function ConfirmationProvider({ children }: { children: ReactNode }) {
  const messageId = useId();
  const [request, setRequest] = useState<{ message: string; options: ConfirmationOptions } | null>(null);
  const pending = useRef<((answer: boolean) => void) | null>(null);
  const resolution = useRef<{ resolve: (answer: boolean) => void; answer: boolean } | null>(null);
  const confirm: Confirm = useCallback((message, options = {}) => {
    // Repeated clicks must not open overlapping dialogs or approve a second operation.
    if (pending.current) return Promise.resolve(false);
    return new Promise<boolean>(resolve => {
      pending.current = resolve;
      setRequest({ message, options });
    });
  }, []);
  const settle = useCallback((answer: boolean) => {
    if (!pending.current || resolution.current) return;
    resolution.current = { resolve: pending.current, answer };
    setRequest(null);
  }, []);
  useEffect(() => {
    // Resolve only after the dialog's focus/overflow cleanup, before a caller closes its form.
    if (request || !resolution.current) return;
    const completed = resolution.current;
    resolution.current = null; pending.current = null;
    completed.resolve(completed.answer);
  }, [request]);
  useEffect(() => () => { pending.current?.(false); pending.current = null; resolution.current = null; }, []);
  return <ConfirmationContext.Provider value={confirm}>
    {children}
    {request && createPortal(<Modal title={request.options.title ?? 'Alterações não salvas'} icon="alert" role="alertdialog" describedBy={messageId} busy={false} onClose={() => settle(false)}>
      <p id={messageId} className={styles.message}>{request.message}</p>
      <footer className={styles.footer}>
        <button autoFocus type="button" className="btn btn-secondary" onClick={() => settle(false)}>{request.options.cancelLabel ?? 'Continuar editando'}</button>
        <button type="button" className="btn btn-primary btn-danger" onClick={() => settle(true)}>{request.options.confirmLabel ?? 'Descartar alterações'}</button>
      </footer>
    </Modal>, document.body)}
  </ConfirmationContext.Provider>;
}
