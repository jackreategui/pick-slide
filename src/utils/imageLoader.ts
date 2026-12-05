import type { SlideImage } from '../types';

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'avif',
  'bmp',
  'svg',
]);

export function isImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) {
    return true;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return IMAGE_EXTENSIONS.has(ext);
}

/**
 * Recursively extracts all image files from a DragEvent's DataTransferItemList,
 * including nested folders dropped onto the dropzone.
 */
export async function extractFilesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<File[]> {
  const items = Array.from(dataTransfer.items ?? []);
  const entries = items
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => entry != null);

  if (entries.length === 0) {
    return Array.from(dataTransfer.files).filter(isImageFile);
  }

  const collected: File[] = [];

  async function readEntry(entry: FileSystemEntry): Promise<void> {
    if (entry.isFile) {
      const fileEntry = entry as FileSystemFileEntry;
      const file = await new Promise<File>((resolve, reject) => {
        fileEntry.file(resolve, reject);
      });
      if (isImageFile(file)) {
        collected.push(file);
      }
      return;
    }

    if (entry.isDirectory) {
      const dirEntry = entry as FileSystemDirectoryEntry;
      const reader = dirEntry.createReader();

      // Chrome's readEntries returns at most 100 entries per call
      const readAllBatch = async (): Promise<FileSystemEntry[]> => {
        const all: FileSystemEntry[] = [];
        while (true) {
          const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => {
            reader.readEntries(resolve, reject);
          });
          if (batch.length === 0) break;
          all.push(...batch);
        }
        return all;
      };

      const children = await readAllBatch();
      for (const child of children) {
        await readEntry(child);
      }
    }
  }

  for (const entry of entries) {
    try {
      await readEntry(entry);
    } catch {
      // Ignore unreadable entries
    }
  }

  return collected;
}

const THUMB_MAX_SIDE = 640;

async function createThumbnail(
  file: File
): Promise<{ thumbUrl: string; width: number; height: number }> {
  // SVGs and GIFs (keep animated GIFs intact) can use direct ObjectURL
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
    const url = URL.createObjectURL(file);
    return { thumbUrl: url, width: 800, height: 800 };
  }

  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    const scale = Math.min(1, THUMB_MAX_SIDE / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    // If image is already small, keep original without re-encoding
    if (scale === 1 && file.size < 250_000) {
      bitmap.close();
      return {
        thumbUrl: URL.createObjectURL(file),
        width,
        height,
      };
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return { thumbUrl: URL.createObjectURL(file), width, height };
    }

    ctx.drawImage(bitmap, 0, 0, targetW, targetH);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/webp', 0.85);
    });

    if (blob) {
      return {
        thumbUrl: URL.createObjectURL(blob),
        width,
        height,
      };
    }

    return { thumbUrl: URL.createObjectURL(file), width, height };
  } catch {
    return {
      thumbUrl: URL.createObjectURL(file),
      width: 800,
      height: 800,
    };
  }
}

export interface LoadProgress {
  loaded: number;
  total: number;
  percent: number;
}

/**
 * Loads and optimizes a list of image files into SlideImage objects with real progress reporting.
 */
export async function processImageFiles(
  files: File[],
  onProgress: (progress: LoadProgress) => void
): Promise<SlideImage[]> {
  const validFiles = files
    .filter(isImageFile)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  const total = validFiles.length;
  if (total === 0) return [];

  const results: SlideImage[] = new Array(total);
  let completed = 0;
  const concurrency = Math.min(6, total);
  let cursor = 0;

  const worker = async () => {
    while (true) {
      const index = cursor++;
      if (index >= total) break;

      const file = validFiles[index];
      const { thumbUrl, width, height } = await createThumbnail(file);

      results[index] = {
        id: `${index}-${file.name}-${file.size}`,
        name: file.name,
        file,
        thumbUrl,
        width,
        height,
      };

      completed++;
      const percent = Math.round((completed / total) * 100);
      onProgress({ loaded: completed, total, percent });

      // Yield briefly to keep UI progress bar painting at 60fps
      if (completed % 4 === 0) {
        await new Promise((r) => requestAnimationFrame(() => r(undefined)));
      }
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}
