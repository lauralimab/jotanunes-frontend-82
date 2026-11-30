import Skeleton from "../../../../shared/components/Skeleton";
import styles from "../../../../shared/components/SkeletonLayouts.module.css";

export default function DashboardSkeleton() {
  return (
    <div className={styles.stack} role="status" aria-label="Carregando dashboard" aria-busy="true">
      <div className={`card ${styles.row}`}>
        <div className={styles.identity}>
          <Skeleton width={48} height={48} borderRadius="50%" />
          <div className={styles.lines}>
            <Skeleton width={200} height={18} />
            <Skeleton width={260} height={13} />
          </div>
        </div>
        <Skeleton width={130} height={34} borderRadius={9} />
      </div>
      <div className={styles.metrics}>
        {Array.from({ length: 4 }, (_, index) => (
          <div className={`stat-card ${styles.lines}`} key={index}>
            <div className={styles.row}>
              <Skeleton width={110} height={12} />
              <Skeleton width={36} height={36} borderRadius={9} />
            </div>
            <Skeleton width={60} height={28} />
            <Skeleton width={130} height={12} />
          </div>
        ))}
      </div>
      <div className={styles.columns}>
        <div className={`card table-card ${styles.lines}`}>
          <div className={styles.row}>
            <Skeleton width={170} height={17} />
            <Skeleton width={80} height={28} borderRadius={9} />
          </div>
          <div className={styles.tableScroll}>
            <table className="table-base" aria-hidden="true">
              <thead><tr>{[140, 80, 70].map((width, index) => <th key={index}><Skeleton width={width} height={12} /></th>)}</tr></thead>
              <tbody>{Array.from({ length: 4 }, (_, index) => (
                <tr key={index}>
                  <td><Skeleton width={170} height={14} /></td>
                  <td><Skeleton width={80} height={23} borderRadius={999} /></td>
                  <td><Skeleton width={70} height={13} /></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
        <div className={`card ${styles.stack}`}>
          <Skeleton width={180} height={17} />
          {[0, 1].map(index => (
            <div className={styles.lines} key={index}>
              <div className={styles.row}><Skeleton width={180} height={13} /><Skeleton width={35} height={13} /></div>
              <Skeleton width="100%" height={6} borderRadius={999} />
              <Skeleton width={120} height={12} />
            </div>
          ))}
          <Skeleton width={150} height={34} borderRadius={9} />
        </div>
      </div>
    </div>
  );
}
