import { describe, expect, it } from "vitest";
import { decodeText, joinHyphenation, MAX_FILE_BYTES, readFileText } from "./readText";

const bytes = (...values: number[]) => new Uint8Array(values);

describe("text encoding", () => {
  it("reads UTF-8", () => {
    expect(decodeText(new TextEncoder().encode("Größe"))).toBe("Größe");
  });

  it("reads Windows-1252, as older German files use it", () => {
    expect(decodeText(bytes(0x47, 0x72, 0xf6, 0xdf, 0x65))).toBe("Größe");
  });

  it("reads UTF-16 with a byte order mark", () => {
    expect(decodeText(bytes(0xff, 0xfe, 0xe4, 0x00))).toBe("ä");
  });

  it("rejects a binary file instead of comparing garbage", async () => {
    const zip = new File([bytes(0x50, 0x4b, 0x03, 0x04, 0x00)], "brief.docx");
    await expect(readFileText(zip)).rejects.toMatchObject({ problem: "not-text" });
  });

  it("rejects a file beyond the size limit before reading it", async () => {
    const huge = { size: MAX_FILE_BYTES + 1 } as File;
    await expect(readFileText(huge)).rejects.toMatchObject({ problem: "too-large" });
  });
});

describe("hyphenation at a PDF line end", () => {
  it("joins a divided word", () => {
    expect(joinHyphenation("Kündigungs-\nfrist")).toBe("Kündigungsfrist");
  });

  it("keeps real hyphens", () => {
    expect(joinHyphenation("Vor-\nund Nachname")).toBe("Vor-\nund Nachname");
    expect(joinHyphenation("Schleswig-\nHolstein")).toBe("Schleswig-\nHolstein");
  });
});
