export const MAX_PHOTO_INPUT_BYTES = 15 * 1024 * 1024;
export const MAX_PHOTO_BYTES = 192 * 1024;
export const MAX_PHOTO_EDGE = 800;
const MAX_DECODED_PIXELS = 40_000_000;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export type CompressedPhoto = {
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
};

export function validatePhotoFile(file: Pick<File, 'type' | 'size'>): void {
  if (!PHOTO_TYPES.includes(file.type.toLowerCase())) {
    throw new Error('Unsupported photo type. Choose a JPEG, PNG or WebP image.');
  }
  if (!file.size || file.size > MAX_PHOTO_INPUT_BYTES) {
    throw new Error('Choose a non-empty photo of 15 MB or less.');
  }
}

export function fitPhotoDimensions(width: number, height: number) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      width < 1 || height < 1 || width * height > MAX_DECODED_PIXELS) {
    throw new Error('This photo has invalid dimensions or is too large to process.');
  }
  const scale = Math.min(1, MAX_PHOTO_EDGE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

async function validateSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const matches = (offset: number, signature: number[]) =>
    signature.every((value, index) => bytes[offset + index] === value);
  const type = file.type.toLowerCase();
  const valid = (type === 'image/jpeg' && matches(0, [0xff, 0xd8, 0xff])) ||
    (type === 'image/png' && matches(0, [137, 80, 78, 71, 13, 10, 26, 10])) ||
    (type === 'image/webp' && matches(0, [82, 73, 70, 70]) && matches(8, [87, 69, 66, 80]));
  if (!valid) throw new Error('This file does not match its photo type. Try another image.');
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('This photo could not be opened. Try another image.'));
    image.src = url;
  });
}

function encodeJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.type === 'image/jpeg' && blob.size > 0) resolve(blob);
      else reject(new Error('Photo compression failed. Try another image.'));
    }, 'image/jpeg', quality);
  });
}

function readDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/jpeg;base64,')) {
        resolve(reader.result);
      } else {
        reject(new Error('Photo compression failed. Try another image.'));
      }
    };
    reader.onerror = reader.onabort = () => reject(new Error('Photo preview could not be created.'));
    reader.readAsDataURL(blob);
  });
}

/** Convert a local photo to a size-bounded JPEG data URL, without uploading it. */
export async function compressPhoto(file: File): Promise<CompressedPhoto> {
  validatePhotoFile(file);
  await validateSignature(file);
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const { width, height } = fitPhotoDimensions(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Photo compression is unavailable in this browser.');

    // JPEG has no transparency: flatten transparent PNG/WebP pixels onto white.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    for (const quality of [0.7, 0.55, 0.4, 0.25]) {
      const blob = await encodeJpeg(canvas, quality);
      if (blob.size <= MAX_PHOTO_BYTES) {
        return { dataUrl: await readDataUrl(blob), width, height, bytes: blob.size };
      }
    }
    throw new Error('This photo is still too large after compression. Try a smaller image.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
