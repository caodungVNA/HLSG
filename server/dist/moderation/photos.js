import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';
import { MSG } from '../i18n.js';
import { store } from '../store/index.js';
class PhotoError extends Error {
    msg;
    constructor(msg) {
        super(msg.en);
        this.msg = msg;
    }
}
/** Detect image type from magic bytes; never trust client-sent content types. */
export function sniffImage(buf) {
    if (buf.length < 12)
        return null;
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)
        return 'image/jpeg';
    if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
        return 'image/png';
    if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP')
        return 'image/webp';
    return null;
}
/**
 * Remove APP1 (EXIF/XMP) and comment segments from a JPEG so uploaded photos never leak the
 * contributor's GPS track, device serial or timestamps. Image data is left untouched.
 */
export function stripJpegMetadata(buf) {
    if (!(buf[0] === 0xff && buf[1] === 0xd8))
        return buf;
    const parts = [buf.subarray(0, 2)];
    let i = 2;
    while (i + 4 <= buf.length) {
        if (buf[i] !== 0xff)
            return buf; // malformed: keep original rather than corrupt it
        const marker = buf[i + 1];
        if (marker === 0xda) {
            parts.push(buf.subarray(i)); // start of scan: rest is entropy-coded data
            return Buffer.concat(parts);
        }
        if (marker >= 0xd0 && marker <= 0xd9) {
            parts.push(buf.subarray(i, i + 2));
            i += 2;
            continue;
        }
        const len = buf.readUInt16BE(i + 2);
        const end = i + 2 + len;
        if (end > buf.length)
            return buf;
        const drop = marker === 0xe1 || marker === 0xfe || (marker >= 0xe2 && marker <= 0xef && marker !== 0xe2 && marker !== 0xee);
        if (!drop)
            parts.push(buf.subarray(i, end));
        i = end;
    }
    return Buffer.concat(parts);
}
export function validateAndStore(files) {
    if (files.length > config.maxPhotos)
        throw new PhotoError(MSG.tooManyPhotos);
    const out = [];
    for (const f of files) {
        if (f.size > config.maxPhotoBytes)
            throw new PhotoError(MSG.photoTooBig);
        const mime = sniffImage(f.buffer);
        if (!mime)
            throw new PhotoError(MSG.photoType);
        const data = mime === 'image/jpeg' ? stripJpegMetadata(f.buffer) : f.buffer;
        const hash = crypto.createHash('sha256').update(data).digest('hex');
        const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/png' ? 'png' : 'webp';
        const name = `${hash.slice(0, 32)}.${ext}`;
        const file = path.join(config.uploadDir, name);
        if (!fs.existsSync(file))
            fs.writeFileSync(file, data);
        out.push({ url: `/uploads/${name}`, file, hash, mime, data });
    }
    return out;
}
/** Photo file names are content hashes: anything else is refused before touching the disk or the database. */
export const PHOTO_NAME = /^[a-f0-9]{32}\.(jpg|png|webp)$/;
/** Copies new uploads to the durable store (GridFS) so a redeploy that wipes the disk never loses them. */
export async function persistPhotos(photos) {
    const durable = store.photos;
    if (!durable)
        return;
    await Promise.all(photos.map((p) => durable.put(path.basename(p.url), p.mime, p.data)));
}
/** A stored photo: local cache first, then the durable copy (which refills the cache). */
export async function loadStoredPhoto(url) {
    const name = path.basename(url);
    if (!PHOTO_NAME.test(name))
        return null;
    const file = path.join(config.uploadDir, name);
    try {
        const data = await fs.promises.readFile(file);
        const mime = sniffImage(data);
        if (mime)
            return { mime, data };
    }
    catch {
        /* not cached on this machine */
    }
    const hit = await store.photos?.get(name).catch(() => null);
    if (!hit)
        return null;
    const mime = sniffImage(hit.data);
    if (!mime)
        return null;
    fs.promises.writeFile(file, hit.data).catch(() => { });
    return { mime, data: hit.data };
}
/** Photos left only on this machine's disk (e.g. uploaded before the durable store existed) are copied to it. */
export async function backfillPhotos() {
    const durable = store.photos;
    if (!durable)
        return 0;
    let n = 0;
    for (const name of await fs.promises.readdir(config.uploadDir).catch(() => [])) {
        if (!PHOTO_NAME.test(name) || (await durable.has(name)))
            continue;
        const data = await fs.promises.readFile(path.join(config.uploadDir, name));
        const mime = sniffImage(data);
        if (!mime)
            continue;
        await durable.put(name, mime, data);
        n++;
    }
    return n;
}
//# sourceMappingURL=photos.js.map