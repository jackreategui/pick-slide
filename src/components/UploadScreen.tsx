import React, { useRef, useState } from 'react';
import { FolderOpen, ImagePlus, Upload } from 'lucide-react';
import { extractFilesFromDataTransfer, isImageFile } from '../utils/imageLoader';
import { soundEngine } from '../utils/soundEngine';

interface UploadScreenProps {
  onFilesSelected: (files: File[]) => void;
}

export const UploadScreen: React.FC<UploadScreenProps> = ({ onFilesSelected }) => {
  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragDepthRef = useRef(0);

  const handleFiles = (files: File[]) => {
    const valid = files.filter(isImageFile);
    if (valid.length === 0) return;
    soundEngine.unlock();
    onFilesSelected(valid);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (list && list.length > 0) {
      handleFiles(Array.from(list));
    }
    e.target.value = '';
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current -= 1;
    if (dragDepthRef.current <= 0) {
      dragDepthRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    soundEngine.unlock();

    const files = await extractFilesFromDataTransfer(e.dataTransfer);
    handleFiles(files);
  };

  return (
    <div
      className="relative min-h-dvh w-full flex items-center justify-center p-4 sm:p-8 overflow-hidden bg-[#09090b]"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Ambient dark radial glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 55% at 50% 42%, rgba(99, 102, 241, 0.14), rgba(168, 85, 247, 0.06) 45%, transparent 75%)',
        }}
      />

      {/* Hidden inputs: folder picker & multi-file picker */}
      <input
        ref={folderInputRef}
        type="file"
        accept="image/*"
        multiple
        webkitdirectory=""
        className="hidden"
        onChange={handleInputChange}
      />
      <input
        ref={filesInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleInputChange}
      />

      <div
        onClick={() => {
          soundEngine.unlock();
          folderInputRef.current?.click();
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            soundEngine.unlock();
            folderInputRef.current?.click();
          }
        }}
        className={`relative z-10 w-full max-w-xl rounded-3xl border transition-all duration-300 cursor-pointer select-none p-8 sm:p-12 text-center backdrop-blur-xl ${
          isDragging
            ? 'border-indigo-400/80 bg-indigo-500/10 scale-[1.02] shadow-[0_0_80px_rgba(99,102,241,0.28)]'
            : 'border-white/12 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.05] shadow-[0_24px_80px_rgba(0,0,0,0.65)]'
        }`}
      >
        <div
          className={`mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border transition-all duration-300 ${
            isDragging
              ? 'border-indigo-400/60 bg-indigo-500/20 text-indigo-300 scale-110'
              : 'border-white/12 bg-white/[0.05] text-white/85'
          }`}
        >
          {isDragging ? <Upload className="h-9 w-9 animate-bounce" /> : <ImagePlus className="h-9 w-9" />}
        </div>

        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
          Coloca tus imágenes
        </h1>
        <p className="mt-3 text-sm sm:text-base text-zinc-400 max-w-md mx-auto leading-relaxed">
          Haz click aquí para abrir una carpeta de tu PC o arrastra tus imágenes y carpetas directamente.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              soundEngine.unlock();
              folderInputRef.current?.click();
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-white px-6 py-3 text-sm font-semibold text-zinc-950 shadow-lg transition-all duration-200 hover:bg-zinc-200 hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
          >
            <FolderOpen className="h-4 w-4" />
            Abrir carpeta
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              soundEngine.unlock();
              filesInputRef.current?.click();
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full border border-white/15 bg-white/[0.06] px-6 py-3 text-sm font-medium text-white/90 transition-all duration-200 hover:bg-white/[0.12] hover:border-white/25 hover:scale-[1.03] active:scale-[0.98] cursor-pointer"
          >
            <ImagePlus className="h-4 w-4" />
            Elegir imágenes
          </button>
        </div>
      </div>
    </div>
  );
};
