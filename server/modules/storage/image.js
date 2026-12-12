import sharp from 'sharp';

export const imageTypes = ['image/png', 'image/jpeg', 'image/webp'];
export const resizedImageType = 'image/webp';
export const maxResizedBytes = 100000;

export function detectImage(data) {
  if (!Buffer.isBuffer(data)) return null;
  if (data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (data.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return 'image/jpeg';
  if (data.subarray(0, 4).toString('ascii') === 'RIFF' && data.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

export async function shrinkImage(data, { width = 640, height = 640 } = {}) {
  if (!detectImage(data)) return null;
  const steps = [[1, 84], [0.8, 74], [0.6, 66], [0.35, 56]];
  try {
    for (const [scale, quality] of steps) {
      const image = await sharp(data, { autoOrient: true, limitInputPixels: 24000000 })
        .resize(Math.round(width * scale), Math.round(height * scale), { fit: 'inside', withoutEnlargement: true })
        .webp({ quality, alphaQuality: 80 })
        .toBuffer();
      if (image.length < maxResizedBytes) return image;
    }
  } catch {
    return null;
  }
  return null;
}
