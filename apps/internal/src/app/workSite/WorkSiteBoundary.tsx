import NoWorkSiteSelected from '../../shared/components/NoWorkSiteSelected';
import { useEffect, useState, type ReactNode } from 'react';
import { getWorkSite } from '../../shared/api/worksite';
import type { WorkSite } from '../../shared/types/worksite';
import Header from '../../shared/components/Header';
import PageWrapper from '../../shared/components/PageWrapper';
import Skeleton from '../../shared/components/Skeleton';
import { useWorkSite } from './context';
import { validWorkSite } from './selection';

function WorkSiteMismatch({ workSiteId }: { workSiteId: number }) {
  const { selectWorkSite, loading } = useWorkSite();
  const [result, setResult] = useState<{ id: number; workSite: WorkSite | null; error?: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    getWorkSite(workSiteId, controller.signal).then(workSite => {
      if (controller.signal.aborted) return;
      if (!validWorkSite(workSite) || workSite.id !== workSiteId) throw new Error('Não foi possível identificar a obra deste contexto.');
      setResult({ id: workSiteId, workSite });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ id: workSiteId, workSite: null, error: error instanceof Error ? error.message : 'Obra indisponível.' });
    });
    return () => controller.abort();
  }, [workSiteId]);
  const current = result?.id === workSiteId ? result : null;
  return <div role="status">
    <h2 style={{ marginTop: 0, fontSize: 18 }}>Obra diferente da seleção atual</h2>
    <p>O contexto informado nesta URL pertence a outra obra. A seleção não foi alterada.</p>
    {!current ? <Skeleton width={200} height={18} /> : current.error ? <p role="alert">{current.error}</p>
      : <button type="button" className="btn btn-primary" disabled={loading} onClick={() => void selectWorkSite(workSiteId)}>Selecionar {current.workSite?.name}</button>}
  </div>;
}

/** Operational pages opt in to integrationReady only after their queries and resource links are scoped. */
export default function WorkSiteBoundary({ children, operational, title, subtitle, requiredWorkSiteId, integrationReady = false, integrationMessage, embedded = false }: {
  children: ReactNode; operational: boolean; title: string; subtitle?: string;
  requiredWorkSiteId?: number; integrationReady?: boolean; integrationMessage?: string; embedded?: boolean;
}) {
  const context = useWorkSite();
  if (!operational) return <>{children}</>;
  const mismatch = context.activeWorkSiteId !== null && requiredWorkSiteId !== undefined && requiredWorkSiteId !== context.activeWorkSiteId;
  if (context.initialized && !context.loading && !context.error && context.activeWorkSite && !mismatch && integrationReady) return <>{children}</>;
  const content = context.initialized && !context.loading && !context.error && !context.activeWorkSite
    ? <NoWorkSiteSelected />
    : <section className="card" aria-busy={context.loading}>
        {!context.initialized || context.loading ? <div role="status" aria-label="Validando obra selecionada"><Skeleton width={200} height={20} /><div style={{ marginTop: 12 }}><Skeleton width="min(100%, 30rem)" height={14} /></div></div>
          : context.error ? <div role="alert"><h2 style={{ marginTop: 0, fontSize: 18 }}>Não foi possível validar a obra</h2><p>{context.error}</p>{context.pendingId !== null || context.activeWorkSite ? <button type="button" className="btn btn-secondary" onClick={() => void context.retryValidation()}>Tentar novamente</button> : <p>Escolha outra obra no cabeçalho.</p>}</div>
          : mismatch ? <WorkSiteMismatch workSiteId={requiredWorkSiteId!} />
          : <div role="status"><h2 style={{ marginTop: 0, fontSize: 18 }}>Integração por obra pendente</h2><p>{integrationMessage ?? 'Esta seção ainda não está disponível para consulta por obra.'}</p><p>Obra selecionada: <strong>{context.activeWorkSite?.name}</strong></p></div>}
      </section>;
  return embedded ? content : <><Header title={title} subtitle={subtitle} /><PageWrapper>{content}</PageWrapper></>;
}
