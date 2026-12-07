import { useConfirmation } from '../../../shared/components/confirmationContext';
import { useWorkSite } from "../../../app/workSite/context";
import { useFormOperation } from "../../../app/workSite/useOperation";
import { useId, useRef, useState, type FormEvent } from "react";
import { createWorkSite, updateWorkSite } from "../../../shared/api/worksite";
import type { WorkSite } from "../../../shared/types/worksite";
import WorkSiteDialog from "./WorkSiteDialog";
import { validateWorkSite } from "./workSiteValidation";
import styles from "../obras.module.css";
import WorkSiteImagePicker from './WorkSiteImagePicker';
import { workSiteImages, type WorkSiteImageDraft } from '../../../shared/api/workSiteImages';

export default function WorkSiteFormModal({ workSite, onClose, onSaved }: { workSite?: WorkSite; onClose: () => void; onSaved: (workSite: WorkSite) => void }) {
  const { activeWorkSiteId, retryValidation } = useWorkSite();
  const confirm = useConfirmation();
  const [dirty, setDirty] = useState(false);
  const { run: runOperation, finish } = useFormOperation(dirty);
  const [imageDraft, setImageDraft] = useState<WorkSiteImageDraft>({ kind: 'unchanged' });
  const [preparingImage, setPreparingImage] = useState(false);
  const close = async () => { if (!submitting.current && !busy && (!dirty || (await confirm("Descartar alterações não salvas?")))) { if (submitting.current || !finish()) return; onClose(); } };
  const id = useId();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || preparingImage) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const { payload, errors: nextErrors } = validateWorkSite(String(data.get("name") ?? ""), String(data.get("renewalPeriodDays") ?? ""));
    setErrors(nextErrors); setError("");
    if (Object.keys(nextErrors).length) {
      const field = form.elements.namedItem(Object.keys(nextErrors)[0]);
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }
    submitting.current = true; setBusy(true);
    try {
      const saved = await runOperation(async () => {
        // Cadastro: dados e imagem vão juntos (multipart). Edição: dados em JSON e a imagem na rota própria.
        if (!workSite) return createWorkSite(payload, imageDraft.kind === 'selected' ? imageDraft.preview.file : null);
        const updated = await updateWorkSite(workSite.id, payload);
        const withImage = await workSiteImages.persist(workSite.id, imageDraft);
        return withImage ?? updated;
      });
      if (saved.id === activeWorkSiteId) await retryValidation();
      finish(); setDirty(false); onSaved(saved);
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Não foi possível salvar a obra."); }
    finally { submitting.current = false; setBusy(false); }
  }
  return <WorkSiteDialog title={workSite ? "Editar obra" : "Nova obra"} subtitle={workSite ? "Atualizar os dados da obra" : "Cadastrar uma nova obra"} icon={workSite ? "edit" : "crane"} busy={busy} onClose={close}>
    <form noValidate className={styles.form} onSubmit={submit} aria-busy={busy} onInput={event => { setDirty(true); if (event.target instanceof HTMLInputElement) { const name = event.target.name; setErrors(current => ({ ...current, [name]: "" })); } }}>
      <div className={`${styles.body} ${styles.workSiteFormBody}`}>
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div className={styles.fields}>
          <label className={styles.field}><span>Nome da obra *</span><input autoFocus className="input-base" name="name" maxLength={100} placeholder="Ex.: Residencial Jardim das Flores" defaultValue={workSite?.name ?? ""} disabled={busy} required aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? `${id}-name-error` : undefined} />{errors.name && <span id={`${id}-name-error`} className={styles.fieldError}>{errors.name}</span>}</label>
          <label className={styles.field}><span>Período de envio de documentação (dias) *</span><input className="input-base" name="renewalPeriodDays" inputMode="numeric" maxLength={10} placeholder="Ex.: 30" defaultValue={workSite?.renewalPeriodDays ?? 30} disabled={busy} required aria-invalid={Boolean(errors.renewalPeriodDays)} aria-describedby={`${id}-period-hint${errors.renewalPeriodDays ? ` ${id}-period-error` : ""}`} /><span id={`${id}-period-hint`} className={styles.hint}>Até 15 dias: medição quinzenal, com janelas de 5 a 10 e de 20 a 25. Acima de 15 dias: medição mensal, com envio de 5 a 10 do mês seguinte.</span>{errors.renewalPeriodDays && <span id={`${id}-period-error`} className={styles.fieldError}>{errors.renewalPeriodDays}</span>}</label>
        </div>
        <WorkSiteImagePicker existing={workSiteImages.resolve(workSite)} value={imageDraft} busy={busy}
          onPreparing={setPreparingImage} onChange={draft => { setDirty(true); setImageDraft(draft); }} />
      </div>
      <footer className={styles.footer}><button type="button" className="btn btn-secondary btn-return" onClick={close} disabled={busy}>Cancelar</button><button type="submit" className="btn btn-primary" disabled={busy || preparingImage}>{busy ? "Salvando..." : workSite ? "Salvar alterações" : "Cadastrar obra"}</button></footer>
    </form>
  </WorkSiteDialog>;
}
