export type SlideImage = { page: number; width: number; height: number; updatedAt: number; url: string };
export const MAX_SLIDE_IMAGE_BYTES = 16 * 1024 * 1024;

// Read dimensions from raster headers, never trust the filename or submitted MIME.
// SVG is deliberately excluded: replacement pages must be inert images.
export function slideImageInfo(bytes: Uint8Array): { mimeType: string; width: number; height: number } | null {
  if (bytes.length > MAX_SLIDE_IMAGE_BYTES) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width = 0, height = 0, mimeType = "";
  if (bytes.length >= 33 && [137,80,78,71,13,10,26,10].every((value, i) => bytes[i] === value) &&
      view.getUint32(8) === 13 && view.getUint32(12) === 0x49484452) {
    width = view.getUint32(16); height = view.getUint32(20); mimeType = "image/png";
  } else if (bytes.length > 4 && bytes[0] === 255 && bytes[1] === 216) {
    let offset = 2;
    while (offset + 4 <= bytes.length) {
      if (bytes[offset++] !== 255) return null;
      while (bytes[offset] === 255) offset++;
      const marker = bytes[offset++];
      if (marker === 0xd9 || marker === 0xda) break;
      const length = offset + 2 <= bytes.length ? view.getUint16(offset) : 0;
      if (length < 2 || offset + length > bytes.length) return null;
      if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
        if (length < 8) return null;
        height = view.getUint16(offset + 3); width = view.getUint16(offset + 5); mimeType = "image/jpeg"; break;
      }
      offset += length;
    }
  }
  return width >= 100 && height >= 100 && width <= 16384 && height <= 16384 && width * height <= 40_000_000
    ? { mimeType, width, height } : null;
}
