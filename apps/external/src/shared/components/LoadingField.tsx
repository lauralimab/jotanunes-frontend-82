import type { ReactNode } from "react";
import Skeleton from "./Skeleton";

export default function LoadingField({ loading, label, children }: { loading: boolean; label: string; children: ReactNode }) {
  if (!loading) return <>{children}</>;

  return (
    <div role="status" aria-label={label} aria-busy="true">
      <Skeleton width="100%" height={42} borderRadius={9} />
    </div>
  );
}
