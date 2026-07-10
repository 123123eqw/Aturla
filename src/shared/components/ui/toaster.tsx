// [AUDIT-S5] Accessibility improvement — WCAG 2.1 AA (4.1.3 Status Messages)
// Added aria-live="polite" wrapper so screen readers announce toast notifications.
// aria-atomic ensures full message is read; role="status" provides implicit politeness.
import { useToast } from "@/shared/hooks/use-toast";
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "@/shared/components/ui/toast";

export function Toaster() {
  const { toasts } = useToast();

  return (
    <ToastProvider>
      {/* [AUDIT-S5] W-3 — aria-live region for dynamic toast announcements */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="contents"
      >
        {toasts.map(function ({ id, title, description, action, ...props }) {
          return (
            <Toast key={id} {...props}>
              <div className="grid gap-1">
                {title && <ToastTitle>{title}</ToastTitle>}
                {description && <ToastDescription>{description}</ToastDescription>}
              </div>
              {action}
              <ToastClose />
            </Toast>
          );
        })}
        <ToastViewport />
      </div>
    </ToastProvider>
  );
}
