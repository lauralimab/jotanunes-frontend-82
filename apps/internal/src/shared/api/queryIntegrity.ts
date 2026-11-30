import ApiError from "./ApiError";

const PAGE_SIZE = 5;

export type PagedItems<T> = {
  items: T[] | null;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  totalCount: number;
};

export function invalidPage(resource: string): never {
  if (resource === 'solicitações da obra') {
    throw new ApiError('invalid-response', 'Não foi possível carregar as solicitações desta obra. Tente novamente em instantes.');
  }
  throw new ApiError("invalid-response", `A resposta paginada de ${resource} est\u00e1 incompleta ou inv\u00e1lida.`);
}

/** Validates a server page without changing its reported totals. */
export function validatePage<T extends { id: number }>(page: PagedItems<T>, pageNumber: number, resource: string): void {
  if (!page || !Number.isSafeInteger(page.totalCount) || page.totalCount < 0 ||
    !Number.isSafeInteger(page.totalPages) || page.totalPages < 0 ||
    !Number.isSafeInteger(page.pageSize) || page.pageSize < 0 ||
    !Number.isSafeInteger(page.currentPage) ||
    (page.currentPage !== pageNumber && !(pageNumber === 1 && page.totalCount === 0 && page.currentPage === 0))) invalidPage(resource);
  if (page.totalCount === 0) {
    if (page.totalPages > 1 || (page.items != null && (!Array.isArray(page.items) || page.items.length > 0))) invalidPage(resource);
    return;
  }
  if (page.pageSize === 0 || page.totalPages !== Math.ceil(page.totalCount / page.pageSize) || !Array.isArray(page.items)) invalidPage(resource);
  const expectedItems = Math.max(0, Math.min(page.pageSize, page.totalCount - (pageNumber - 1) * page.pageSize));
  if (page.items!.length !== expectedItems) invalidPage(resource);
  const ids = new Set<number>();
  for (const item of page.items!) {
    if (!item || !Number.isSafeInteger(item.id) || item.id <= 0 || ids.has(item.id)) invalidPage(resource);
    ids.add(item.id);
  }
}

export async function loadAllPages<T extends { id: number }>(
  fetchPage: (pageNumber: number, pageSize: number) => Promise<PagedItems<T>>,
  resource: string,
  signal?: AbortSignal,
  pageSize = PAGE_SIZE,
): Promise<T[]> {
  assertPositiveId(pageSize, 'tamanho da página');
  signal?.throwIfAborted();
  const first = await fetchPage(1, pageSize);
  signal?.throwIfAborted();
  validatePage(first, 1, resource);
  if (first.totalCount === 0) return [];
  const items: T[] = [];
  const ids = new Set<number>();
  for (let pageNumber = 1; pageNumber <= first.totalPages; pageNumber += 1) {
    signal?.throwIfAborted();
    const page = pageNumber === 1 ? first : await fetchPage(pageNumber, pageSize);
    signal?.throwIfAborted();
    validatePage(page, pageNumber, resource);
    if (page.totalPages !== first.totalPages || page.totalCount !== first.totalCount || page.pageSize !== first.pageSize) invalidPage(resource);
    for (const item of page.items ?? []) {
      if (ids.has(item.id)) invalidPage(resource);
      ids.add(item.id);
      items.push(item);
    }
  }
  if (items.length !== first.totalCount) invalidPage(resource);
  return items;
}

export function assertPositiveId(id: number, resource: string): void {
  if (!Number.isSafeInteger(id) || id <= 0) throw new ApiError('invalid-response', 'Identificador ou valor inválido: ' + resource + '.');
}

/** A bounded batch per invocation; no shared cache or state between worksites. */
export async function mapRelationships<T, R>(items: T[], resolve: (item: T) => Promise<R>, signal?: AbortSignal): Promise<R[]> {
  const results: R[] = [];
  for (let index = 0; index < items.length; index += 5) {
    signal?.throwIfAborted();
    const batch = await Promise.all(items.slice(index, index + 5).map(item => {
      signal?.throwIfAborted();
      return resolve(item);
    }));
    signal?.throwIfAborted();
    results.push(...batch);
  }
  signal?.throwIfAborted();
  return results;
}

/** Optional per-consumer runner: callers must not publish null (superseded/cancelled) results. */
export function createLatestWorkSiteQuery<T>(query: (workSiteId: number, signal: AbortSignal) => Promise<T>) {
  let version = 0;
  let controller: AbortController | null = null;
  function cancel() { version += 1; controller?.abort(); }
  async function run(workSiteId: number): Promise<{ workSiteId: number; data: T } | null> {
    assertPositiveId(workSiteId, 'obra');
    cancel();
    const requestVersion = version;
    controller = new AbortController();
    const signal = controller.signal;
    try {
      const data = await query(workSiteId, signal);
      return version === requestVersion && !signal.aborted ? { workSiteId, data } : null;
    } catch (error) {
      if (version !== requestVersion || signal.aborted) return null;
      throw error;
    }
  }
  return { run, cancel };
}
