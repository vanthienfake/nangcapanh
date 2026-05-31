import { ImageCard } from './ImageCard';
import type { ImageFile } from '../types';

interface ImageListProps {
  images: ImageFile[];
  onRemoveImage: (id: string) => void;
  onImageClick?: (image: ImageFile) => void;
}

export function ImageList({ images, onRemoveImage, onImageClick }: ImageListProps) {
  if (images.length === 0) {
    return null;
  }

  return (
    <div className="image-list">
      {images.map((image, index) => (
        <ImageCard
          key={image.id}
          image={image}
          index={index}
          onRemove={onRemoveImage}
          onClick={() => onImageClick?.(image)}
        />
      ))}
    </div>
  );
}
