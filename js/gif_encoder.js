/**
 * Pure-JS GIF89a Animated Encoder (Zero External Dependencies)
 *
 * Uses a fast median-cut / popularity-assisted 256-color Global Color Table
 * seeded with the first frame + 5-5-5 RGB lookup cache, and strict GIF89a LZW
 * compression with automatic table reset for universal browser/GitHub support.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.VintageGifEncoder = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class ByteStream {
    constructor(initialCapacity) {
      this.buf = new Uint8Array(initialCapacity || 65536);
      this.pos = 0;
    }

    _ensure(extra) {
      if (this.pos + extra <= this.buf.length) return;
      let nextLen = this.buf.length * 2;
      while (nextLen < this.pos + extra) nextLen *= 2;
      const next = new Uint8Array(nextLen);
      next.set(this.buf);
      this.buf = next;
    }

    writeByte(b) {
      this._ensure(1);
      this.buf[this.pos++] = b & 0xff;
    }

    writeShort(v) {
      this._ensure(2);
      this.buf[this.pos++] = v & 0xff;
      this.buf[this.pos++] = (v >> 8) & 0xff;
    }

    writeBytes(arr) {
      this._ensure(arr.length);
      this.buf.set(arr, this.pos);
      this.pos += arr.length;
    }

    writeAscii(str) {
      this._ensure(str.length);
      for (let i = 0; i < str.length; i++) {
        this.buf[this.pos++] = str.charCodeAt(i) & 0xff;
      }
    }

    toUint8Array() {
      return this.buf.subarray(0, this.pos);
    }
  }

  /**
   * Build a 256-entry RGB palette tailored to the parchment/engraving canvas
   * plus adaptive sampled colors from the initial RGBA buffer.
   */
  function buildPalette(rgba) {
    const palette = new Uint8Array(256 * 3);
    let count = 0;

    function pushColor(r, g, b) {
      if (count >= 256) return;
      palette[count * 3] = r;
      palette[count * 3 + 1] = g;
      palette[count * 3 + 2] = b;
      count++;
    }

    // 1. Anchor key engraving & parchment ramps so subtle tones never band
    const ramps = [
      // Parchment -> Iron-Gall ink ramp (40 shades)
      [247, 239, 224, 35, 29, 24, 40],
      // Parchment -> Vermilion (Auto-Forge) ramp (20 shades)
      [245, 234, 216, 143, 45, 30, 20],
      // Parchment -> Prussian Blue (Memory Vault) ramp (20 shades)
      [245, 234, 216, 31, 73, 89, 20],
      // Parchment -> Verdigris (Surveyor) ramp (20 shades)
      [245, 234, 216, 44, 89, 64, 20],
      // Parchment -> Burnished Brass (Monad Coupler) ramp (20 shades)
      [245, 234, 216, 146, 99, 28, 20],
      // Warm sepia topographic contour ramp (16 shades)
      [242, 230, 205, 130, 104, 68, 16]
    ];

    for (let rIdx = 0; rIdx < ramps.length; rIdx++) {
      const [r0, g0, b0, r1, g1, b1, steps] = ramps[rIdx];
      for (let i = 0; i < steps; i++) {
        const t = steps > 1 ? i / (steps - 1) : 0;
        pushColor(
          Math.round(r0 + (r1 - r0) * t),
          Math.round(g0 + (g1 - g0) * t),
          Math.round(b0 + (b1 - b0) * t)
        );
      }
    }

    // 2. Fill remaining slots with most frequent quantized 5-5-5 colors in frame
    const hist = new Uint32Array(32768);
    const totalPixels = rgba.length >> 2;
    const stride = Math.max(1, Math.floor(totalPixels / 45000));
    for (let p = 0; p < totalPixels; p += stride) {
      const i = p << 2;
      const key = ((rgba[i] >> 3) << 10) | ((rgba[i + 1] >> 3) << 5) | (rgba[i + 2] >> 3);
      hist[key]++;
    }

    const buckets = [];
    for (let key = 0; key < 32768; key++) {
      if (hist[key] > 0) buckets.push([hist[key], key]);
    }
    buckets.sort((a, b) => b[0] - a[0]);

    for (let i = 0; i < buckets.length && count < 256; i++) {
      const key = buckets[i][1];
      const r = ((key >> 10) & 31) * 8 + 4;
      const g = ((key >> 5) & 31) * 8 + 4;
      const b = (key & 31) * 8 + 4;
      // Avoid near-duplicates to preserve diversity
      let dup = false;
      for (let c = 0; c < count; c++) {
        const dr = palette[c * 3] - r;
        const dg = palette[c * 3 + 1] - g;
        const db = palette[c * 3 + 2] - b;
        if (dr * dr + dg * dg + db * db < 72) {
          dup = true;
          break;
        }
      }
      if (!dup) pushColor(r, g, b);
    }

    while (count < 256) {
      pushColor(240, 232, 214);
    }

    return palette;
  }

  function buildLookupTable(palette) {
    const lut = new Uint8Array(32768);
    lut.fill(255);
    return {
      lookup(r, g, b) {
        const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        const cached = lut[key];
        if (cached !== 255) return cached;

        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < 256; i++) {
          const dr = r - palette[i * 3];
          const dg = g - palette[i * 3 + 1];
          const db = b - palette[i * 3 + 2];
          // Perceptual weighted distance
          const d = dr * dr * 2 + dg * dg * 4 + db * db;
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
            if (d === 0) break;
          }
        }
        lut[key] = bestIdx;
        return bestIdx;
      }
    };
  }

  /**
   * Standard GIF LZW encoder for minCodeSize = 8 (256 colors).
   */
  function writeLzwData(stream, indices) {
    const minCodeSize = 8;
    stream.writeByte(minCodeSize);

    const clearCode = 1 << minCodeSize; // 256
    const eoiCode = clearCode + 1;      // 257

    // Hash table for fast (prefix, suffix) -> code lookup
    const TABLE_SIZE = 5003;
    const keys = new Int32Array(TABLE_SIZE);
    const vals = new Int16Array(TABLE_SIZE);
    keys.fill(-1);

    let nextCode = eoiCode + 1;
    let codeSize = minCodeSize + 1;

    const subBlock = new Uint8Array(256);
    let subLen = 0;
    let bitBuf = 0;
    let bitCount = 0;

    function flushSubBlock() {
      if (subLen === 0) return;
      stream.writeByte(subLen);
      stream.writeBytes(subBlock.subarray(0, subLen));
      subLen = 0;
    }

    function emitCode(code) {
      bitBuf |= code << bitCount;
      bitCount += codeSize;
      while (bitCount >= 8) {
        subBlock[subLen++] = bitBuf & 0xff;
        if (subLen === 255) flushSubBlock();
        bitBuf >>= 8;
        bitCount -= 8;
      }
    }

    function resetTable() {
      keys.fill(-1);
      nextCode = eoiCode + 1;
      codeSize = minCodeSize + 1;
    }

    emitCode(clearCode);

    if (indices.length > 0) {
      let prefix = indices[0];
      for (let i = 1; i < indices.length; i++) {
        const k = indices[i];
        const key = (prefix << 8) | k;
        let h = ((key * 2654435761) >>> 0) % TABLE_SIZE;
        let found = -1;

        while (keys[h] !== -1) {
          if (keys[h] === key) {
            found = vals[h];
            break;
          }
          h++;
          if (h >= TABLE_SIZE) h = 0;
        }

        if (found !== -1) {
          prefix = found;
        } else {
          emitCode(prefix);
          if (nextCode < 4096) {
            keys[h] = key;
            vals[h] = nextCode++;
            if (nextCode > (1 << codeSize) && codeSize < 12) {
              codeSize++;
            }
          } else {
            emitCode(clearCode);
            resetTable();
          }
          prefix = k;
        }
      }
      emitCode(prefix);
    }

    emitCode(eoiCode);
    if (bitCount > 0) {
      subBlock[subLen++] = bitBuf & 0xff;
    }
    flushSubBlock();
    stream.writeByte(0x00); // Block terminator
  }

  class GifEncoder {
    constructor(width, height, delayCs) {
      this.width = width;
      this.height = height;
      this.delayCs = delayCs || 6; // centiseconds per frame (6 => ~16.6 fps)
      this.stream = new ByteStream(width * height * 2);
      this.started = false;
      this.palette = null;
      this.lut = null;
      this.indicesBuf = new Uint8Array(width * height);
    }

    _writeHeader(palette) {
      const s = this.stream;
      s.writeAscii('GIF89a');
      s.writeShort(this.width);
      s.writeShort(this.height);
      // Global Color Table Flag=1, Color Res=7, Sort=0, Size=7 (256 entries)
      s.writeByte(0xf7);
      s.writeByte(0x00); // Background index
      s.writeByte(0x00); // Pixel aspect ratio
      s.writeBytes(palette);

      // NETSCAPE2.0 Infinite Loop Application Extension
      s.writeBytes([
        0x21, 0xff, 0x0b,
        0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30,
        0x03, 0x01, 0x00, 0x00, 0x00
      ]);
    }

    addFrameRgba(rgba, customDelayCs) {
      if (!this.started) {
        this.palette = buildPalette(rgba);
        this.lut = buildLookupTable(this.palette);
        this._writeHeader(this.palette);
        this.started = true;
      }

      const pxCount = this.width * this.height;
      const out = this.indicesBuf;
      const lut = this.lut;
      for (let i = 0, p = 0; p < pxCount; p++, i += 4) {
        out[p] = lut.lookup(rgba[i], rgba[i + 1], rgba[i + 2]);
      }

      const s = this.stream;
      // Graphic Control Extension
      s.writeByte(0x21);
      s.writeByte(0xf9);
      s.writeByte(0x04);
      s.writeByte(0x04); // Disposal: do not dispose
      s.writeShort(customDelayCs != null ? customDelayCs : this.delayCs);
      s.writeByte(0x00); // Transparent index (unused)
      s.writeByte(0x00);

      // Image Descriptor
      s.writeByte(0x2c);
      s.writeShort(0);
      s.writeShort(0);
      s.writeShort(this.width);
      s.writeShort(this.height);
      s.writeByte(0x00); // No local color table, not interlaced

      writeLzwData(s, out);
    }

    finish() {
      this.stream.writeByte(0x3b); // GIF Trailer
      return this.stream.toUint8Array();
    }
  }

  return {
    GifEncoder: GifEncoder
  };
}));
