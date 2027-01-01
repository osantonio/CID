export type FileFormat =
  | "application/pdf"
  | "image/jpeg"
  | "image/png"
  | "image/webp";

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d] as const; // %PDF-
const JPEG_SIGNATURE = [0xff, 0xd8, 0xff] as const;
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46] as const; // RIFF
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50] as const; // WEBP

function matchesAt(
  bytes: Uint8Array,
  offset: number,
  signature: readonly number[],
): boolean {
  if (bytes.length < offset + signature.length) {
    return false;
  }
  for (let i = 0; i < signature.length; i++) {
    if (bytes[offset + i] !== signature[i]) {
      return false;
    }
  }
  return true;
}

/**
 * Reconoce PDF, JPEG, PNG o WebP inspeccionando únicamente los primeros bytes.
 * Devuelve null si el archivo está vacío, es demasiado corto o no corresponde a esos formatos.
 */
export function detectFileFormat(bytes: Uint8Array): FileFormat | null {
  if (matchesAt(bytes, 0, PDF_SIGNATURE)) {
    return "application/pdf";
  }
  if (matchesAt(bytes, 0, JPEG_SIGNATURE)) {
    return "image/jpeg";
  }
  if (matchesAt(bytes, 0, PNG_SIGNATURE)) {
    return "image/png";
  }
  if (matchesAt(bytes, 0, RIFF_SIGNATURE) && matchesAt(bytes, 8, WEBP_SIGNATURE)) {
    return "image/webp";
  }
  return null;
}
