import Skeleton from "../../../../shared/components/Skeleton";
import styles from "../../../../shared/components/SkeletonLayouts.module.css";

export default function PendencyHistorySkeleton() {
  return (
    <div className={styles.lines} role="status" aria-label="Carregando histórico de envios" aria-busy="true">
      {Array.from({ length: 3 }, (_, index) => (
        <div className={styles.history} key={index}>
          <div className={styles.row}><Skeleton width={180} height={15} /><Skeleton width={90} height={23} borderRadius={999} /></div>
          <Skeleton width={220} height={13} />
          <Skeleton width={150} height={12} />
          <div className={styles.row}><Skeleton width={190} height={13} /><Skeleton width={100} height={32} borderRadius={9} /></div>
        </div>
      ))}
    </div>
  );
}
