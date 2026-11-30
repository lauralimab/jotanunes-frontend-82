import { useId, useRef, useState } from 'react';
import type { WorkSite } from '../../../../shared/types/worksite';
import styles from './CreateSupplyRequestModal.module.css';

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');

/** A typed query never replaces the committed worksite until an existing option is chosen. */
export default function RequestWorkSiteCombobox({ sites, value, onChange, disabled }: {
  sites: WorkSite[]; value: string; onChange: (value: string) => void; disabled: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const selected = sites.find(site => String(site.id) === value);
  const options = sites.filter(site => normalize(site.name).includes(normalize(query.trim())));
  function close() { setOpen(false); setQuery(''); setActive(-1); }
  function choose(index: number) {
    const site = options[index];
    if (!site) return;
    if (String(site.id) !== value) onChange(String(site.id));
    close();
  }
  return <div className={styles.workSitePicker}>
    <label className={styles.fieldLabel} htmlFor={id}>Obra</label>
    <input ref={input} id={id} className="input-base" role="combobox" aria-label="Selecionar obra"
      aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-options`} aria-haspopup="listbox"
      aria-activedescendant={open && active >= 0 && options[active] ? `${id}-option-${active}` : undefined}
      autoComplete="off" disabled={disabled} placeholder="Buscar e selecionar obra..."
      value={open ? query : selected?.name ?? ''}
      onFocus={() => { setOpen(true); setQuery(''); setActive(-1); }}
      onClick={() => { if (!open) { setOpen(true); setQuery(''); } }} onBlur={close}
      onChange={event => { setQuery(event.target.value); setOpen(true); setActive(-1); }}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault(); setOpen(true);
          const next = event.key === 'ArrowDown' ? Math.min(active + 1, options.length - 1) : Math.max(active - 1, 0);
          setActive(next);
          document.getElementById(`${id}-option-${next}`)?.scrollIntoView({ block: 'nearest' });
        } else if (event.key === 'Enter' && open) {
          event.preventDefault(); choose(active >= 0 ? active : options.length === 1 ? 0 : -1);
        } else if (event.key === 'Escape' && open) {
          event.preventDefault(); event.stopPropagation(); close();
        } else if (event.key === 'Tab') close();
      }} />
    {open && <div id={`${id}-options`} className={styles.supplierOptions} role="listbox" aria-label="Obras da solicitação">
      {options.map((site, index) => <button key={site.id} id={`${id}-option-${index}`} type="button" tabIndex={-1}
        role="option" aria-selected={String(site.id) === value} data-active={active === index || undefined}
        className={styles.supplierOption} onMouseDown={event => event.preventDefault()}
        onMouseEnter={() => setActive(index)} onClick={() => choose(index)}>{site.name}</button>)}
      {!options.length && <p className={styles.supplierStatus} role="status">Nenhuma obra encontrada.</p>}
    </div>}
  </div>;
}
