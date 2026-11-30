import {
  useState,
} from "react";

import {
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";

import PortalLayout from "./layouts/PortalLayout";

import LoginPage from "../pages/auth/Login";
import EsqueciSenhaPage from "../pages/auth/EsqueciSenha";
import RedefinirSenhaPage from "../pages/auth/RedefinirSenha";
import TrocarSenhaPage from "../pages/auth/TrocarSenha";

import InicioPage from "../pages/inicio/Inicio";

import DocumentosPage from "../pages/documentos/Documentos";
import EnviarDocumentoPage from "../pages/documentos/EnviarDocumento";
import PendenciasPage from "../pages/documentos/Pendencias";

import TrabalhadoresPage from "../pages/trabalhadores/Trabalhadores";

import DadosEmpresaPage from "../pages/conta/DadosEmpresa";
import MinhaContaPage from "../pages/conta/MinhaConta";

import NaoEncontradoPage from "../pages/erros/NaoEncontrado";

import {
  ROUTES,
} from "../shared/constants/routes";

import type {
  AuthToken,
} from "../shared/types/auth";

const PAGE_ROUTES = {
  documents:
    ROUTES.documents,

  "send-document":
    ROUTES.sendDocument,

  pendencies:
    ROUTES.pendencies,
} as const;

type PageDestination =
  keyof typeof PAGE_ROUTES;

type AppRouterProps = {
  auth:
  | AuthToken
  | null;

  onLogin: (
    authToken: AuthToken,
  ) => void;

  onLogout: () =>
    | void
    | Promise<void>;
};

type PortalRouteLayoutProps = {
  auth:
  | AuthToken
  | null;

  onLogout: () =>
    | void
    | Promise<void>;
};

function PortalRouteLayout({
  auth,
  onLogout,
}: PortalRouteLayoutProps) {
  const [
    navOpen,
    setNavOpen,
  ] =
    useState(false);

  if (!auth) {
    return (
      <Navigate
        to={ROUTES.login}
        replace
      />
    );
  }

  if (
    auth.user
      .mustChangePassword
  ) {
    return (
      <Navigate
        to={
          ROUTES.changePassword
        }
        replace
      />
    );
  }

  return (
    <PortalLayout
      onLogout={() =>
        void onLogout()
      }
      navOpen={navOpen}
      onOpenNav={() =>
        setNavOpen(true)
      }
      onCloseNav={() =>
        setNavOpen(false)
      }
    >
      <Outlet />
    </PortalLayout>
  );
}

function ContextualDocumentUploadRoute() {
  const navigate =
    useNavigate();

  const location =
    useLocation();

  const params =
    new URLSearchParams(
      location.search,
    );

  const source =
    params.get(
      "source",
    );

  const documentTypeId =
    params.get(
      "documentTypeId",
    );

  if (
    source !==
    "pendencies" ||
    !documentTypeId
  ) {
    return (
      <Navigate
        to={
          ROUTES.pendencies
        }
        replace
      />
    );
  }

  return (
    <EnviarDocumentoPage
      onCancel={() =>
        navigate(
          ROUTES.pendencies,
        )
      }
    />
  );
}

export default function AppRouter({
  auth,
  onLogin,
  onLogout,
}: AppRouterProps) {
  const navigate =
    useNavigate();

  function navigateByDestination(
    destination:
      PageDestination,
    searchParams?:
      URLSearchParams,
  ) {
    const path =
      PAGE_ROUTES[
      destination
      ];

    navigate(
      searchParams
        ? `${path}?${searchParams.toString()}`
        : path,
    );
  }

  return (
    <Routes>
      {/* LOGIN */}
      <Route
        path={ROUTES.login}
        element={
          auth ? (
            <Navigate
              to={
                auth.user
                  .mustChangePassword
                  ? ROUTES.changePassword
                  : ROUTES.home
              }
              replace
            />
          ) : (
            <LoginPage
              onLogin={
                onLogin
              }
              onForgotPassword={() =>
                navigate(
                  ROUTES.forgotPassword,
                )
              }
            />
          )
        }
      />

      {/* TROCA OBRIGATÓRIA DE SENHA */}
      <Route
        path={
          ROUTES.changePassword
        }
        element={
          !auth ? (
            <Navigate
              to={
                ROUTES.login
              }
              replace
            />
          ) : auth.user
            .mustChangePassword ? (
            <TrocarSenhaPage />
          ) : (
            <Navigate
              to={
                ROUTES.home
              }
              replace
            />
          )
        }
      />

      {/* ESQUECI MINHA SENHA */}
      <Route
        path={
          ROUTES.forgotPassword
        }
        element={
          auth ? (
            <Navigate
              to={
                auth.user
                  .mustChangePassword
                  ? ROUTES.changePassword
                  : ROUTES.home
              }
              replace
            />
          ) : (
            <EsqueciSenhaPage
              onBack={() =>
                navigate(
                  ROUTES.login,
                )
              }
            />
          )
        }
      />

      {/* REDEFINIR SENHA: abre mesmo com sessão ativa, pois o link vem do e-mail */}
      <Route
        path={
          ROUTES.resetPassword
        }
        element={
          <RedefinirSenhaPage
            onPasswordReset={
              onLogout
            }
            onGoToLogin={() =>
              navigate(
                ROUTES.login,
                {
                  replace: true,
                },
              )
            }
            onRequestNewLink={() => {
              void onLogout();

              navigate(
                ROUTES.forgotPassword,
                {
                  replace: true,
                },
              );
            }}
          />
        }
      />

      {/* ÁREA AUTENTICADA */}
      <Route
        element={
          <PortalRouteLayout
            auth={auth}
            onLogout={
              onLogout
            }
          />
        }
      >
        {/* DASHBOARD */}
        <Route
          path={
            ROUTES.home
          }
          element={
            <InicioPage
              onNav={
                navigateByDestination
              }
            />
          }
        />

        {/* DADOS DA EMPRESA */}
        <Route
          path={
            ROUTES.companyData
          }
          element={
            <DadosEmpresaPage />
          }
        />

        {/* DOCUMENTOS */}
        <Route
          path={
            ROUTES.documents
          }
          element={
            <DocumentosPage />
          }
        />

        {/* ENVIO CONTEXTUAL DE DOCUMENTO */}
        <Route
          path={
            ROUTES.sendDocument
          }
          element={
            <ContextualDocumentUploadRoute />
          }
        />

        {/* PENDÊNCIAS */}
        <Route
          path={
            ROUTES.pendencies
          }
          element={
            <PendenciasPage
              onNav={
                navigateByDestination
              }
            />
          }
        />

        {/* TRABALHADORES */}
        <Route
          path={
            ROUTES.workers
          }
          element={
            <TrabalhadoresPage
              onNav={
                navigateByDestination
              }
            />
          }
        />

        {/* MINHA CONTA */}
        <Route
          path={
            ROUTES.account
          }
          element={
            <MinhaContaPage />
          }
        />
      </Route>

      {/* 404 */}
      <Route
        path="*"
        element={
          <NaoEncontradoPage />
        }
      />
    </Routes>
  );
}