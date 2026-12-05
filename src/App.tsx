import { useEffect, useRef, useState } from 'react';
import type { AppStage, SlideImage } from './types';
import { processImageFiles, type LoadProgress } from './utils/imageLoader';
import { UploadScreen } from './components/UploadScreen';
import { LoadingScreen } from './components/LoadingScreen';
import { ImageGrid } from './components/ImageGrid';
import { CarouselStage } from './components/CarouselStage';

export function App() {
  const [stage, setStage] = useState<AppStage>('upload');
  const [images, setImages] = useState<SlideImage[]>([]);
  const [progress, setProgress] = useState<LoadProgress>({
    loaded: 0,
    total: 0,
    percent: 0,
  });

  const imagesRef = useRef<SlideImage[]>([]);
  imagesRef.current = images;

  // Clean up generated ObjectURLs when the page unloads
  useEffect(() => {
    return () => {
      for (const img of imagesRef.current) {
        URL.revokeObjectURL(img.thumbUrl);
      }
    };
  }, []);

  const handleFilesSelected = async (files: File[]) => {
    if (files.length === 0) return;

    setProgress({ loaded: 0, total: files.length, percent: 0 });
    setStage('loading');

    const loadedImages = await processImageFiles(files, (p) => {
      setProgress(p);
    });

    if (loadedImages.length === 0) {
      setStage('upload');
      return;
    }

    // Brief smooth pause at 100% so the user sees completion
    setProgress({
      loaded: loadedImages.length,
      total: loadedImages.length,
      percent: 100,
    });

    window.setTimeout(() => {
      setImages(loadedImages);
      setStage('grid');
    }, 320);
  };

  const handleStartCarousel = () => {
    // Grid disappears permanently for this session and transitions into the horizontal line stage
    setStage('carousel');
  };

  if (stage === 'upload') {
    return <UploadScreen onFilesSelected={handleFilesSelected} />;
  }

  if (stage === 'loading') {
    return (
      <LoadingScreen
        percent={progress.percent}
        loaded={progress.loaded}
        total={progress.total}
      />
    );
  }

  if (stage === 'grid') {
    return <ImageGrid images={images} onStart={handleStartCarousel} />;
  }

  return <CarouselStage images={images} />;
}

export default App;
