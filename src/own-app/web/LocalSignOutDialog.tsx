import { useEffect, useId, useRef } from "react";

export interface LocalSignOutDialogProps {
  open: boolean;
  siteName: string;
  isSubmitting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
  getReturnFocusElement?: () => HTMLElement | null;
}

export function LocalSignOutDialog({
  open,
  siteName,
  isSubmitting,
  error,
  onCancel,
  onConfirm,
  getReturnFocusElement,
}: LocalSignOutDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  const titleId = useId();
  const descriptionId = useId();
  const displayName = siteName || "esta web";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      cancelButtonRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }

    if (wasOpenRef.current && !open) {
      getReturnFocusElement?.()?.focus();
    }
    wasOpenRef.current = open;
  }, [open, getReturnFocusElement]);

  useEffect(() => {
    if (open && error && !isSubmitting) {
      cancelButtonRef.current?.focus();
    }
  }, [open, error, isSubmitting]);

  function handleCancel(event: React.SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    if (!isSubmitting) {
      onCancel();
    }
  }

  function handleClose() {
    const dialog = dialogRef.current;
    if (!open || !dialog) return;
    if (isSubmitting) {
      dialog.showModal();
      return;
    }
    onCancel();
  }

  return (
    <dialog
      ref={dialogRef}
      closedby={isSubmitting ? "none" : "closerequest"}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={handleCancel}
      onClose={handleClose}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-border-subtle bg-surface-elevated p-6 text-ink shadow-xl backdrop:bg-black/50"
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <h2
            id={titleId}
            className="break-words text-lg font-semibold text-ink"
          >
            {`¿Salir solo de ${displayName}?`}
          </h2>
          <p id={descriptionId} className="text-sm text-ink-muted">
            Tu cuenta de usuario.id seguirá abierta en este navegador.
          </p>
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-200"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelButtonRef}
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="rounded-lg border border-border-strong px-4 py-2 text-sm font-medium text-ink transition hover:bg-surface-subtle disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-ink transition hover:bg-accent-hover disabled:opacity-50"
          >
            {isSubmitting ? "Saliendo..." : `Salir solo de ${displayName}`}
          </button>
        </div>
      </div>
    </dialog>
  );
}
