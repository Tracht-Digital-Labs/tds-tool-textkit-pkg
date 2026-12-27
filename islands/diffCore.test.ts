import { describe, expect, it } from "vitest";
import { compareFlow, compareLines, compareWords, hasDifferences, isTooLong, MAX_CHARS, type Segment } from "./diffCore";

const exact = { ignoreCase: false, ignoreWhitespace: false };
const oldText = (segments: Segment[]) => segments.map((s) => s.old).join("");
const newText = (segments: Segment[]) => segments.map((s) => s.new).join("");
const kinds = (a: string, b: string) => compareLines(a, b, exact).rows.map((r) => r.kind);

describe("lines", () => {
  it("reports no difference for equal texts, whatever the line ending", () => {
    expect(hasDifferences(compareLines("a\r\nb\r\n", "a\nb", exact))).toBe(false);
  });

  it("handles an empty side", () => {
    expect(kinds("", "a\nb")).toEqual(["ins", "ins"]);
    expect(kinds("a\nb", "")).toEqual(["del", "del"]);
    expect(kinds("", "")).toEqual([]);
  });

  it("marks only the inserted line, not the ones after it", () => {
    expect(kinds("a\nb\nc", "a\nneu\nb\nc")).toEqual(["same", "ins", "same", "same"]);
  });

  it("pairs an edited line with its successor even when a line was added above it", () => {
    const { rows } = compareLines("Miete 500 Euro im Monat", "Ganz anderer Satz\nMiete 550 Euro im Monat", exact);
    expect(rows.map((r) => r.kind)).toEqual(["ins", "changed"]);
    expect(rows[1]).toMatchObject({ oldNo: 1, newNo: 2 });
  });

  it("does not pair lines without common words", () => {
    expect(kinds("Apfel Birne", "Schraube Mutter")).toEqual(["del", "ins"]);
  });

  it("numbers rows by their line in each text", () => {
    const { rows } = compareLines("a\nweg\nb", "a\nb\nneu", exact);
    expect(rows.map((r) => [r.oldNo, r.newNo])).toEqual([[1, 1], [2, undefined], [3, 2], [undefined, 3]]);
  });

  it("applies the ignore options", () => {
    expect(hasDifferences(compareLines("  Hallo  Welt", "hallo welt", exact))).toBe(true);
    expect(hasDifferences(compareLines("  Hallo  Welt", "hallo welt", { ignoreCase: true, ignoreWhitespace: true }))).toBe(false);
  });
});

describe("words", () => {
  it("marks exactly the changed word, umlauts included", () => {
    expect(compareWords("Kündigung zum Monatsende möglich", "Kündigung zum Jahresende möglich", exact).segments).toEqual([
      { kind: "same", old: "Kündigung zum ", new: "Kündigung zum " },
      { kind: "del", old: "Monatsende", new: "" },
      { kind: "ins", old: "", new: "Jahresende" },
      { kind: "same", old: " möglich", new: " möglich" },
    ]);
  });

  it("joins a rewritten passage instead of cutting it at each space", () => {
    expect(compareWords("a rot blau z", "a grün gelb z", exact).segments.filter((s) => s.kind !== "same")).toHaveLength(2);
  });
});

describe("flow", () => {
  it("ignores moved line breaks, which is what a PDF needs", () => {
    const result = compareFlow("eins zwei\ndrei vier\nfünf", "eins neu zwei drei\nvier fünf", exact);
    expect(result).toMatchObject({ places: 1, wordsAdded: 1, wordsRemoved: 0 });
  });

  it("counts a replacement as one place", () => {
    expect(compareFlow("Frist 14 Tage", "Frist 30 Tage", exact)).toMatchObject({ places: 1, wordsAdded: 1, wordsRemoved: 1 });
  });
});

describe("correctness on random input", () => {
  // Small alphabet: many repeated tokens is where a wrong backtrack shows.
  let seed = 7;
  const next = (max: number) => (seed = (seed * 48271) % 2147483647) % max;
  const text = (separator: string) => Array.from({ length: next(30) }, () => "abcd"[next(4)]).join(separator);
  const lcs = (a: string[], b: string[]) => {
    const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--)
      for (let j = b.length - 1; j >= 0; j--)
        t[i]![j] = a[i] === b[j] ? 1 + t[i + 1]![j + 1]! : Math.max(t[i + 1]![j]!, t[i]![j + 1]!);
    return t[0]![0]!;
  };

  it("rebuilds both texts from the result", () => {
    for (let run = 0; run < 500; run++) {
      const [a, b] = [text(" "), text(" ")];
      const { segments } = compareFlow(a, b, exact);
      expect(oldText(segments)).toBe(a);
      expect(newText(segments)).toBe(b);
    }
  });

  it("keeps the largest possible number of lines", () => {
    for (let run = 0; run < 500; run++) {
      const [a, b] = [text("\n"), text("\n")];
      const same = kinds(a, b).filter((k) => k === "same").length;
      expect(same).toBe(lcs(a ? a.split("\n") : [], b ? b.split("\n") : []));
    }
  });
});

describe("limits", () => {
  it("falls back to one replaced block for long unrelated texts and says so", () => {
    const many = (prefix: string) => Array.from({ length: 6000 }, (_, i) => `${prefix}${i}`).join(" ");
    const [a, b] = [many("a"), many("b")];
    const result = compareFlow(`Anfang ${a} Ende`, `Anfang ${b} Ende`, exact);
    expect(result.coarse).toBe(true);
    expect(oldText(result.segments)).toBe(`Anfang ${a} Ende`);
    expect(newText(result.segments)).toBe(`Anfang ${b} Ende`);
  });

  it("says so for a single very long line as well", () => {
    const line = (prefix: string) => Array.from({ length: 6000 }, (_, i) => `gleich ${prefix}${i}`).join(" ");
    expect(compareLines(line("a"), line("b"), exact).coarse).toBe(true);
  });

  it("refuses a text beyond the size limit", () => {
    expect(isTooLong("a".repeat(MAX_CHARS))).toBe(false);
    expect(isTooLong("a".repeat(MAX_CHARS + 1))).toBe(true);
  });
});
