import { useId, type ReactNode } from "react";
import useModalDialog from '../hooks/useModalDialog';
import Icon from "./Icon";
import styles from "./Modal.module.css";
import confirmationStyles from "./ConfirmationModal.module.css";

export default function Modal({ title, subtitle, icon, className = "", busy, onClose, children, role, describedBy }: { title: string; subtitle?: string; icon?: string; className?: string; busy: boolean; onClose: () => void; children: ReactNode; role?: 'dialog' | 'alertdialog'; describedBy?: string }) {
  const ref = useModalDialog();
  const id = useId();
  return <dialog ref={ref} role={role} className={`modal-box ${styles.dialog} ${className}`} aria-labelledby={id} aria-describedby={describedBy ?? (subtitle ? `${id}-subtitle` : undefined)}
    onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); event.stopPropagation(); if (!busy) onClose(); } }}
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <header className={`${styles.header} ${icon ? styles.headerWithIcon : ""}`}>
      <div className={confirmationStyles.actionHeading}>
        {icon && <span className={confirmationStyles.actionIcon} aria-hidden="true"><Icon name={icon} size={21} /></span>}
        <div><h3 id={id}>{title}</h3>{subtitle && <p id={`${id}-subtitle`} className={confirmationStyles.subtitle}>{subtitle}</p>}</div>
      </div>
      <button type="button" className="btn btn-ghost btn-icon btn-return" aria-label="Fechar modal" disabled={busy} onClick={onClose}><Icon name="x" size={18} /></button>
    </header>
    {children}
  </dialog>;
}
