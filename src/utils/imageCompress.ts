export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  sizeKb: number;
}

const MAX_INPUT_FILE_BYTES = 12 * 1024 * 1024;
const TARGET_DATA_URL_CHARS = 220_000;

async function loadImageSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file);
    return {
      width: bitmap.width,
      height: bitmap.height,
      draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
      cleanup: () => bitmap.close(),
    };
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không đọc được tệp ảnh đã chọn.'));
    };
    img.src = objectUrl;
  });
}

export async function compressImageToWebp(
  file: File
): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP).');
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('Ảnh gốc quá lớn (tối đa 12MB).');
  }

  const src = await loadImageSource(file);
  try {
    const maxDimOptions = [1080, 820, 640];
    const qualityOptions = [0.78, 0.62, 0.48];
    const mimeCandidates: Array<'image/webp' | 'image/jpeg'> = [
      'image/webp',
      'image/jpeg',
    ];

    for (const maxDim of maxDimOptions) {
      const scale = Math.min(1, maxDim / Math.max(src.width, src.height, 1));
      const targetW = Math.max(1, Math.round(src.width * scale));
      const targetH = Math.max(1, Math.round(src.height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Trình duyệt không hỗ trợ nén ảnh Canvas.');
      }
      ctx.drawImage = ctx.drawImage.bind(ctx);
      src.draw(ctx, targetW, targetH);

      for (const mime of mimeCandidates) {
        for (const quality of qualityOptions) {
          const dataUrl = canvas.toDataURL(mime, quality);
          // Skip if browser fell back to image/png when requesting image/webp
          if (mime === 'image/webp' && !dataUrl.startsWith('data:image/webp')) {
            break;
          }
          if (dataUrl.length <= TARGET_DATA_URL_CHARS) {
            return {
              dataUrl,
              width: targetW,
              height: targetH,
              sizeKb: Math.round((dataUrl.length * 3) / 4 / 1024),
            };
          }
        }
      }
    }

    throw new Error(
      'Ảnh quá chi tiết không thể nén xuống dưới 220KB. Hãy thử ảnh khác gọn hơn.'
    );
  } finally {
    src.cleanup();
  }
}
