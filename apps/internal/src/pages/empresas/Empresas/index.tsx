import { useState } from "react";
import NovoFornecedorModal from "./components/NovoFornecedorModal";
import Header from "../../../shared/components/Header";
import PageWrapper from "../../../shared/components/PageWrapper";
import Toast from "../../../shared/components/Toast";
import { useNavigate } from "react-router-dom";
import { useWorkSite } from "../../../app/workSite/context";
import { workSiteSuppliers, type WorkSiteSupplierAdapter } from "../../../shared/api/workSiteSuppliers";
import EmpresasTable from "./components/EmpresasTable";
import WorkSiteSuppliers from "../../obras/components/WorkSiteSuppliers";
import CreateSupplyRequestModal from "../EmpresaDetalhe/components/CreateSupplyRequestModal";


export default function EmpresasPage({ adapter = workSiteSuppliers }: { adapter?: WorkSiteSupplierAdapter }) {
  const { activeWorkSiteId, activeWorkSite } = useWorkSite();
  const navigate = useNavigate();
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
        {adapter.available && activeWorkSiteId ? <EmpresasTable key={activeWorkSiteId} workSiteId={activeWorkSiteId} adapter={adapter} refreshKey={refreshKey}
          onSelectCompany={id => navigate(`/fornecedores/${id}`)} onEditCompany={id => navigate(`/fornecedores/${id}?editar=true`)} />
          : activeWorkSiteId ? <>
            <WorkSiteSuppliers key={activeWorkSiteId} workSiteId={activeWorkSiteId} refreshKey={refreshKey}
              onSelect={id => navigate(`/fornecedores/${id}`)} onCreateRequest={() => setShowRequestModal(true)}
              onCreateSupplier={() => setShowCreateModal(true)}
              description="Os fornecedores são vinculados a esta obra por meio de solicitações. O cadastro de um novo fornecedor é válido para todo o sistema." />
          </> : <section className="card" role="status">Selecione uma obra no cabeçalho para consultar seus fornecedores.</section>}
      </PageWrapper>
      {showSuccessNotification && <Toast message="Fornecedor cadastrado com sucesso!" onClose={() => setShowSuccessNotification(false)} />}
      {showCreateModal && <NovoFornecedorModal onClose={() => setShowCreateModal(false)} onSaved={handleCreated} />}
      {showRequestSuccess && <Toast message="Solicitação criada com sucesso!" onClose={() => setShowRequestSuccess(false)} />}
      {showRequestModal && activeWorkSite && <CreateSupplyRequestModal mode="worksite" workSite={activeWorkSite}
        onClose={() => setShowRequestModal(false)} onCreated={() => { setShowRequestModal(false); setShowRequestSuccess(true); setRefreshKey(value => value + 1); }} />}
    </>
  );
}
