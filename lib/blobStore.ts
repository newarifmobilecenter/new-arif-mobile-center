import { put, del } from "@vercel/blob";

/** Token ka naam Vercel mein alag bhi ho sakta hai (custom prefix), is liye *_READ_WRITE_TOKEN wala koi bhi le lete hain. */
export const blobToken = () => process.env.BLOB_READ_WRITE_TOKEN || Object.entries(process.env).find(([k, v]) => /READ_WRITE_TOKEN$/.test(k) && v)?.[1] || "";
export const PHOTO_PREFIX = "/api/store/photo?p=";
export const isOurPhoto = (u: string) => /^https:\/\//.test(u) || /^\/api\/store\/photo\?p=shop\/[\w.-]+$/.test(u);

/** Photo Vercel Blob mein rakhta hai. Store "Public" ho to seedha link; "Private" ho to hamare /api/store/photo ke zariye (login wale customers ko). */
export async function savePhoto(pathname: string, body: Buffer, contentType: string): Promise<string> {
  try {
    const r = await put(pathname, body, { access: "public", contentType, addRandomSuffix: true, token: blobToken() });
    return r.url;
  } catch (e: any) {
    if (!/private/i.test(String(e?.message || ""))) throw e;
    const r = await put(pathname, body, { access: "private", contentType, addRandomSuffix: true, token: blobToken() });
    return PHOTO_PREFIX + r.pathname;
  }
}
export async function removePhoto(url: string) {
  if (!url) return;
  try { await del(url.startsWith(PHOTO_PREFIX) ? url.slice(PHOTO_PREFIX.length) : url, { token: blobToken() }); } catch {}
}
