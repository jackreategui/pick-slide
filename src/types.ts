export interface SlideImage {
  id: string;
  name: string;
  file: File;
  thumbUrl: string;
  width: number;
  height: number;
}

export type AppStage = 'upload' | 'loading' | 'grid' | 'carousel';
