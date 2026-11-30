import Skeleton from "../../../../shared/components/Skeleton";
import styles from "../../../../shared/components/SkeletonLayouts.module.css";

export default function PendenciasSkeleton() {
  return (
    <div className={styles.stack} role="status" aria-label="Carregando pendências" aria-busy="true">
      <div className={styles.pendencyMetrics}>
        {Array.from({ length: 3 }, (_, index) => (
          <div className={`stat-card ${styles.lines}`} key={index}>
            <div className={styles.row}><Skeleton width={140} height={12} /><Skeleton width={34} height={34} borderRadius={9} /></div>
            <Skeleton width={55} height={28} />
            <Skeleton width={160} height={12} />
          </div>
        ))}
      </div>
      {[0, 1].map(index => (
        <section className={`card ${styles.stack}`} key={index}>
          <div className={styles.row}>
            <div className={styles.identity}>
              <Skeleton width={42} height={42} borderRadius={11} />
              <div className={styles.lines}><Skeleton width={220} height={17} /><Skeleton width={260} height={13} /></div>
            </div>
            <Skeleton width={110} height={24} borderRadius={999} />
          </div>
          <Skeleton width="100%" height={6} borderRadius={999} />
          {[0, 1].map(row => (
            <div className={styles.row} key={row}>
              <div className={styles.lines}><Skeleton width={200} height={14} /><Skeleton width={150} height={12} /></div>
              <Skeleton width={110} height={34} borderRadius={9} />
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
