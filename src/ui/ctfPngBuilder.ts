/**
 * Helper puro client-side per generare file PNG validi con chunk tEXt (metadati)
 * conformi allo standard PNG (CRC32 IEEE 802.3) e per estrarli in sola lettura.
 * Usato nella CTF 2 ("Database Violato & Metadati Foto").
 */

const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function encodeLatin1(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i += 1) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function decodeLatin1(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function writeUint32BE(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = (value >>> 24) & 0xff;
  buf[offset + 1] = (value >>> 16) & 0xff;
  buf[offset + 2] = (value >>> 8) & 0xff;
  buf[offset + 3] = value & 0xff;
}

function readUint32BE(buf: Uint8Array, offset: number): number {
  return (
    ((buf[offset] << 24) |
      (buf[offset + 1] << 16) |
      (buf[offset + 2] << 8) |
      buf[offset + 3]) >>>
    0
  );
}

export interface PngTextChunk {
  keyword: string;
  text: string;
}

export function isValidPng(bytes: Uint8Array): boolean {
  if (bytes.length < 24) return false;
  for (let i = 0; i < PNG_SIGNATURE.length; i += 1) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

function buildTextChunk(keyword: string, text: string): Uint8Array {
  const typeBytes = encodeLatin1('tEXt');
  const kwBytes = encodeLatin1(keyword);
  const txtBytes = encodeLatin1(text);
  const dataLen = kwBytes.length + 1 + txtBytes.length;

  const chunk = new Uint8Array(12 + dataLen);
  writeUint32BE(chunk, 0, dataLen);
  chunk.set(typeBytes, 4);
  chunk.set(kwBytes, 8);
  chunk[8 + kwBytes.length] = 0; // null separator per specifica PNG tEXt
  chunk.set(txtBytes, 9 + kwBytes.length);

  const crcInput = chunk.subarray(4, 8 + dataLen);
  writeUint32BE(chunk, 8 + dataLen, crc32(crcInput));
  return chunk;
}

/**
 * Inietta uno o più chunk PNG tEXt validi immediatamente prima del chunk IEND.
 */
export function injectPngTextChunks(pngBytes: Uint8Array, chunks: PngTextChunk[]): Uint8Array {
  if (!isValidPng(pngBytes)) {
    throw new Error('Dati PNG non validi');
  }
  const extraChunks = chunks.map((c) => buildTextChunk(c.keyword, c.text));
  const extraLen = extraChunks.reduce((acc, c) => acc + c.length, 0);

  // Trova l'offset del chunk IEND
  let offset = 8;
  let iendOffset = pngBytes.length;
  while (offset + 12 <= pngBytes.length) {
    const len = readUint32BE(pngBytes, offset);
    const type = decodeLatin1(pngBytes.subarray(offset + 4, offset + 8));
    if (type === 'IEND') {
      iendOffset = offset;
      break;
    }
    offset += 12 + len;
  }

  const out = new Uint8Array(pngBytes.length + extraLen);
  out.set(pngBytes.subarray(0, iendOffset), 0);
  let cursor = iendOffset;
  for (const ch of extraChunks) {
    out.set(ch, cursor);
    cursor += ch.length;
  }
  out.set(pngBytes.subarray(iendOffset), cursor);
  return out;
}

/**
 * Estrae tutti i chunk PNG tEXt presenti in un file PNG (equivalente leggero di exiftool/strings).
 */
export function readPngTextChunks(pngBytes: Uint8Array): PngTextChunk[] {
  if (!isValidPng(pngBytes)) return [];
  const results: PngTextChunk[] = [];
  let offset = 8;
  while (offset + 12 <= pngBytes.length) {
    const len = readUint32BE(pngBytes, offset);
    const type = decodeLatin1(pngBytes.subarray(offset + 4, offset + 8));
    const dataStart = offset + 8;
    const dataEnd = dataStart + len;
    if (dataEnd + 4 > pngBytes.length) break;

    if (type === 'tEXt') {
      const payload = pngBytes.subarray(dataStart, dataEnd);
      const sep = payload.indexOf(0);
      if (sep > 0) {
        results.push({
          keyword: decodeLatin1(payload.subarray(0, sep)),
          text: decodeLatin1(payload.subarray(sep + 1)),
        });
      }
    }
    if (type === 'IEND') break;
    offset = dataEnd + 4;
  }
  return results;
}

/** Cifrario di Cesare sulle lettere A-Z / a-z (mantiene numeri, underscore e graffe). */
export function caesarShift(input: string, shift: number): string {
  const norm = ((shift % 26) + 26) % 26;
  let out = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (code >= 65 && code <= 90) {
      out += String.fromCharCode(((code - 65 + norm) % 26) + 65);
    } else if (code >= 97 && code <= 122) {
      out += String.fromCharCode(((code - 97 + norm) % 26) + 97);
    } else {
      out += input[i];
    }
  }
  return out;
}

export interface ClinicScanPngSpec {
  code: string;
  patientCode: string;
  department: string;
  date: string;
  scanLabel: string;
  variant: 'thorax' | 'cardio' | 'cranial' | 'ortho' | 'badge';
  metadata: PngTextChunk[];
}

/**
 * Disegna un'immagine clinica PNG realistica su Canvas e inietta i chunk tEXt.
 */
export async function generateClinicRadiologyPng(spec: ClinicScanPngSpec): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D non disponibile');
  }

  // Sfondo radiografico scuro
  ctx.fillStyle = '#090e16';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Griglia tecnica di calibrazione
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Cornice DICOM / Referto
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, canvas.width - 32, canvas.height - 32);

  // Disegno stilizzato centrale della scansione
  ctx.save();
  ctx.translate(320, 215);
  const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, 130);
  grad.addColorStop(0, 'rgba(226, 232, 240, 0.34)');
  grad.addColorStop(0.55, 'rgba(148, 163, 184, 0.14)');
  grad.addColorStop(1, 'rgba(9, 14, 22, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 130, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 2;
  if (spec.variant === 'thorax') {
    // Silhouette costole stilizzata
    ctx.beginPath();
    ctx.moveTo(0, -95);
    ctx.lineTo(0, 95);
    ctx.stroke();
    for (let i = -3; i <= 3; i += 1) {
      const y = i * 24;
      const rx = 86 - Math.abs(i) * 10;
      ctx.beginPath();
      ctx.ellipse(-34, y, rx * 0.55, 11, -0.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(34, y, rx * 0.55, 11, 0.18, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (spec.variant === 'cardio') {
    // Tracciato ECG
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const pts = [-220, -140, -120, -105, -90, -70, -20, 10, 30, 45, 65, 110, 150, 220];
    const ys = [0, 0, -12, 16, -78, 36, 0, 0, -16, 18, -64, 28, 0, 0];
    ctx.moveTo(pts[0], ys[0]);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i], ys[i]);
    }
    ctx.stroke();
  } else if (spec.variant === 'cranial') {
    ctx.beginPath();
    ctx.ellipse(0, 0, 74, 92, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 4, 56, 72, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -72);
    ctx.lineTo(0, 76);
    ctx.stroke();
  } else if (spec.variant === 'ortho') {
    ctx.beginPath();
    ctx.roundRect(-22, -92, 44, 184, 18);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -56, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 56, 26, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#60a5fa';
    ctx.strokeRect(-110, -68, 220, 136);
    ctx.beginPath();
    ctx.arc(-56, -8, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.fillRect(-10, -28, 96, 10);
    ctx.fillRect(-10, -8, 76, 10);
    ctx.fillRect(-10, 14, 88, 10);
  }
  ctx.restore();

  // Header DICOM overlay
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(`CLINICA SANTA VENERA // ${spec.department.toUpperCase()}`, 32, 46);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px monospace';
  ctx.fillText(`REF: ${spec.code}   PAZIENTE: ${spec.patientCode}`, 32, 68);
  ctx.fillText(`DATA ACQUISIZIONE: ${spec.date}`, 32, 86);
  ctx.fillText(`MODULO: ${spec.scanLabel}`, 32, 378);
  ctx.fillText('DICOM-EXPORT v2.4 · ARCHIVIO INTERNO', 360, 378);

  // Converti canvas -> PNG Uint8Array -> inietta chunk tEXt validi
  const baseBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Generazione PNG fallita'));
    }, 'image/png');
  });
  const raw = new Uint8Array(await baseBlob.arrayBuffer());
  const withMeta = injectPngTextChunks(raw, spec.metadata);
  const copy = new Uint8Array(withMeta.byteLength);
  copy.set(withMeta);
  return new Blob([copy.buffer], { type: 'image/png' });
}
