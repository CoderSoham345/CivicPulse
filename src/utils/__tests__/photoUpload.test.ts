import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  compressPhoto,
  fitPhotoDimensions,
  MAX_PHOTO_BYTES,
  MAX_PHOTO_INPUT_BYTES,
  validatePhotoFile
} from '../photoUpload';

const signatures = {
  'image/jpeg': [255, 216, 255, 224],
  'image/png': [137, 80, 78, 71, 13, 10, 26, 10],
  'image/webp': [82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]
};

function makeFile(type: keyof typeof signatures = 'image/jpeg') {
  return new File([new Uint8Array(signatures[type])], 'photo', { type });
}

function mockBrowser(sizes: Array<number | null> = [100], failDecode = false) {
  const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() };
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => context),
    toBlob: vi.fn((callback: (blob: Blob | null) => void, type: string, _quality: number) => {
      const size = sizes.shift();
      callback(size === null || size === undefined ? null : new Blob([new Uint8Array(size)], { type }));
    })
  };
  vi.stubGlobal('document', { createElement: vi.fn(() => canvas) });
  vi.stubGlobal('Image', class {
    naturalWidth = 1600;
    naturalHeight = 1200;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    set src(_url: string) {
      queueMicrotask(() => failDecode ? this.onerror?.() : this.onload?.());
    }
  });
  vi.stubGlobal('FileReader', class {
    result = 'data:image/jpeg;base64,AA==';
    onload: (() => void) | null = null;
    readAsDataURL() { queueMicrotask(() => this.onload?.()); }
  });
  return { create, revoke, canvas, context };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('photo upload validation', () => {
  it.each(['image/jpeg', 'image/png', 'image/webp'])('allows %s', type => {
    expect(() => validatePhotoFile({ type, size: 100 })).not.toThrow();
  });

  it.each(['image/svg+xml', 'image/gif', 'image/heic', 'text/plain', ''])('rejects unsupported %s', type => {
    expect(() => validatePhotoFile({ type, size: 100 })).toThrow('Unsupported photo type');
  });

  it('rejects empty and over-limit files', () => {
    expect(() => validatePhotoFile({ type: 'image/png', size: 0 })).toThrow('15 MB');
    expect(() => validatePhotoFile({ type: 'image/png', size: MAX_PHOTO_INPUT_BYTES + 1 })).toThrow('15 MB');
  });

  it.each([
    [1600, 1200, 800, 600],
    [1200, 2400, 400, 800],
    [200, 300, 200, 300],
    [16000, 1, 800, 1]
  ])('fits %i × %i into %i × %i without upscaling', (width, height, w, h) => {
    expect(fitPhotoDimensions(width, height)).toEqual({ width: w, height: h });
  });

  it.each([[0, 800], [800, Infinity], [10000, 10000]])('rejects invalid or oversized dimensions', (width, height) => {
    expect(() => fitPhotoDimensions(width, height)).toThrow('invalid dimensions');
  });
});

describe('compressPhoto', () => {
  it.each(Object.keys(signatures) as Array<keyof typeof signatures>)('decodes %s and returns a JPEG data URL', async type => {
    const { canvas, context, revoke } = mockBrowser();
    const result = await compressPhoto(makeFile(type));

    expect(result).toEqual({ dataUrl: 'data:image/jpeg;base64,AA==', width: 800, height: 600, bytes: 100 });
    expect(canvas.width).toBe(800);
    expect(canvas.height).toBe(600);
    expect(context.fillStyle).toBe('#fff');
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 800, 600);
    expect(context.drawImage).toHaveBeenCalledOnce();
    expect(canvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.7);
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:test');
  });

  it('tries lower quality before returning a bounded result', async () => {
    const { canvas, revoke } = mockBrowser([MAX_PHOTO_BYTES + 1, 123]);
    expect((await compressPhoto(makeFile())).bytes).toBe(123);
    expect(canvas.toBlob.mock.calls.map(call => call[2])).toEqual([0.7, 0.55]);
    expect(revoke).toHaveBeenCalledOnce();
  });

  it('rejects a mismatched signature before allocating an object URL', async () => {
    const { create, revoke } = mockBrowser();
    await expect(compressPhoto(new File(['not a photo'], 'fake.jpg', { type: 'image/jpeg' }))).rejects.toThrow('does not match');
    expect(create).not.toHaveBeenCalled();
    expect(revoke).not.toHaveBeenCalled();
  });

  it('revokes the object URL when image decoding fails', async () => {
    const { revoke } = mockBrowser([100], true);
    await expect(compressPhoto(makeFile())).rejects.toThrow('could not be opened');
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:test');
  });

  it('revokes the object URL when canvas encoding fails', async () => {
    const { revoke } = mockBrowser([null]);
    await expect(compressPhoto(makeFile())).rejects.toThrow('compression failed');
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:test');
  });

  it('refuses images that cannot fit the byte budget even at lower qualities', async () => {
    const { revoke, canvas } = mockBrowser(Array(4).fill(MAX_PHOTO_BYTES + 1));
    await expect(compressPhoto(makeFile())).rejects.toThrow('still too large');
    expect(canvas.toBlob).toHaveBeenCalledTimes(4);
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:test');
  });
});
