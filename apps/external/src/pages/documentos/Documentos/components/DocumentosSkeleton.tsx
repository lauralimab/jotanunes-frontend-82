import Skeleton from "../../../../shared/components/Skeleton";
import styles from "../../../../shared/components/SkeletonLayouts.module.css";

export default function DocumentosSkeleton() {
  return (
    <div className={styles.stack} role="status" aria-label="Carregando documentos" aria-busy="true">
      <div className={styles.documents}>
        {Array.from({ length: 4 }, (_, index) => (
          <div className={`stat-card ${styles.lines}`} key={index}>
            <Skeleton width={140} height={12} />
            <Skeleton width={55} height={28} />
          </div>
        ))}
      </div>
      <div className={styles.row}>
        <Skeleton width="min(100%, 320px)" height={42} borderRadius={9} />
        <Skeleton width={180} height={42} borderRadius={9} />
      </div>
      <div className={styles.row}>{[0, 1, 2].map(index => <Skeleton key={index} width={140} height={38} borderRadius={9} />)}</div>
      <Skeleton width={180} height={17} />
      <div className={styles.documents}>
        {Array.from({ length: 6 }, (_, index) => (
          <div className={`card ${styles.document}`} key={index}>
            <div className={styles.identity}>
              <Skeleton width={42} height={42} borderRadius={11} />
              <div className={styles.lines}><Skeleton width={180} height={15} /><Skeleton width={110} height={12} /></div>
            </div>
            <Skeleton width={85} height={23} borderRadius={999} />
            <div className={styles.row}><Skeleton width={100} height={13} /><Skeleton width={100} height={13} /></div>
            <div className={styles.row}><Skeleton width={110} height={32} borderRadius={9} /><Skeleton width={100} height={32} borderRadius={9} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
