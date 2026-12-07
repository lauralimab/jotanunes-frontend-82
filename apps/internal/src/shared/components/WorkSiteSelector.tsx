import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useWorkSite } from '../../app/workSite/context';
import { createWorkSiteSearch, nextWorkSiteOption, workSitePopoverPosition, type WorkSiteSearchResult } from '../../app/workSite/search';
import { getWorkSites } from '../api/worksite';
import Icon from './Icon';
import Skeleton from './Skeleton';
import styles from './WorkSiteSelector.module.css';

let autoPrompted = false;

export default function WorkSiteSelector() {
  const context = useWorkSite();
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState('');
  const [index, setIndex] = useState(-1);
  const [position, setPosition] = useState<ReturnType<typeof workSitePopoverPosition>>();
  const [result, setResult] = useState<WorkSiteSearchResult>({ term: '', items: [], loading: false, error: null });
  const [searcher] = useState(() => createWorkSiteSearch((name, signal) => getWorkSites(signal, name), setResult));
  const items = result.term === term && !result.loading ? result.items : [];
  const activeIndex = index >= 0 && index < items.length ? index : -1;
  const loading = result.term !== term || result.loading;
  const canRetryValidation = Boolean(context.error && (context.pendingId !== null || context.activeWorkSite));
  const name = context.loading ? context.revalidating ? 'Validando obra salva…' : 'Validando obra…' : context.activeWorkSite?.name ?? 'Selecionar obra';

  function close(restoreFocus = false) {
    if (popoverRef.current?.matches(':popover-open')) popoverRef.current.hidePopover();
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }
  function updatePosition() {
    if (!triggerRef.current) return;
    setPosition(workSitePopoverPosition(triggerRef.current.getBoundingClientRect(), window.visualViewport?.width ?? window.innerWidth, window.visualViewport?.height ?? window.innerHeight));
  }
  function show() {
    updatePosition(); setIndex(-1); setTerm('');
    setResult({ term: '', loading: true, items: [], error: null });
    popoverRef.current?.showPopover(); setOpen(true);
    inputRef.current?.focus();
  }
  async function select(id: number) { if (await context.selectWorkSite(id)) close(popoverRef.current?.matches(':popover-open') ?? false); }
  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault(); setIndex(nextWorkSiteOption(activeIndex, event.key, items.length));
    } else if (event.key === 'Enter') {
      event.preventDefault(); if (activeIndex >= 0) void select(items[activeIndex].id);
    } else if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); close(true);
    }
  }

  // Ao entrar no sistema sem obra selecionada, abre a seleção automaticamente (uma vez por carregamento).
  const shouldPrompt = context.initialized && !context.loading && !context.error && !context.activeWorkSite;
  useEffect(() => {
    if (!shouldPrompt || autoPrompted) return;
    const frame = requestAnimationFrame(() => {
      if (autoPrompted || popoverRef.current?.matches(':popover-open')) return;
      autoPrompted = true;
      show();
    });
    return () => cancelAnimationFrame(frame);
  }, [shouldPrompt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open) searcher.search(term);
    return () => searcher.cancel();
  }, [open, term, searcher]);

  useEffect(() => {
    if (!open) return;
    const resize = () => {
      if (triggerRef.current) setPosition(workSitePopoverPosition(triggerRef.current.getBoundingClientRect(), window.visualViewport?.width ?? window.innerWidth, window.visualViewport?.height ?? window.innerHeight));
    };
    const scroll = (event: Event) => {
      if (event.target instanceof Node && popoverRef.current?.contains(event.target)) return;
      popoverRef.current?.hidePopover(); setOpen(false);
    };
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    document.addEventListener('scroll', scroll, true);
    return () => {
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
      document.removeEventListener('scroll', scroll, true);
    };
  }, [open]);

  useEffect(() => {
    if (open && activeIndex >= 0) popoverRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex]);

  return <div className={styles.root}>
    <button ref={triggerRef} type="button" className={styles.trigger} aria-label={`Obra selecionada: ${name}`} title={name}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={`${id}-dialog`} onClick={() => open ? close() : show()}
      onKeyDown={event => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); show(); } }}>
      <span className={styles.icon} aria-hidden="true"><Icon name="crane" size={16} /></span>
      <span className={styles.name}>{name}</span>
      <svg className={styles.icon} aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    <div ref={popoverRef} id={`${id}-dialog`} className={styles.popover} style={position} popover="auto" role="dialog" aria-label="Selecionar obra"
      onToggle={event => setOpen(event.currentTarget.matches(':popover-open'))}
      onBlur={event => { if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== triggerRef.current) close(); }}>
      <div className={styles.search}>
        <span className={styles.icon} aria-hidden="true"><Icon name="search" size={16} /></span>
        <input ref={inputRef} type="search" role="combobox" aria-label="Buscar obra" placeholder="Buscar obra..." autoComplete="off"
          value={term} aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-options`}
          aria-activedescendant={activeIndex >= 0 ? `${id}-option-${items[activeIndex].id}` : undefined}
          onChange={event => { setTerm(event.target.value); setIndex(-1); }} onKeyDown={onSearchKeyDown} />
      </div>
      {(context.error || context.changeError) && <p role="alert" className={`${styles.message} ${styles.error}`}>{context.error || context.changeError}</p>}
      {context.persistenceError && <p role="status" className={styles.message}>{context.persistenceError}</p>}
      <ul id={`${id}-options`} className={styles.list} role="listbox" aria-label="Obras disponíveis" aria-busy={loading}>
        {items.map((site, itemIndex) => <li key={site.id} id={`${id}-option-${site.id}`} className={styles.option} role="option"
          aria-selected={site.id === context.activeWorkSiteId} data-active={itemIndex === activeIndex} data-index={itemIndex}
          onPointerMove={() => setIndex(itemIndex)} onMouseDown={event => event.preventDefault()} onClick={() => void select(site.id)}>
          <span title={site.name}>{site.name}</span>{site.id === context.activeWorkSiteId && <span className={styles.icon} aria-hidden="true"><Icon name="check" size={15} /></span>}
        </li>)}
      </ul>
      <div aria-live="polite">
        {loading && <div role="status" aria-label="Carregando obras" className={styles.message}><Skeleton width="90%" height={16} /><div style={{ marginTop: 10 }}><Skeleton width="70%" height={16} /></div></div>}
        {!loading && result.error && <p role="alert" className={`${styles.message} ${styles.error}`}>{result.error}</p>}
        {!loading && !result.error && !items.length && <p className={styles.message}>Nenhuma obra encontrada.</p>}
      </div>
      {(result.error || canRetryValidation) && <div className={styles.footer}>
        {result.error && <button type="button" onClick={() => searcher.search(term)}>Tentar pesquisa novamente</button>}
        {canRetryValidation && <button type="button" onClick={() => void context.retryValidation()}>Validar obra novamente</button>}
      </div>}
    </div>
  </div>;
}
