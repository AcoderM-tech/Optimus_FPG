import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-end justify-center lg:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-[#173D32]/35 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative z-10 flex max-h-[85vh] w-full flex-col rounded-t-2xl border-t border-[#DCE3DD] bg-white shadow-2xl">
        <div className="flex justify-center pt-2.5 pb-1">
          <span className="h-1 w-10 rounded-full bg-[#CFD9D2]" />
        </div>
        <div className="flex items-start justify-between gap-3 border-b border-[#E7ECE8] px-4 py-2.5">
          <div>
            <h2 className="text-base font-semibold text-[#173D32]">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#53635D]">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#53635D] hover:bg-[#F6F8F5] hover:text-[#173D32] focus:outline-none focus:ring-2 focus:ring-[#173D32]/30"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="thin-scrollbar overflow-y-auto px-4 py-4">
          {children}
        </div>
      </div>
    </div>
  );
}
