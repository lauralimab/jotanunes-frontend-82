import WorkSiteBoundary from '../../../app/workSite/WorkSiteBoundary';
import { parseContextId } from '../../../app/workSite/navigation';
import GlobalSuppliers from './components/GlobalSuppliers';
import tabStyles from '../EmpresaDetalhe/components/SupplierDetailsSections.module.css';
import { useId, useRef, useState } from "react";
import NovoFornecedorModal from "./components/NovoFornecedorModal";
import Header from "../../../shared/components/Header";
import PageWrapper from "../../../shared/components/PageWrapper";
import Toast from "../../../shared/components/Toast";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useWorkSite } from "../../../app/workSite/context";
import { workSiteSuppliers, type WorkSiteSupplierAdapter } from "../../../shared/api/workSiteSuppliers";
import EmpresasTable from "./components/EmpresasTable";
import WorkSiteSuppliers from "../../obras/components/WorkSiteSuppliers";
import CreateSupplyRequestModal from "../EmpresaDetalhe/components/CreateSupplyRequestModal";


export default function EmpresasPage({ adapter = workSiteSuppliers }: { adapter?: WorkSiteSupplierAdapter }) {
  const { activeWorkSiteId, activeWorkSite } = useWorkSite();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const global = params.get('aba') === 'todos';
  const requestedWorkSite = parseContextId(params, 'obraId');
  const tabsId = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  function selectTab(all: boolean) {
    setParams(current => { const next = new URLSearchParams(current); if (all) next.set('aba', 'todos'); else next.delete('aba'); return next; });
  }
  const [refreshKey, setRefreshKey] = useState(0);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showRequestSuccess, setShowRequestSuccess] = useState(false);

  const [showSuccessNotification, setShowSuccessNotification] = useState(false);

  function handleCreated() {
    setShowCreateModal(false);
    setRefreshKey(value => value + 1);

    setShowSuccessNotification(true);
  }

  return (
    <>
      <Header title="Fornecedores" subtitle="Gestão dos fornecedores" />
      <PageWrapper>
        <div className={tabStyles.tabList} role="tablist" aria-label="Listagem de fornecedores">
          {['Fornecedores da obra', 'Todos os fornecedores'].map((label, index) => <button key={label} type="button" role="tab" ref={node => { tabRefs.current[index] = node; }} id={tabsId + '-tab-' + index} aria-controls={tabsId + '-panel-' + index} aria-selected={global === (index === 1)} tabIndex={global === (index === 1) ? 0 : -1} className={tabStyles.tab}
            onClick={() => selectTab(index === 1)} onKeyDown={event => { if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return; event.preventDefault(); const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index; selectTab(next === 1); tabRefs.current[next]?.focus(); }}>{label}</button>)}
        </div>
        <div role="tabpanel" id={tabsId + '-panel-' + (global ? 1 : 0)} aria-labelledby={tabsId + '-tab-' + (global ? 1 : 0)}>
        {global ? <GlobalSuppliers refreshKey={refreshKey} onSelect={id => navigate('/fornecedores/' + id + '/cadastro')} onCreate={() => setShowCreateModal(true)} /> : <WorkSiteBoundary operational integrationReady embedded title="Fornecedores" requiredWorkSiteId={requestedWorkSite.kind === 'valid' ? requestedWorkSite.id : undefined}>
        {adapter.available && activeWorkSiteId ? <EmpresasTable key={activeWorkSiteId} workSiteId={activeWorkSiteId} adapter={adapter} refreshKey={refreshKey}
          onSelectCompany={id => navigate(`/fornecedores/${id}`)} onEditCompany={id => navigate(`/fornecedores/${id}?editar=true`)} />
          : activeWorkSiteId ? <>
            <WorkSiteSuppliers key={activeWorkSiteId} workSiteId={activeWorkSiteId} refreshKey={refreshKey}
              onSelect={id => navigate(`/fornecedores/${id}`)} onCreateRequest={() => setShowRequestModal(true)}
              description="Os fornecedores são vinculados a esta obra por meio de solicitações. O cadastro de um novo fornecedor é válido para todo o sistema." />
          </> : null}
        </WorkSiteBoundary>}
        </div>
      </PageWrapper>
      {showSuccessNotification && <Toast message="Fornecedor cadastrado com sucesso!" onClose={() => setShowSuccessNotification(false)} />}
      {showCreateModal && <NovoFornecedorModal onClose={() => setShowCreateModal(false)} onSaved={handleCreated} />}
      {showRequestSuccess && <Toast message="Solicitação criada com sucesso!" onClose={() => setShowRequestSuccess(false)} />}
      {showRequestModal && activeWorkSite && <CreateSupplyRequestModal mode="worksite" workSite={activeWorkSite}
        onClose={() => setShowRequestModal(false)} onCreated={() => { setShowRequestModal(false); setShowRequestSuccess(true); setRefreshKey(value => value + 1); }} />}
    </>
  );
}
