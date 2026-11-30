import type { ChangeEventHandler, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import useModalDialog from '../hooks/useModalDialog';
import styles from './ModalSurface.module.css';

/** Keeps existing overlay/box layouts while adding native modality. */
export default function ModalSurface({ children, labelledBy, busy, onClose, onChange }: {
  children: ReactNode; labelledBy: string; busy: boolean; onClose: () => void;
  onChange?: ChangeEventHandler<HTMLDialogElement>;
}) {
  const ref = useModalDialog();
  return createPortal(<dialog ref={ref} className={`modal-overlay ${styles.surface}`} aria-modal="true" aria-labelledby={labelledBy} aria-busy={busy}
    onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); event.stopPropagation(); if (!busy) onClose(); } }}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={event => { if (event.target === event.currentTarget && !busy) onClose(); }} onChange={onChange}>
    {children}
  </dialog>, document.body);
}
