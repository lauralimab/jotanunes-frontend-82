import Breadcrumb, { WorkSiteBreadcrumbLabel, type BreadcrumbItem } from "../shared/components/Breadcrumb";
import { documentReturnPath } from "./workSite/documentReturnPath";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import PortalLayout from "./layouts/PortalLayout";
import type { Screen } from "../shared/types/portal";
import LoginPage from "../pages/auth/Login";
import InicioPage from "../pages/inicio/Inicio";
import EmpresasPage from "../pages/empresas/Empresas";
import EmpresaDetalhePage from "../pages/empresas/EmpresaDetalhe";
import type { SupplierDetailSection } from "../pages/empresas/EmpresaDetalhe/components/SupplierDetailsSections";
import ObrasPage from "../pages/obras/Obras";
import ObraDetalhePage from "../pages/obras/ObraDetalhe";
import TiposDocumentosPage from "../pages/documentos/TiposDocumentos";
import AvaliarDocumentoPage from "../pages/documentos/AvaliarDocumento";
import VencimentosPage from "../pages/documentos/Vencimentos";
import BoletimPage from "../pages/documentos/Boletim";
import AutorizacaoExcepcionalPage from "../pages/autorizacoes/AutorizacaoExcepcional";
import RecebimentoMaterialPage from "../pages/materiais/RecebimentoMaterial";
import NotificacoesPage from "../pages/sistema/Notificacoes";
import HistoricoPage from "../pages/sistema/Historico";
import Header from "../shared/components/Header";
import PageWrapper from "../shared/components/PageWrapper";
import WorkSiteBoundary from "./workSite/WorkSiteBoundary";
import SupplierScopeBoundary from "../shared/components/SupplierScopeBoundary";
import { useWorkSite } from "./workSite/context";
import { parseContextId } from './workSite/navigation';

type ResolvedRoute = { screen: Screen; companyId?: number; workSiteId?: number; adminOriginWorkSiteId?: number; supplierRegistration?: boolean } | { screen: null };

function resolveRoute(pathname: string): ResolvedRoute {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const paths: Record<string, Screen> = {
    "/": "login",
    "/login": "login",
    "/dashboard": "admin-dashboard",
    "/fornecedores": "admin-suppliers",
    "/obras": "worksites",
    "/tipos-documentos": "document-types",
    "/documentos/analise": "document-analysis",
    "/vencimentos": "expirations",
    "/boletim-pagamento": "boletim",
    "/autorizacoes-excepcionais": "autorizacao-excepcional",
    "/recebimento-material": "recebimento-material",
    "/notificacoes": "notifications",
    "/historico": "history",
  };

  if (paths[normalizedPath]) return { screen: paths[normalizedPath] };

  const adminDocument = normalizedPath.match(/^\/obras\/(\d+)\/documentos\/analise$/);
  if (adminDocument && Number.isSafeInteger(Number(adminDocument[1])) && Number(adminDocument[1]) > 0) return { screen: 'document-analysis', adminOriginWorkSiteId: Number(adminDocument[1]) };
  const adminSupplier = normalizedPath.match(/^\/obras\/(\d+)\/fornecedores\/(\d+)$/);
  if (adminSupplier && [adminSupplier[1], adminSupplier[2]].every(id => Number.isSafeInteger(Number(id)) && Number(id) > 0)) return { screen: 'supplier-details', adminOriginWorkSiteId: Number(adminSupplier[1]), companyId: Number(adminSupplier[2]) };
  const registrationMatch = normalizedPath.match(/^\/fornecedores\/(\d+)\/cadastro$/);
  if (registrationMatch && Number.isSafeInteger(Number(registrationMatch[1])) && Number(registrationMatch[1]) > 0) return { screen: 'supplier-details', companyId: Number(registrationMatch[1]), supplierRegistration: true };
  const supplierMatch = normalizedPath.match(/^\/fornecedores\/(\d+)$/);
  if (supplierMatch) {
    const companyId = Number(supplierMatch[1]);
    if (Number.isSafeInteger(companyId) && companyId > 0) return { screen: "supplier-details", companyId };
  }

  const workSiteMatch = normalizedPath.match(/^\/obras\/(\d+)$/);
  if (workSiteMatch) {
    const workSiteId = Number(workSiteMatch[1]);
    if (Number.isSafeInteger(workSiteId) && workSiteId > 0) return { screen: "worksites", workSiteId };
  }

  return { screen: null };
}

