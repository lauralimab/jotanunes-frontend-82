import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { createWorkSiteImagePreview, WORK_SITE_IMAGE_ACCEPT, workSiteImages, type WorkSiteImage, type WorkSiteImageDraft } from '../../../shared/api/workSiteImages';
import WorkSiteImageView from './WorkSiteImageView';
import Icon from '../../../shared/components/Icon';
import styles from './WorkSiteImage.module.css';

export default function WorkSiteImagePicker({ existing, value, onChange, busy, onPreparing }: {
  existing: WorkSiteImage | null; value: WorkSiteImageDraft; onChange: (value: WorkSiteImageDraft) => void;
  busy: boolean; onPreparing: (preparing: boolean) => void;
}) {
  const id = useId();
  const version = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => () => { version.current += 1; }, []);
  useEffect(() => () => { if (value.kind === 'selected') URL.revokeObjectURL(value.preview.url); }, [value]);
  async function select(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file || busy) return;
    const current = ++version.current;
    setError(''); setPreparing(true); onPreparing(true);
    try {
      const preview = await createWorkSiteImagePreview(file);
      if (current !== version.current) { URL.revokeObjectURL(preview.url); return; }
      onChange({ kind: 'selected', preview });
    } catch (cause) {
      if (current === version.current) setError(cause instanceof Error ? cause.message : 'Não foi possível abrir a imagem.');
    } finally {
      if (current === version.current) { setPreparing(false); onPreparing(false); }
    }
  }
  const image = value.kind === 'selected' ? value.preview : value.kind === 'removed' ? null : existing;
  return <section className={styles.picker} aria-labelledby={`${id}-title`} aria-busy={preparing}>
    <h4 id={`${id}-title`}>Imagem da obra</h4>
    <input ref={inputRef} hidden type="file" aria-label="Selecionar imagem da obra" accept={WORK_SITE_IMAGE_ACCEPT} disabled={busy || preparing} onChange={event => void select(event)} />
    {image ? <div className={styles.selection}>
      <WorkSiteImageView image={image} name="em edição" variant="compact" className={styles.thumbnail} />
      <div className={styles.selectionDetails}>
        <p className={styles.filename} title={value.kind === 'selected' ? value.preview.file.name : 'Imagem atual da obra'}>{value.kind === 'selected' ? value.preview.file.name : 'Imagem atual da obra'}</p>
        <p className={styles.hint}>Pré-visualização local</p>
        <div className={styles.controls}>
          <button type="button" className="btn btn-secondary btn-sm" aria-label="Substituir imagem da obra" disabled={busy || preparing} onClick={() => inputRef.current?.click()}>Substituir</button>
          <button type="button" className="btn btn-secondary btn-sm btn-danger" disabled={busy || preparing} onClick={() => { setError(''); onChange(existing ? { kind: 'removed' } : { kind: 'unchanged' }); }}>Remover</button>
        </div>
      </div>
    </div> : <button type="button" className={styles.uploadArea} aria-label="Selecionar imagem da obra" aria-describedby={`${id}-hint${!workSiteImages.available ? ` ${id}-notice` : ''}`} disabled={busy || preparing} onClick={() => inputRef.current?.click()}>
      <Icon name="upload" size={21} /><span>Selecionar imagem</span>
    </button>}
    <p id={`${id}-hint`} className={styles.hint}>JPEG, PNG ou WebP, até 5 MB.</p>
    {value.kind === 'removed' && existing && <button type="button" className="btn btn-secondary btn-sm btn-return" disabled={busy || preparing} onClick={() => onChange({ kind: 'unchanged' })}>Desfazer remoção</button>}
    {preparing && <p className={styles.hint} role="status">Validando imagem…</p>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    {!workSiteImages.available && <p id={`${id}-notice`} className={styles.hint}>A imagem é apenas uma prévia local e ainda não será salva pela API.</p>}
  </section>;
}
