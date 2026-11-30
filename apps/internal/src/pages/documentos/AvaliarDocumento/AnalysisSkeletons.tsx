import Skeleton from '../../../shared/components/Skeleton';

export function DocumentPreviewSkeleton() {
  return <div role="status" aria-label="Carregando arquivo do documento" style={{ width: '100%', padding: 24 }}>
    <Skeleton width="100%" height={440} borderRadius={8} />
  </div>;
}

export function AutomaticAnalysisSkeleton() {
  return <div role="status" aria-label="Carregando análise automática" style={{ display: 'grid', gap: 12 }}>
    <Skeleton width="65%" height={18} /><Skeleton width="100%" height={58} /><Skeleton width="80%" height={12} />
  </div>;
}
