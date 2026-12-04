import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export interface AdminDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  widthClassName?: string;
  closeAriaLabel?: string;
}

const AdminDrawer: React.FC<AdminDrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer,
  widthClassName = 'max-w-xl',
  closeAriaLabel = 'Close drawer',
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    dialogRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      const previousElement = previousFocusRef.current;
      previousFocusRef.current = null;
      if (previousElement && previousElement.isConnected) {
        previousElement.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div
        data-testid="admin-drawer-backdrop"
        aria-hidden="true"
        onClick={() => onCloseRef.current()}
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
      />

      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`fixed inset-y-0 ltr:right-0 rtl:left-0 z-50 w-full ${widthClassName} bg-white shadow-2xl ltr:border-l rtl:border-r border-gray-200 flex flex-col focus:outline-none`}
      >
        <div className="px-6 py-4 border-b border-gray-200 bg-white flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-extrabold text-[#1E232A] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-gray-500 mt-0.5">{subtitle}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={closeAriaLabel}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">{children}</div>

        {footer && (
          <div className="px-6 py-4 border-t border-gray-200 bg-gray-50/90 shrink-0">
            {footer}
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminDrawer;
