import ApiError from './ApiError';
import type { WorkSite } from '../types/worksite';

/** Frontend image state, deliberately separate from the current WorkSite DTO/payload. */
export type WorkSiteImage = { url: string };
export type WorkSiteImagePreview = WorkSiteImage & { file: File };
export type WorkSiteImageDraft = { kind: 'unchanged' } | { kind: 'selected'; preview: WorkSiteImagePreview } | { kind: 'removed' };
export const MAX_WORK_SITE_IMAGE_BYTES = 5 * 1024 * 1024;
export const WORK_SITE_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';

export interface WorkSiteImageAdapter {
  available: boolean;
  resolve: (workSite?: WorkSite) => WorkSiteImage | null;
  persist: (workSiteId: number, draft: WorkSiteImageDraft, signal?: AbortSignal) => Promise<WorkSiteImage | null>;
}

/** Replace only this adapter when an actual image contract is published. No fictional route. */
export const workSiteImages: WorkSiteImageAdapter = {
  available: false,
  resolve: () => null,
  persist: async () => { throw new ApiError('configuration', 'O envio de imagens de obras ainda não está disponível.'); },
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
