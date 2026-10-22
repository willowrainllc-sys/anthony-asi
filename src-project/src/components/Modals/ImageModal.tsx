import React from 'react';
import { X, Download, ZoomIn } from 'lucide-react';

interface ImageModalProps {
  imageUrl: string | null;
  altText?: string;
  onClose: () => void;
}

export const ImageModal: React.FC<ImageModalProps> = ({ imageUrl, altText, onClose }) => {
  if (!imageUrl) return null;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = imageUrl;
    a.download = `anthony-asi-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="relative max-w-4xl max-h-[90vh] bg-[#070911] border border-white/30 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-3.5 bg-[#070911] border-b border-white/15">
          <span className="text-xs font-mono text-[#93C5FD] flex items-center gap-1.5 font-semibold">
            <ZoomIn size={14} /> Image Inspection
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/20 text-[#93C5FD] hover:bg-[#2563EB] hover:text-[#030306] text-xs font-medium transition-all cursor-pointer"
            >
              <Download size={13} /> Download
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="p-2 flex items-center justify-center overflow-auto bg-[#030306]">
          <img
            src={imageUrl}
            alt={altText || 'Expanded view'}
            className="max-h-[80vh] max-w-full object-contain rounded-lg"
          />
        </div>
      </div>
    </div>
  );
};
