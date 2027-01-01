import { describe, expect, test } from "bun:test";
import { detectFileFormat } from "../../src/server/file-format.ts";

const encoder = new TextEncoder();

describe("detectFileFormat (Plan CID 2.3.2)", () => {
  test("reconoce PDF, JPEG, PNG y WebP por sus primeros bytes", () => {
    const pdf = encoder.encode("%PDF-1.4\n%...");
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, // RIFF
      0x24, 0x00, 0x00, 0x00,
      0x57, 0x45, 0x42, 0x50, // WEBP
      0x56, 0x50, 0x38, 0x20,
    ]);

    expect(detectFileFormat(pdf)).toBe("application/pdf");
    expect(detectFileFormat(jpeg)).toBe("image/jpeg");
    expect(detectFileFormat(png)).toBe("image/png");
    expect(detectFileFormat(webp)).toBe("image/webp");
  });

  test("devuelve null con texto renombrado a .pdf, archivo vacío, firmas cortas y RIFF que no es WebP", () => {
    const fakePdfText = encoder.encode("Hola, soy un archivo de texto con extensión .pdf");
    const empty = new Uint8Array([]);
    const shortPdf = encoder.encode("%PDF");
    const shortJpeg = new Uint8Array([0xff, 0xd8]);
    const shortPng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a]);
    const shortWebp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42,
    ]);
    const riffWave = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, // RIFF
      0x24, 0x00, 0x00, 0x00,
      0x57, 0x41, 0x56, 0x45, // WAVE
    ]);

    expect(detectFileFormat(fakePdfText)).toBeNull();
    expect(detectFileFormat(empty)).toBeNull();
    expect(detectFileFormat(shortPdf)).toBeNull();
    expect(detectFileFormat(shortJpeg)).toBeNull();
    expect(detectFileFormat(shortPng)).toBeNull();
    expect(detectFileFormat(shortWebp)).toBeNull();
    expect(detectFileFormat(riffWave)).toBeNull();
  });
});
