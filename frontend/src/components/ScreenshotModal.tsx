import React from 'react';
import { X, ExternalLink } from 'lucide-react';

interface ScreenshotModalProps {
  imageUrl: string | null;
  title?: string;
  onClose: () => void;
}

export const ScreenshotModal: React.FC<ScreenshotModalProps> = ({
  imageUrl,
  title,
  onClose,
}) => {
  if (!imageUrl) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        className="max-w-5xl w-full rounded-xl bg-[#131722] border border-white/15 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-[#1B2230]">
          <span className="text-sm font-medium text-[#F3F4F6] truncate">
            {title ?? 'Failure Screenshot Evidence'}
          </span>
          <div className="flex items-center gap-2">
            <a
              href={imageUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-[#8B7CFF] hover:underline px-2 py-1"
            >
              Open original <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#F3F4F6] hover:bg-white/10"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="p-4 max-h-[80vh] overflow-auto bg-[#0B0D12] flex justify-center">
          <img
            src={imageUrl}
            alt={title ?? 'Failure screenshot'}
            className="max-w-full rounded-lg border border-white/10"
          />
        </div>
      </div>
    </div>
  );
};
