import { describe, expect, it } from 'vitest';
import { sha256Hex, unpackPayload, verifyStretchedHash } from '../src/ui/ctfCrypto';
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

  it('injects and reads PNG tEXt metadata chunks with ROT13 payload and valid IEND trailer', () => {
    expect(isValidPng(MINIMAL_PNG)).toBe(true);
    const sample = 'clinica_santa_venera';
    const encoded = caesarShift(sample, 13);
    expect(encoded).toBe('pyvavpn_fnagn_iraren');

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

    // Roundtrip ROT13 -> original string
    const decoded = caesarShift(chunks[1].text, 13);
    expect(decoded).toBe(sample);
  });

  it('computes FIPS 180-4 SHA-256 and verifies stretched digests and packed payloads', () => {
    // NIST SHA-256 test vector for "abc"
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );

    // Stretched salted digest check (1000 rounds)
    const testDigest = 'c24b1f1133190622355e168ff7b7e25000e0b297674539fbb11540d709588952';
    expect(verifyStretchedHash('unit_salt', 'demo_secret_value', testDigest)).toBe(true);
    expect(verifyStretchedHash('unit_salt', 'wrong_value', testDigest)).toBe(false);

    // Runtime XOR payload unpacker
    expect(unpackPayload([34, 52, 52, 51, 9], 0x4a)).toBe('hello');
  });
});
