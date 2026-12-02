import { describe, expect, it } from "vitest";
import { readTextFile } from "./read-text-file";

describe("readTextFile", () => {
  it("reads UTF-8 files", async () => {
    expect(await readTextFile(new Blob(["Descrição;Valor"]))).toBe("Descrição;Valor");
  });

  it("falls back to Windows-1252 for legacy bank exports", async () => {
    // "Descrição" in Windows-1252: ç = 0xE7, ã = 0xE3
    const bytes = new Uint8Array([0x44, 0x65, 0x73, 0x63, 0x72, 0x69, 0xe7, 0xe3, 0x6f]);
    expect(await readTextFile(new Blob([bytes]))).toBe("Descrição");
  });
});
