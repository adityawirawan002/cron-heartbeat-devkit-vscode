#!/usr/bin/env node
"use strict";

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, "..", "media", "icon.png");

const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRgba(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    sig,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", idat),
    pngChunk("IEND", Buffer.alloc(0))
  ]);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mix(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function sdRoundedRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  const out = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const ins = Math.min(Math.max(qx, qy), 0);
  return out + ins - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay || 1;
  const h = clamp01((pax * bax + pay * bay) / denom);
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function sdPolyline(px, py, pts) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = sdSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (seg < d) d = seg;
  }
  return d;
}

function blendPixel(dst, r, g, b, a) {
  const alpha = clamp01(a);
  dst[0] = mix(dst[0], r, alpha);
  dst[1] = mix(dst[1], g, alpha);
  dst[2] = mix(dst[2], b, alpha);
  dst[3] = Math.max(dst[3], alpha);
}

function renderIcon(size = 128) {
  const rgba = Buffer.alloc(size * size * 4);
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Heartbeat ECG polyline across lower-center of dial
  const pulsePts = [
    [24, 72],
    [42, 72],
    [49, 55],
    [58, 86],
    [68, 46],
    [77, 79],
    [84, 72],
    [104, 72]
  ];

  // Cardinal clock ticks (12, 3, 6, 9)
  const ticks = [
    [64, 24, 64, 31],
    [104, 64, 97, 64],
    [64, 104, 64, 97],
    [24, 64, 31, 64]
  ];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;

      // Outer rounded-square badge
      const dTile = sdRoundedRect(px, py, cx, cy, 58, 58, 22);
      const tileMask = 1 - smoothstep(-0.8, 0.8, dTile);
      if (tileMask <= 0.001) {
        continue;
      }

      // Dark-slate background gradient
      const gradT = clamp01((px * 0.45 + py * 0.85) / (size * 1.25));
      const col = [
        mix(11, 23, gradT),
        mix(19, 37, gradT),
        mix(32, 61, gradT),
        1
      ];

      // Subtle top-left sky glow & bottom-right amber glow
      const skyGlow = Math.exp(-((px - 42) ** 2 + (py - 36) ** 2) / (2 * 38 * 38));
      blendPixel(col, 56, 189, 248, skyGlow * 0.22);
      const amberGlow = Math.exp(-((px - 88) ** 2 + (py - 84) ** 2) / (2 * 36 * 36));
      blendPixel(col, 245, 158, 11, amberGlow * 0.16);

      // Subtle inner dark clock dial fill
      const distCenter = Math.hypot(px - cx, py - cy);
      const dialFillMask = 1 - smoothstep(42.5, 44.0, distCenter);
      blendPixel(col, 9, 15, 28, dialFillMask * 0.58);

      // Outer tile rim highlight
      const dRim = Math.abs(dTile + 1.2) - 1.1;
      const rimMask = 1 - smoothstep(-0.6, 0.7, dRim);
      blendPixel(col, 56, 189, 248, rimMask * 0.34);

      // Clock outer ring (sky-blue gradient ring)
      const dRing = Math.abs(distCenter - 44.5) - 3.3;
      const ringGlow = Math.exp(-(Math.max(dRing, 0) ** 2) / 14);
      blendPixel(col, 56, 189, 248, ringGlow * 0.32);
      const ringMask = 1 - smoothstep(-0.7, 0.7, dRing);
      const ringT = clamp01((px - 20) / 88);
      blendPixel(
        col,
        mix(56, 125, ringT),
        mix(189, 211, ringT),
        mix(248, 252, ringT),
        ringMask
      );

      // Cardinal ticks
      let dTicks = Infinity;
      for (const [ax, ay, bx, by] of ticks) {
        const d = sdSegment(px, py, ax, ay, bx, by) - 1.5;
        if (d < dTicks) dTicks = d;
      }
      const tickMask = 1 - smoothstep(-0.6, 0.6, dTicks);
      blendPixel(col, 148, 163, 184, tickMask * 0.85);

      // Clock hands (12:00 vertical + 2:00 angled, upper half above pulse)
      const dHand1 = sdSegment(px, py, 64, 52, 64, 34) - 2.3;
      const dHand2 = sdSegment(px, py, 64, 52, 79, 43) - 2.1;
      const dHands = Math.min(dHand1, dHand2);
      const handMask = 1 - smoothstep(-0.7, 0.7, dHands);
      blendPixel(col, 224, 242, 254, handMask * 0.95);

      // Clock center hub
      const dHub = Math.hypot(px - 64, py - 52) - 3.6;
      const hubMask = 1 - smoothstep(-0.6, 0.6, dHub);
      blendPixel(col, 56, 189, 248, hubMask);

      // Heartbeat ECG pulse line (amber glow + bright gold-amber core)
      const dPulse = sdPolyline(px, py, pulsePts) - 3.1;
      const pulseGlow = Math.exp(-(Math.max(dPulse, 0) ** 2) / 18);
      blendPixel(col, 245, 158, 11, pulseGlow * 0.55);
      const pulseMask = 1 - smoothstep(-0.7, 0.7, dPulse);
      const pulseT = clamp01((px - 24) / 80);
      blendPixel(
        col,
        mix(245, 251, pulseT),
        mix(158, 191, pulseT),
        mix(11, 36, pulseT),
        pulseMask
      );

      // Bright beacon dot at pulse tip
      const dDot = Math.hypot(px - 104, py - 72) - 4.4;
      const dotGlow = Math.exp(-(Math.max(dDot, 0) ** 2) / 14);
      blendPixel(col, 251, 191, 36, dotGlow * 0.6);
      const dotMask = 1 - smoothstep(-0.6, 0.6, dDot);
      blendPixel(col, 254, 243, 199, dotMask);

      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(clamp01(col[0] / 255) * 255);
      rgba[idx + 1] = Math.round(clamp01(col[1] / 255) * 255);
      rgba[idx + 2] = Math.round(clamp01(col[2] / 255) * 255);
      rgba[idx + 3] = Math.round(clamp01(tileMask) * 255);
    }
  }

  return encodePngRgba(size, size, rgba);
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
const png = renderIcon(128);
fs.writeFileSync(OUT_PATH, png);
console.log(JSON.stringify({ ok: true, path: OUT_PATH, bytes: png.length }, null, 2));
