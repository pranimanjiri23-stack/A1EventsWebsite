export const MAX_UPLOAD_INPUT_BYTES = 10 * 1024 * 1024; // 10 MB raw picker limit
export const TARGET_IMAGE_BYTES = 120 * 1024; // 120 KB target
export const MAX_COMPRESSED_IMAGE_BYTES = 135 * 1024; // 135 KB hard limit (under Somee 150 KB avg)

const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

export function isAllowedImageFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return file.type.startsWith('image/') && ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function formatFileSizeKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * Resizes and compresses an image file in the browser so uploaded assets stay
 * below MAX_COMPRESSED_IMAGE_BYTES (135 KB) to fit tight hosting bandwidth caps.
 */
export async function compressEventImage(file: File): Promise<File> {
  if (file.size <= TARGET_IMAGE_BYTES) {
    return file;
  }

  const image = await loadImage(file);
  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 1200, quality: 0.82 },
    { maxDim: 1200, quality: 0.7 },
    { maxDim: 960, quality: 0.65 },
    { maxDim: 800, quality: 0.55 },
    { maxDim: 680, quality: 0.48 }
  ];

  let smallestBlob: Blob | null = null;
  let outputType = 'image/webp';
  let outputExt = '.webp';

  for (const attempt of attempts) {
    const { width, height } = fitDimensions(
      image.naturalWidth || image.width,
      image.naturalHeight || image.height,
      attempt.maxDim
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas is unavailable for image compression.');
    }

    ctx.drawImage(image, 0, 0, width, height);

    let blob = await canvasToBlob(canvas, 'image/webp', attempt.quality);
    if (!blob || blob.type !== 'image/webp') {
      outputType = 'image/jpeg';
      outputExt = '.jpg';
      blob = await canvasToBlob(canvas, 'image/jpeg', attempt.quality);
    }

    if (!blob) {
      continue;
    }

    if (!smallestBlob || blob.size < smallestBlob.size) {
      smallestBlob = blob;
    }

    if (blob.size <= TARGET_IMAGE_BYTES) {
      return buildCompressedFile(file.name, blob, outputType, outputExt);
    }
  }

  if (smallestBlob && smallestBlob.size <= MAX_COMPRESSED_IMAGE_BYTES) {
    return buildCompressedFile(file.name, smallestBlob, outputType, outputExt);
  }

  throw new Error(
    `Could not compress image under ${formatFileSizeKb(MAX_COMPRESSED_IMAGE_BYTES)}. Please choose a smaller image.`
  );
}

function fitDimensions(
  srcWidth: number,
  srcHeight: number,
  maxDim: number
): { width: number; height: number } {
  if (srcWidth <= 0 || srcHeight <= 0) {
    return { width: maxDim, height: maxDim };
  }
  const scale = Math.min(1, maxDim / Math.max(srcWidth, srcHeight));
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale))
  };
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Unable to read the selected image file.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function buildCompressedFile(
  originalName: string,
  blob: Blob,
  mimeType: string,
  ext: string
): File {
  const baseName = originalName.replace(/\.[^.]+$/, '') || 'event-image';
  return new File([blob], `${baseName}${ext}`, { type: mimeType });
}
