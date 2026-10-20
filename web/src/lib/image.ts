/**
 * Phone photos are 3–8 MB: sent as-is they upload slowly on mobile data and every viewer downloads them again.
 * Resized on the device to at most 1600 px (plenty to judge a road scene) and re-encoded as JPEG, they are ~10× smaller.
 * The re-encode also drops EXIF (GPS, device) before anything leaves the phone. Falls back to the original on any error.
 */
const MAX_SIDE = 1600;

export async function shrinkImage(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file); // applies the EXIF rotation in current browsers
    const scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.82));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}
