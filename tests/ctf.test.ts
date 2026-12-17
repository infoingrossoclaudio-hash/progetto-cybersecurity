import { describe, expect, it } from 'vitest';
import {
  caesarShift,
  crc32,
  injectPngTextChunks,
  isValidPng,
  readPngTextChunks,
} from '../src/ui/ctfPngBuilder';

// Minimal valid 1x1 transparent PNG (67 bytes)
const MINIMAL_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

describe('CTF PNG Metadata Builder & Crypto', () => {
  it('computes standard IEEE 802.3 CRC32 correctly', () => {
    const data = new TextEncoder().encode('123456789');
    expect(crc32(data)).toBe(0xcbf43926);
  });

  it('injects and reads PNG tEXt metadata chunks with valid IEND trailer', () => {
    expect(isValidPng(MINIMAL_PNG)).toBe(true);
    const flag = 'BREACH{EXIF_D4T4_L34K_419}';
    const encoded = btoa(caesarShift(flag, 3));

    const out = injectPngTextChunks(MINIMAL_PNG, [
      { keyword: 'Department', text: 'Radiologia' },
      { keyword: 'Comment', text: encoded },
    ]);

    expect(isValidPng(out)).toBe(true);
    // Ends with IEND chunk
    expect(Array.from(out.slice(-12))).toEqual([
      0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
    ]);

    const chunks = readPngTextChunks(out);
    expect(chunks).toEqual([
      { keyword: 'Department', text: 'Radiologia' },
      { keyword: 'Comment', text: encoded },
    ]);

    // Roundtrip Base64 -> Cesare(-3) -> original flag
    const decoded = caesarShift(atob(chunks[1].text), -3);
    expect(decoded).toBe(flag);
  });
});
