const SIZE = 72;
const WHITE = 240; // The darkest channel of a background pixel
const PRODUCT = 215; // Pixels darker than this belong to the product

/**
 * If the photo has a plain white background, returns CSS variables saying where the
 * product sits in it, as fractions of the photo. Returns null for any other photo.
 */
export function findCutout(img) {
  let pixels;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.fillStyle = '#fff'; // Transparent photos read as white
    context.fillRect(0, 0, SIZE, SIZE);
    context.drawImage(img, 0, 0, SIZE, SIZE);
    pixels = context.getImageData(0, 0, SIZE, SIZE).data;
  } catch {
    return null; // The browser does not allow reading this photo
  }

  const darkest = (x, y) => {
    const i = (y * SIZE + x) * 4;
    return Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
  };

  const last = SIZE - 1;
  let left = SIZE;
  let top = SIZE;
  let right = -1;
  let bottom = -1;
  let whiteBorder = 0;
  for (let i = 0; i < SIZE; i++) {
    whiteBorder += [darkest(i, 0), darkest(i, last), darkest(0, i), darkest(last, i)].filter((v) => v >= WHITE).length;
  }
  if (whiteBorder < SIZE * 4 * 0.94) return null;

  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (darkest(x, y) >= PRODUCT) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) return null;

  // Shadows that run off the photo would end in a hard line, so its empty edges fade out
  const fade = (margin) => Math.min(margin / SIZE, 0.1);

  return {
    '--fade-x': fade(Math.min(left, last - right)),
    '--fade-y': fade(Math.min(top, last - bottom)),
    '--box-width': (right - left + 1) / SIZE,
    '--box-height': (bottom - top + 1) / SIZE,
    '--center-x': (left + right + 1) / 2 / SIZE,
    '--center-y': (top + bottom + 1) / 2 / SIZE,
    '--ratio': img.naturalWidth / img.naturalHeight,
  };
}
