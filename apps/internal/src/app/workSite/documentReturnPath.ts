type ReturnContext = {
  workSiteId?: number; companyId?: number; invalidCompany?: boolean;
  search: string; page: number; sort: string; order: string; section?: string | null; origin?: string | null;
};

/** Explicit destinations also work after reload/direct access, without browser history. */
export function documentReturnPath(context: ReturnContext): string {
  const params = new URLSearchParams();
  if (context.search) params.set('documentSearch', context.search);
  params.set('documentPage', String(context.page));
  params.set('documentOrder', context.order);
  params.set('documentSort', context.sort);
  if (context.companyId && !context.invalidCompany) {
    params.set('supplierSection', ['requests', 'workers', 'users'].includes(context.section ?? '') ? context.section! : 'documents');
    return `${context.workSiteId ? `/obras/${context.workSiteId}` : ''}/fornecedores/${context.companyId}?${params}`;
  }
  if (context.invalidCompany) return '/fornecedores';
  if (context.workSiteId) return `/obras/${context.workSiteId}?${params}`;
  return context.origin === 'vencimentos' ? '/vencimentos' : context.origin === 'dashboard' ? '/dashboard' : '/documentos/analise';
}
