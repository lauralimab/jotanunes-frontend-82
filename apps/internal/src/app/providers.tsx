import { useState, type ReactNode } from "react";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import WorkSiteProvider from "./workSite/WorkSiteProvider";
import ConfirmationProvider from '../shared/components/ConfirmationProvider';

type AppProvidersProps = {
  children: ReactNode;
};

export default function AppProviders({ children }: AppProvidersProps) {
  const [router] = useState(() => createBrowserRouter([{ path: "*", element: <WorkSiteProvider>{children}</WorkSiteProvider> }]));
  return <ConfirmationProvider><RouterProvider router={router} /></ConfirmationProvider>;
}
