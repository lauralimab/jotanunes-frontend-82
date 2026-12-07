import type { WorkSite } from "../../../shared/types/worksite";
import Icon from "../../../shared/components/Icon";
import Skeleton from "../../../shared/components/Skeleton";
import { workSiteImages } from '../../../shared/api/workSiteImages';
import WorkSiteCover from "./WorkSiteCover";
import styles from "../obras.module.css";

/** Card do catálogo de obras: usado no menu Obras (ver detalhes) e na seleção de obra. */
export default function WorkSiteCard({ workSite, actionLabel, onActivate, selected = false, disabled = false }: {
  workSite: WorkSite; actionLabel: string; onActivate: () => void; selected?: boolean; disabled?: boolean;
}) {
  return <article className={`card ${styles.workSiteCard}`} aria-label={workSite.name} data-selected={selected || undefined}>
    <button type="button" className={styles.cardLink} aria-label={`${actionLabel} ${workSite.name}`} aria-pressed={selected || undefined} disabled={disabled} onClick={onActivate} />
    <WorkSiteCover image={workSiteImages.resolve(workSite)} name={workSite.name} />
    <div className={styles.cardContent}>
      <div className={styles.cardHeading}><span className={styles.cardIcon} aria-hidden="true"><Icon name="crane" size={19} /></span><div className={styles.cardName}><h3 title={workSite.name}>{workSite.name}</h3></div><span className={styles.cardArrow} aria-hidden="true"><Icon name={selected ? "check" : "chevron-right"} size={18} /></span></div>
    </div>
  </article>;
}

export function WorkSiteCardSkeleton() {
  return <div className={`card ${styles.workSiteCard}`} aria-hidden="true"><div className={styles.coverSkeleton} /><div className={styles.cardContent}><div className={styles.cardHeading}><Skeleton width={36} height={36} borderRadius={9} /><div className={styles.cardName}><Skeleton width="90%" height={17} /></div><Skeleton width={18} height={18} /></div></div></div>;
}
