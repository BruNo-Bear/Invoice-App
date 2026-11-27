import { BLUEPRINT_LIMITS } from '../types/billing';

/**
 * Compresses and resizes an uploaded company logo image file (PNG, JPG, WebP, SVG)
 * so it remains sharp on retina & PDF outputs while strictly staying within Firestore's
 * 220,000-character blueprint limit.
 */
export async function processLogoUpload(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload an image file (PNG, JPG, WebP, or SVG).');
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Logo image must be smaller than 5 MB.');
  }

  if (file.type === 'image/svg+xml') {
    const text = await file.text();
    const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
    if (encoded.length <= BLUEPRINT_LIMITS.LOGO_DATA_URL_MAX) {
      return encoded;
    }
    throw new Error('SVG logo is too large. Please simplify the vector paths or upload a PNG.');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = imageUrl;
    });

    const maxDim = 360;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas rendering context unavailable.');
    }

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let dataUrl = canvas.toDataURL('image/png');
    if (dataUrl.length > BLUEPRINT_LIMITS.LOGO_DATA_URL_MAX) {
      dataUrl = canvas.toDataURL('image/webp', 0.88);
    }
    if (dataUrl.length > BLUEPRINT_LIMITS.LOGO_DATA_URL_MAX) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    }
    if (dataUrl.length > BLUEPRINT_LIMITS.LOGO_DATA_URL_MAX) {
      throw new Error('Compressed logo still exceeds storage limit. Please use a simpler image.');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
