import { crc32, inflateSync } from 'node:zlib';
import { ensure } from './common.mjs';

// Keep only the raster payload and fixed-size color/resolution metadata.
// Exclude animations, arbitrary text, ICC profiles, EXIF and trailing data.
export function checkPreview(bytes) {
  ensure(bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a', 'Use a PNG preview');
  const ancillary = new Map([['sRGB', 1], ['cHRM', 32], ['gAMA', 4], ['pHYs', 9]]);
  const idat = [];
  let chunks = 0, stride, height;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    ensure(++chunks <= 256, 'Too many PNG chunks');
    const size = bytes.readUInt32BE(offset);
    const type = bytes.toString('latin1', offset + 4, offset + 8);
    const end = offset + 8 + size;
    ensure(end + 4 <= bytes.length && crc32(bytes.subarray(offset + 4, end)) === bytes.readUInt32BE(end),
      'PNG chunk is truncated or has a bad checksum');
    const data = bytes.subarray(offset + 8, end);
    offset = end + 4;
    if (chunks === 1) {
      ensure(type === 'IHDR' && size === 13, 'Missing PNG header');
      const width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      ensure(width >= 1 && width <= 1600 && height >= 1 && height <= 1000, 'Resize PNG to at most 1600 × 1000');
      ensure(data[8] === 8 && [2, 6].includes(data[9]) && data[10] === 0 && data[11] === 0 && data[12] === 0,
        'Use a non-interlaced 8-bit RGB or RGBA PNG');
      stride = width * (data[9] === 2 ? 3 : 4) + 1;
    } else if (type === 'IDAT') {
      idat.push(data);
    } else if (type === 'IEND') {
      ensure(idat.length && size === 0 && offset === bytes.length, 'Invalid PNG terminator or extra data');
      const input = Buffer.concat(idat);
      let result;
      try {
        result = inflateSync(input, { maxOutputLength: stride * height, info: true });
      } catch {
        throw new Error('Invalid PNG raster or oversized decompressed data');
      }
      ensure(result.buffer.length === stride * height && result.engine.bytesWritten === input.length,
        'PNG raster length does not match dimensions');
      for (let row = 0; row < height; row++) {
        ensure(result.buffer[row * stride] <= 4, 'Invalid PNG scanline filter');
      }
      return;
    } else {
      ensure(!idat.length && ancillary.get(type) === size, 'Strip metadata, palettes and animation from preview.png');
      ancillary.delete(type);
    }
  }
  throw new Error('Missing PNG terminator');
}
