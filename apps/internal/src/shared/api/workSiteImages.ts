import { apiUrl } from './client';
import { removeWorkSiteImage, setWorkSiteImage } from './worksite';
import type { WorkSite } from '../types/worksite';

/** Estado da imagem no frontend; a API guarda o arquivo e devolve imageUrl no DTO da obra. */
export type WorkSiteImage = { url: string };
export type WorkSiteImagePreview = WorkSiteImage & { file: File };
export type WorkSiteImageDraft = { kind: 'unchanged' } | { kind: 'selected'; preview: WorkSiteImagePreview } | { kind: 'removed' };
export const MAX_WORK_SITE_IMAGE_BYTES = 5 * 1024 * 1024;
export const WORK_SITE_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';

export interface WorkSiteImageAdapter {
  available: boolean;
  resolve: (workSite?: WorkSite | null) => WorkSiteImage | null;
  /** Aplica o rascunho; devolve a obra atualizada pela API ou null quando nada mudou. */
  persist: (workSiteId: number, draft: WorkSiteImageDraft, signal?: AbortSignal) => Promise<WorkSite | null>;
}

export const workSiteImages: WorkSiteImageAdapter = {
  available: true,
  resolve: workSite => {
    const path = workSite?.imageUrl?.trim();
    const url = path ? apiUrl(path) : null;
    return url ? { url } : null;
  },
  persist: async (workSiteId, draft, signal) => {
    if (draft.kind === 'selected') return setWorkSiteImage(workSiteId, draft.preview.file, signal);
    if (draft.kind === 'removed') return removeWorkSiteImage(workSiteId, signal);
    return null;
  },
};

export async function validateWorkSiteImageFile(file: File): Promise<void> {
  if (!WORK_SITE_IMAGE_ACCEPT.split(',').includes(file.type)) throw new Error('Selecione uma imagem JPEG, PNG ou WebP.');
  if (file.size === 0 || file.size > MAX_WORK_SITE_IMAGE_BYTES) throw new Error('Selecione uma imagem de até 5 MB que não esteja vazia.');
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const png = [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp = bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if (!(file.type === 'image/png' ? png : file.type === 'image/jpeg' ? jpeg : webp)) throw new Error('O conteúdo do arquivo não corresponde ao formato da imagem.');
}

export async function createWorkSiteImagePreview(file: File): Promise<WorkSiteImagePreview> {
  await validateWorkSiteImageFile(file);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { file, url };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('Não foi possível abrir essa imagem. Selecione outro arquivo.');
  }
}
