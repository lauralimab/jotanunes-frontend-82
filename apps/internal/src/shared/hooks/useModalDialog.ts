import { useLayoutEffect, useRef } from 'react';

/** Native modal dialogs isolate keyboard/pointer input and restore the opener on close. */
export default function useModalDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = 'hidden';
    const isTopModal = () => dialog.matches(':modal') && [...document.querySelectorAll('dialog:modal')].at(-1) === dialog;
    const keepTabInDialog = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !isTopModal()) return;
      const focusable = [...dialog.querySelectorAll<HTMLElement>('button, input, textarea, select, a[href], [tabindex]')]
        .filter(node => node.tabIndex >= 0 && !node.matches(':disabled') && !node.closest('[inert]') && node.getClientRects().length > 0);
      const first = focusable[0], last = focusable.at(-1);
      if (!first || !last) { event.preventDefault(); dialog.focus(); return; }
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog || !dialog.contains(active))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (active === last || active === dialog || !dialog.contains(active))) {
        event.preventDefault(); first.focus();
      }
    };
    const keepFocusInDialog = () => {
      if (isTopModal() && document.hasFocus() && !dialog.contains(document.activeElement)) {
        const target = dialog.querySelector<HTMLElement>('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), [tabindex="0"]');
        (target ?? dialog).focus({ preventScroll: true });
      }
    };
    let focusFrame: number | undefined;
    // Embedded PDF viewers can take frame focus without dispatching document focusin.
    const afterFrameBlur = () => {
      if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
      focusFrame = requestAnimationFrame(keepFocusInDialog);
    };
    dialog.addEventListener('keydown', keepTabInDialog);
    document.addEventListener('focusin', keepFocusInDialog);
    // Disabling the focused control can leave focus on BODY without a focusin event.
    document.addEventListener('focusout', afterFrameBlur);
    window.addEventListener('blur', afterFrameBlur);
    return () => {
      dialog.removeEventListener('keydown', keepTabInDialog);
      document.removeEventListener('focusin', keepFocusInDialog);
      document.removeEventListener('focusout', afterFrameBlur);
      window.removeEventListener('blur', afterFrameBlur);
      if (focusFrame !== undefined) cancelAnimationFrame(focusFrame);
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return ref;
}
