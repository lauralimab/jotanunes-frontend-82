import styles from "../obras.module.css";
import type { WorkSiteImage } from '../../../shared/api/workSiteImages';
import WorkSiteImageView from './WorkSiteImageView';

export default function WorkSiteCover({ image = null, name = '' }: { image?: WorkSiteImage | null; name?: string }) {
  return <WorkSiteImageView image={image} name={name} variant="cover" className={styles.workSiteCover} />;
}
