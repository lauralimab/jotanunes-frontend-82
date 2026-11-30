import ApiError from '../../shared/api/ApiError';
import type { WorkSite } from '../../shared/types/worksite';
import { validWorkSite } from './selection';

export const WORK_SITE_SEARCH_DELAY = 375;
export type WorkSiteSearchResult = { term: string; loading: boolean; items: WorkSite[]; error: string | null };

export function createWorkSiteSearch(
  fetchSites: (name: string, signal: AbortSignal) => Promise<WorkSite[]>,
  publish: (result: WorkSiteSearchResult) => void,
  delay = WORK_SITE_SEARCH_DELAY,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let controller: AbortController | null = null;
  let version = 0;
  function cancel() { version += 1; clearTimeout(timer); controller?.abort(); }
  function search(term: string) {
    cancel();
    const requestVersion = version;
    const name = term.trim();
    publish({ term, loading: true, items: [], error: null });
    timer = setTimeout(async () => {
      controller = new AbortController();
      const signal = controller.signal;
      try {
        const items = await fetchSites(name, signal);
        if (signal.aborted || version !== requestVersion) return;
        if (!Array.isArray(items) || items.some(item => !validWorkSite(item)) || new Set(items.map(item => item.id)).size !== items.length) {
          throw new ApiError('invalid-response', 'A API retornou uma lista de obras inválida.');
        }
        publish({ term, items, loading: false, error: null });
      } catch (error) {
        if (!signal.aborted && version === requestVersion) publish({ term, items: [], loading: false,
          error: error instanceof Error ? error.message : 'Não foi possível pesquisar as obras.',
        });
      }
    }, delay);
  }
  return { search, cancel };
}

export function nextWorkSiteOption(index: number, key: string, length: number): number {
  if (length === 0) return -1;
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  if (key === 'ArrowDown') return (index + 1) % length;
  if (key === 'ArrowUp') return index < 0 ? length - 1 : (index - 1 + length) % length;
  return index;
}

export function workSitePopoverPosition(rect: { left: number; top: number; bottom: number }, viewportWidth: number, viewportHeight: number) {
  const width = Math.max(0, Math.min(384, viewportWidth - 16));
  const below = Math.max(0, viewportHeight - rect.bottom - 16);
  const above = Math.max(0, rect.top - 16);
  const upwards = below < 160 && above > below;
  return {
    width, left: Math.max(8, Math.min(rect.left, viewportWidth - width - 8)),
    top: upwards ? undefined : rect.bottom + 8,
    bottom: upwards ? viewportHeight - rect.top + 8 : undefined,
    maxHeight: Math.min(360, upwards ? above : below),
  };
}
