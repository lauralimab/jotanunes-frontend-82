import { useId } from 'react';
import Icon from './Icon';
import styles from './NoWorkSiteSelected.module.css';

export default function NoWorkSiteSelected() {
  const titleId = useId();
  return <div className={styles.container} role="status">
    <section className={`card ${styles.card}`} aria-labelledby={titleId} data-empty-worksite>
      <span className={styles.icon} aria-hidden="true"><Icon name="crane" size={46} /></span>
      <h2 id={titleId}>Nenhuma obra selecionada</h2>
      <p>Selecione uma obra no cabeçalho para visualizar as informações desta seção.</p>
    </section>
  </div>;
}
