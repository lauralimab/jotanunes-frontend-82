import { useWorkSite } from "../../../app/workSite/context";
import useOperation from "../../../app/workSite/useOperation";
import { useRef, useState, type FormEvent } from "react";
import { deleteWorkSite } from "../../../shared/api/worksite";
import type { WorkSite } from "../../../shared/types/worksite";
import Icon from "../../../shared/components/Icon";
import WorkSiteDialog from "./WorkSiteDialog";
import styles from "../obras.module.css";
import confirmationStyles from "../../../shared/components/ConfirmationModal.module.css";

export default function DeleteWorkSiteModal({ workSite, onClose, onDeleted }: { workSite: WorkSite; onClose: () => void; onDeleted: () => void }) {
  const { activeWorkSiteId, clearSelection } = useWorkSite();
  const runOperation = useOperation();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true; setBusy(true); setError("");
    try {
      await runOperation(() => deleteWorkSite(workSite.id));
      // A successful DELETE is authoritative; invalidation must not depend on a second GET.
      if (workSite.id === activeWorkSiteId) await clearSelection();
      onDeleted();
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível excluir a obra."); }
    finally { submitting.current = false; setBusy(false); }
  }
  return <WorkSiteDialog title="Excluir obra" subtitle="Confirmar exclusão da obra" icon="trash" busy={busy} onClose={onClose}>
    <form className={styles.form} onSubmit={submit} aria-busy={busy}>
      <div className={styles.body}>
        <div className={`${confirmationStyles.impact} ${confirmationStyles.impactWarning} ${styles.deleteNotice}`}>
          <span className={confirmationStyles.impactIcon} aria-hidden="true"><Icon name="alert" size={19} /></span>
          <div><h4>Após a exclusão</h4><p>A obra <strong>{workSite.name}</strong> será excluída. Esta ação não pode ser desfeita.</p></div>
        </div>
        {error && <p role="alert" className={styles.error}>{error}</p>}
      </div>
      <footer className={styles.footer}><button autoFocus type="button" className="btn btn-secondary btn-return" disabled={busy} onClick={onClose}>Cancelar</button><button type="submit" className="btn btn-primary btn-danger" disabled={busy}>{busy ? "Excluindo..." : "Excluir obra"}</button></footer>
    </form>
  </WorkSiteDialog>;
}
