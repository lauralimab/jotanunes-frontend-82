import { useState } from 'react';
import Icon from '../../../shared/components/Icon';
import type { WorkSiteImage } from '../../../shared/api/workSiteImages';
import styles from './WorkSiteImage.module.css';

export default function WorkSiteImageView({ image, name, variant = 'preview', className = '' }: {
  image: WorkSiteImage | null; name: string; variant?: 'preview' | 'cover' | 'compact'; className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const visible = image !== null && image.url !== failed;
  return <div className={`${styles[variant]} ${className}`}>
    {visible ? <img src={image.url} alt={`Imagem da obra ${name}`} loading={variant === 'cover' ? 'lazy' : undefined} decoding="async" onError={() => setFailed(image.url)} />
      : variant === 'cover' ? <><img src="/images/worksite-cover.jpeg" alt="" loading="lazy" decoding="async" /><span className={styles.caption}>Sem imagem da obra</span></>
        : variant === 'compact' ? <span aria-label="Obra sem imagem"><Icon name="crane" size={27} /></span>
          : <span className={styles.placeholder}>Nenhuma imagem selecionada</span>}
  </div>;
}
