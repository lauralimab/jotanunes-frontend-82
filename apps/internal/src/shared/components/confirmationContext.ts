import { createContext, useContext } from 'react';

export type ConfirmationOptions = { title?: string; confirmLabel?: string; cancelLabel?: string };
export type Confirm = (message: string, options?: ConfirmationOptions) => Promise<boolean>;
export const ConfirmationContext = createContext<Confirm | null>(null);

export function useConfirmation(): Confirm {
  const confirm = useContext(ConfirmationContext);
  if (!confirm) throw new Error('useConfirmation deve ser utilizado dentro de ConfirmationProvider.');
  return confirm;
}
