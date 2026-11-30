import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { getWorkSite } from '../api/worksite';
import Icon from './Icon';
import styles from './Breadcrumb.module.css';

export type BreadcrumbItem = { label: ReactNode; to?: string };

/** Same breadcrumb used by worksite details, shared by detail/context pages. */
export default function Breadcrumb({ items, loading = false }: { items: BreadcrumbItem[]; loading?: boolean }) {
  return <nav className={styles.breadcrumb} aria-label="Navegação estrutural"><ol>
    {items.map((item, index) => <li key={index} className={index === items.length - 1 ? styles.current : styles.item}
      aria-current={index === items.length - 1 ? 'page' : undefined} aria-busy={index === items.length - 1 ? loading : undefined}>
      {index > 0 && <span className={styles.separator} aria-hidden="true"><Icon name="chevron-right" size={14} /></span>}
      <span className={styles.name}>{item.to && index < items.length - 1 ? <Link to={item.to}>{item.label}</Link> : item.label}</span>
    </li>)}
  </ol></nav>;
}

/** Resolve the administrative worksite independently of the global selector. */
export function WorkSiteBreadcrumbLabel({ id }: { id: number }) {
  const [result, setResult] = useState<{ id: number; name: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    getWorkSite(id, controller.signal).then(site => {
      if (!controller.signal.aborted && site.id === id) setResult({ id, name: site.name });
    }).catch(() => { /* The route remains usable if only its display name cannot be loaded. */ });
    return () => controller.abort();
  }, [id]);
  return result?.id === id ? result.name : `Obra #${id}`;
}
