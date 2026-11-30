import type { Company } from '../../../../shared/types/company';
import Icon from '../../../../shared/components/Icon';
import Skeleton from '../../../../shared/components/Skeleton';
import styles from '../../../obras/components/WorkSiteSuppliers.module.css';

function formatCnpj(value: string) {
  const digits = value.replace(/\D/g, "");
  return digits.length === 14 ? digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : value || "—";
}

function getInitials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).map(part => part[0]).join("").slice(0, 2).toLocaleUpperCase("pt-BR") || "?";
}

export function SupplierCardSkeleton() {
  return <div className={`card ${styles.supplierCard}`} aria-hidden="true">
    <div className={styles.supplierHeader}><Skeleton width={44} height={44} borderRadius={12} /><div className={styles.supplierInfo}><Skeleton width="85%" height={16} /><Skeleton width="60%" height={13} /></div><Skeleton width={18} height={18} /></div>
    <div className={styles.supplierFooter}><Skeleton width={72} height={20} borderRadius={999} /><Skeleton width={120} height={13} /></div>
  </div>;
}


export default function SupplierCard({ company, onSelect, openRequestCount }: { company: Company; onSelect: (id: number) => void; openRequestCount?: number }) {
  const name = company.corporateName || company.tradeName || 'Fornecedor';
  return <article className={`card ${styles.supplierCard}`} aria-label={name}>
            <button type="button" className={styles.cardLink} aria-label={`Abrir detalhes de ${name}`} onClick={() => onSelect(company.id)} />
            <div className={styles.supplierHeader}>
              <span className={styles.avatar} aria-hidden="true">{getInitials(name)}</span>
              <div className={styles.supplierInfo}>
                <h3 title={name}>{name}</h3>
                <p className={styles.cnpj}>{company.formattedCnpj || formatCnpj(company.cnpj)}</p>
              </div>
              <span className={styles.arrow} aria-hidden="true"><Icon name="chevron-right" size={18} /></span>
            </div>
            <footer className={styles.supplierFooter}>
              <span className={`${styles.typeBadge} ${company.supplierType === 2 ? styles.typeBadgeLabor : ""}`}>{company.supplierType === 1 ? "Material" : company.supplierType === 2 ? "M\u00e3o de obra" : company.supplierType === 3 ? "Material e mão de obra" : "Tipo indispon\u00edvel"}</span>
              {openRequestCount !== undefined && <span className={styles.openRequests}>{openRequestCount} {openRequestCount === 1 ? "solicita\u00e7\u00e3o aberta" : "solicita\u00e7\u00f5es abertas"}</span>}
            </footer>
          </article>;
}