const screenPaths: Partial<Record<Screen, string>> = {
  login: "/login",
  "admin-dashboard": "/dashboard",
  "admin-suppliers": "/fornecedores",
  worksites: "/obras",
  "document-types": "/tipos-documentos",
  "document-analysis": "/documentos/analise",
  expirations: "/vencimentos",
  boletim: "/boletim-pagamento",
  "autorizacao-excepcional": "/autorizacoes-excepcionais",
  "recebimento-material": "/recebimento-material",
  notifications: "/notificacoes",
  history: "/historico",
};

// These modules have no endpoints in the current Internal API; do not mount their demo data.
const unavailableIntegrations: Partial<Record<Screen, string>> = {
  boletim: 'A API atual não disponibiliza consulta ou emissão de boletins de pagamento.',
  'autorizacao-excepcional': 'A API atual não disponibiliza o fluxo de autorizações excepcionais.',
  'recebimento-material': 'A API atual não disponibiliza o registro e a consulta de recebimentos de materiais.',
  notifications: 'A API atual não disponibiliza consulta e atualização de notificações.',
  history: 'A API atual não disponibiliza consulta ao histórico de ações.',
};

export default function AppRouter() {
  const { revision, activeWorkSiteId } = useWorkSite();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [navOpen, setNavOpen] = useState(false);
  const route = resolveRoute(pathname);
  const editSupplierOnOpen = new URLSearchParams(search).get("editar") === "true";
  const queryParams = new URLSearchParams(search);
  const workSiteContext = parseContextId(queryParams, 'obraId');
  const hasWorkSiteContext = workSiteContext.kind !== 'absent';
  const workSiteOriginId = workSiteContext.kind === 'valid' ? workSiteContext.id : null;
  const initialDocumentPageValue = Number(queryParams.get("documentPage"));
  const initialDocumentPage = Number.isSafeInteger(initialDocumentPageValue) && initialDocumentPageValue > 0 ? initialDocumentPageValue : 1;
  const initialDocumentOrder = queryParams.get("documentOrder") === "desc" ? "desc" : "asc";
  const initialSortValue = queryParams.get("documentSort");
  const initialDocumentSort = initialSortValue === "supplier" || initialSortValue === "status" ? initialSortValue : "document";
  const returnPageValue = Number(queryParams.get("returnPage"));
  const returnPage = Number.isSafeInteger(returnPageValue) && returnPageValue > 0 ? returnPageValue : 1;
  const returnOrder = queryParams.get("returnOrder") === "desc" ? "desc" : "asc";
  const returnSortValue = queryParams.get("returnSort");
  const returnSort = returnSortValue === "supplier" || returnSortValue === "status" ? returnSortValue : "document";
  const hasDocumentContext = queryParams.has("documentId");
  const documentIdValue = Number(queryParams.get("documentId"));
  const requestedDocumentId = Number.isSafeInteger(documentIdValue) && documentIdValue > 0 ? documentIdValue : undefined;
  const invalidDocumentId = hasDocumentContext && requestedDocumentId === undefined;
  const hasCompanyContext = queryParams.has("companyId");
  const companyIdValue = Number(queryParams.get("companyId"));
  const documentCompanyId = Number.isSafeInteger(companyIdValue) && companyIdValue > 0 ? companyIdValue : null;
  const invalidCompanyContext = hasCompanyContext && documentCompanyId === null;


  const supplierSectionValue = queryParams.get("supplierSection");
  const initialSupplierSection: SupplierDetailSection = supplierSectionValue === "documents" || supplierSectionValue === "users" || supplierSectionValue === "workers" ? supplierSectionValue : "requests";

  function handleNav(screen: Screen) {
    const path = screenPaths[screen];
    if (path) navigate(path);
    else if (screen === "supplier-details") navigate("/fornecedores");
  }

  if (route.screen === "login") {
    return <LoginPage onLogin={() => navigate("/dashboard")} />;
  }

  const activeScreen = route.screen === "supplier-details" ? "admin-suppliers" : route.screen;
  const administrativeWorkSiteId = route.screen === null ? undefined : route.adminOriginWorkSiteId;
  const contextualRoute = route.screen !== null && route.screen !== 'worksites' && route.screen !== 'document-types';
  const invalidWorkSiteContext = contextualRoute && (workSiteContext.kind === 'invalid' ||
    (administrativeWorkSiteId !== undefined && workSiteContext.kind === 'valid' && workSiteContext.id !== administrativeWorkSiteId));
  const effectiveWorkSiteId = invalidWorkSiteContext ? undefined : administrativeWorkSiteId ?? activeWorkSiteId ?? undefined;
  const globalSupplierRegistration = route.screen === 'supplier-details' && route.supplierRegistration === true;
  const operational = !globalSupplierRegistration && route.screen !== 'admin-suppliers' && !administrativeWorkSiteId && route.screen !== null && route.screen !== "worksites" && route.screen !== "document-types";
  const operationalHeadings: Partial<Record<Screen, { title: string; subtitle?: string }>> = {
    'admin-dashboard': { title: 'Dashboard Administrativo', subtitle: 'Pendências e prioridades da operação' },
    'admin-suppliers': { title: 'Fornecedores', subtitle: 'Gestão dos fornecedores' },
    'supplier-details': { title: 'Detalhes do Fornecedor' },
    'document-analysis': { title: hasWorkSiteContext || hasCompanyContext ? 'Análise de Documentos' : 'Análise de Documento', subtitle: hasWorkSiteContext || hasCompanyContext ? 'Documentos relacionados a esta obra' : 'Consultar e analisar documentos enviados' },
    expirations: { title: 'Vencimentos', subtitle: 'Controle de validade dos documentos' },
    boletim: { title: 'Boletim de Pagamento', subtitle: 'Envio de documentação | Regra Petrolina (quinzenal)' },
    'autorizacao-excepcional': { title: 'Autorizações Excepcionais', subtitle: 'Autorização temporária para fornecedores com documentação irregular' },
    'recebimento-material': { title: 'Recebimento de Material', subtitle: 'Registro de materiais recebidos de fornecedores' },
    notifications: { title: 'Notificações' }, history: { title: 'Histórico de Ações', subtitle: 'Rastreabilidade completa de todas as atividades do sistema' },
  };
  const supplierCatalogId = administrativeWorkSiteId ?? workSiteOriginId ?? undefined;
  const supplierParents: BreadcrumbItem[] = supplierCatalogId
    ? [{ label: 'Obras', to: '/obras' }, { label: <WorkSiteBreadcrumbLabel id={supplierCatalogId} />, to: '/obras/' + supplierCatalogId }]
    : [{ label: 'Fornecedores', to: '/fornecedores' }];
  const documentReturnTo = documentReturnPath({ workSiteId: administrativeWorkSiteId, companyId: documentCompanyId ?? undefined,
    invalidCompany: invalidCompanyContext, search: queryParams.get('returnSearch') ?? '', page: returnPage,
    sort: returnSort, order: returnOrder, section: queryParams.get('returnSection'), origin: queryParams.get('returnTo') });
  const documentParents: BreadcrumbItem[] = administrativeWorkSiteId
    ? [{ label: 'Obras', to: '/obras' }, { label: <WorkSiteBreadcrumbLabel id={administrativeWorkSiteId} />, to: documentCompanyId ? '/obras/' + administrativeWorkSiteId : documentReturnTo }]
    : documentCompanyId && !invalidCompanyContext ? [{ label: 'Fornecedores', to: '/fornecedores' }] : [];
  if (documentCompanyId && !invalidCompanyContext) documentParents.push({ label: 'Fornecedor #' + documentCompanyId, to: documentReturnTo });
  if (!documentParents.length) documentParents.push({ label: documentReturnTo === '/vencimentos' ? 'Vencimentos' : documentReturnTo === '/dashboard' ? 'Dashboard' : 'Análise de Documentos', to: documentReturnTo });
  const heading = route.screen ? operationalHeadings[route.screen] : undefined;

  return (
    <PortalLayout
      screen={activeScreen}
      onNav={handleNav}
      onLogout={() => navigate("/login", { replace: true })}
      navOpen={navOpen}
      onOpenNav={() => setNavOpen(true)}
      onCloseNav={() => setNavOpen(false)}
    >
      {invalidWorkSiteContext ? <>
        <Header title="Contexto de obra inválido" />
        <PageWrapper><Breadcrumb items={[{ label: administrativeWorkSiteId ? <WorkSiteBreadcrumbLabel id={administrativeWorkSiteId} /> : route.screen === 'supplier-details' ? 'Fornecedores' : 'Dashboard', to: administrativeWorkSiteId ? '/obras/' + administrativeWorkSiteId : route.screen === 'supplier-details' ? '/fornecedores' : '/dashboard' }, { label: 'Contexto inválido' }]} /><section className="card" role="alert"><h2>Verifique a obra informada na URL</h2>
          <p>O parâmetro de obra é inválido ou não corresponde à rota administrativa. Nenhum recurso foi carregado nesse contexto.</p>

        </section></PageWrapper>
      </> : <WorkSiteBoundary key={administrativeWorkSiteId ? `catalog:${pathname}` : operational ? `operational:${revision}:${route.screen === 'supplier-details' ? route.companyId : ''}` : 'global'} operational={operational}
        integrationReady={['admin-dashboard', 'admin-suppliers', 'supplier-details', 'document-analysis', 'expirations'].includes(route.screen ?? '')} integrationMessage={route.screen ? unavailableIntegrations[route.screen] : undefined} title={heading?.title ?? 'Portal Interno'} subtitle={heading?.subtitle} requiredWorkSiteId={operational ? workSiteOriginId ?? undefined : undefined}>
      {route.screen === null ? (
        <>
          <Header title="Página não encontrada" />
          <PageWrapper>
            <div className="card">
              <p style={{ marginTop: 0 }}>A página solicitada não existe.</p>
              <button className="btn btn-primary" onClick={() => navigate("/dashboard")}>Ir para o Dashboard</button>
            </div>
          </PageWrapper>
        </>
      ) : route.screen === "worksites" ? route.workSiteId
        ? <ObraDetalhePage key={route.workSiteId} workSiteId={route.workSiteId} onBack={() => navigate("/obras")} onOpenSupplier={companyId => navigate(`/obras/${route.workSiteId}/fornecedores/${companyId}`)} initialDocumentSearch={queryParams.get("documentSearch") ?? ""} initialDocumentPage={initialDocumentPage} initialDocumentOrder={initialDocumentOrder} initialDocumentSort={initialDocumentSort} onAnalyzeDocument={(documentId, documentSearch, documentPage, documentSort, documentOrder) => {
          const params = new URLSearchParams({ obraId: String(route.workSiteId), documentId: String(documentId), returnSearch: documentSearch, returnPage: String(documentPage), returnSort: documentSort, returnOrder: documentOrder });
          navigate(`/obras/${route.workSiteId}/documentos/analise?${params.toString()}`);
        }} />
        : <ObrasPage onSelectWorkSite={id => navigate(`/obras/${id}`)} />
        : route.screen === "document-types" ? <TiposDocumentosPage />
        : route.screen === "admin-dashboard" ? <InicioPage onNav={handleNav} onSelectCompany={companyId => navigate(`/fornecedores/${companyId}`)} onAnalyzeDocument={documentId => navigate(`/documentos/analise?documentId=${documentId}&returnTo=dashboard`)} />
        : route.screen === "admin-suppliers" ? <EmpresasPage />
          : globalSupplierRegistration ? <EmpresaDetalhePage key={'global:' + route.companyId} registrationOnly companyId={route.companyId!} breadcrumbParents={[{ label: 'Todos os fornecedores', to: '/fornecedores?aba=todos' }]} editOnOpen={false} onEditClose={() => {}} onAnalyzeDocument={() => {}} onNav={() => navigate('/fornecedores?aba=todos')} />
          : route.screen === "supplier-details" ? <SupplierScopeBoundary workSiteId={effectiveWorkSiteId!} companyId={route.companyId!}><EmpresaDetalhePage breadcrumbParents={supplierParents} workSiteId={effectiveWorkSiteId!} onNav={screen => { if (screen === "admin-suppliers" && (administrativeWorkSiteId || workSiteOriginId)) navigate(`/obras/${administrativeWorkSiteId ?? workSiteOriginId}`); else handleNav(screen); }} companyId={route.companyId!} editOnOpen={editSupplierOnOpen} initialDocumentSearch={queryParams.get("documentSearch") ?? ""} initialDocumentPage={initialDocumentPage} initialDocumentOrder={initialDocumentOrder} initialDocumentSort={initialDocumentSort} initialSection={initialSupplierSection} onAnalyzeDocument={(documentId, documentSearch, documentPage, documentSort, documentOrder) => {
            const params = new URLSearchParams({ companyId: String(route.companyId), documentId: String(documentId), returnSearch: documentSearch, returnPage: String(documentPage), returnSort: documentSort, returnOrder: documentOrder, returnSection: "documents" });
            if (administrativeWorkSiteId) params.set("returnWorkSiteId", String(administrativeWorkSiteId));
            navigate(`${administrativeWorkSiteId ? `/obras/${administrativeWorkSiteId}` : ""}/documentos/analise?${params.toString()}`);
          }} onEditClose={() => navigate(`${administrativeWorkSiteId ? `/obras/${administrativeWorkSiteId}` : ""}/fornecedores/${route.companyId}`, { replace: true })} /></SupplierScopeBoundary>
            : route.screen === "document-analysis" ? <AvaliarDocumentoPage onNav={handleNav} workSiteId={effectiveWorkSiteId} companyId={hasCompanyContext && documentCompanyId ? documentCompanyId : undefined} invalidWorkSiteId={hasWorkSiteContext && workSiteOriginId === null} invalidCompanyId={invalidCompanyContext || (hasDocumentContext && !hasWorkSiteContext && !hasCompanyContext && requestedDocumentId === undefined)} invalidDocumentId={invalidDocumentId} requestedDocumentId={requestedDocumentId} breadcrumbParents={documentParents} />
              : route.screen === "expirations" ? <VencimentosPage onAnalyze={id => navigate(`/documentos/analise?documentId=${id}&returnTo=vencimentos`)} />
                : route.screen === "boletim" ? <BoletimPage />
                  : route.screen === "autorizacao-excepcional" ? <AutorizacaoExcepcionalPage />
                    : route.screen === "recebimento-material" ? <RecebimentoMaterialPage />
                      : route.screen === "notifications" ? <NotificacoesPage />
                        : route.screen === "history" ? <HistoricoPage />
                          : null}
      </WorkSiteBoundary>}
    </PortalLayout>
  );
}
