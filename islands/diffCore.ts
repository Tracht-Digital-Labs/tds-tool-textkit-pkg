/**
 * The comparison itself: Myers' greedy diff (E. Myers, "An O(ND) Difference
 * Algorithm", 1986) over lines and words, written for this pack. No library
 * and no DOM, so every rule here is testable on plain strings.
 */

export interface CompareOptions {
  ignoreCase: boolean;
  ignoreWhitespace: boolean;
}

/**
 * A run of text. `old` and `new` differ in a `same` run only by what the
 * options ignore; a `del` run has no `new`, an `ins` run has no `old`.
 */
export interface Segment {
  kind: "same" | "del" | "ins";
  old: string;
  new: string;
}

export interface LineRow {
  kind: "same" | "changed" | "del" | "ins";
  oldNo?: number;
  newNo?: number;
  segments: Segment[];
  /** The line was marked as replaced as a whole. */
  coarse?: boolean;
}

export interface LineResult {
  mode: "lines";
  rows: LineRow[];
  changed: number;
  added: number;
  removed: number;
  /** The texts differ so much that a block was marked as replaced as a whole. */
  coarse: boolean;
}

export interface FlowResult {
  mode: "flow";
  segments: Segment[];
  /** Separate places in the text, a replacement counting once. */
  places: number;
  wordsAdded: number;
  wordsRemoved: number;
  coarse: boolean;
}

export type CompareResult = LineResult | FlowResult;

/** Per side. Beyond this the result is too long to render in one page. */
export const MAX_CHARS = 500_000;
export const MAX_LINES = 20_000;

/** Edits before the search gives up. Its memory grows with the square: about 100 MB here. */
const MAX_EDITS = 5_000;
/** Largest replaced block (old × new lines) whose lines are matched by similarity. */
const MAX_PAIRING_CELLS = 10_000;
/** Share of common words from which two lines count as one edited line. */
const MIN_SIMILARITY = 0.4;

const TOKEN = /[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu;
const HAS_WORD = /[\p{L}\p{N}]/u;

type Op = "same" | "del" | "ins";

/** The edit script from `a` to `b`, or `null` beyond `MAX_EDITS`. */
function myers(a: Int32Array, b: Int32Array): Op[] | null {
  const n = a.length;
  const m = b.length;
  const limit = Math.min(n + m, MAX_EDITS);
  const v = new Int32Array(2 * limit + 3);
  const mid = limit + 1;
  const goesDown = (k: number, d: number, row: (k: number) => number) =>
    k === -d || (k !== d && row(k - 1) < row(k + 1));

  // trace[d] holds the furthest x of every diagonal BEFORE round d.
  const trace: Int32Array[] = [];
  let edits = -1;
  for (let d = 0; d <= limit && edits < 0; d++) {
    trace.push(v.slice(mid - d - 1, mid + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = goesDown(k, d, (i) => v[mid + i]!) ? v[mid + k + 1]! : v[mid + k - 1]! + 1;
      while (x < n && x - k < m && a[x] === b[x - k]) x++;
      v[mid + k] = x;
      if (x >= n && x - k >= m) {
        edits = d;
        break;
      }
    }
  }
  if (edits < 0) return null;

  const ops: Op[] = [];
  let x = n;
  let y = m;
  for (let d = edits; d > 0; d--) {
    const before = trace[d]!;
    const at = (k: number) => before[k + d + 1]!;
    const k = x - y;
    const down = goesDown(k, d, at);
    const prevX = at(down ? k + 1 : k - 1);
    const prevY = prevX - (down ? k + 1 : k - 1);
    const startX = down ? prevX : prevX + 1;
    for (; x > startX; x--, y--) ops.push("same");
    ops.push(down ? "ins" : "del");
    x = prevX;
    y = prevY;
  }
  for (; x > 0; x--) ops.push("same");
  return ops.reverse();
}

/** Edit script over string keys. Equal ends are cut off before the search. */
function diffKeys(a: string[], b: string[]): { ops: Op[]; coarse: boolean } {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;

  const ids = new Map<string, number>();
  const intern = (keys: string[]) =>
    Int32Array.from(keys.slice(start, keys.length - end), (key) => {
      const known = ids.get(key);
      if (known !== undefined) return known;
      ids.set(key, ids.size);
      return ids.size - 1;
    });
  const midA = intern(a);
  const midB = intern(b);
  const found = myers(midA, midB);
  const same = (count: number) => new Array<Op>(count).fill("same");
  const middle = found ?? [...new Array<Op>(midA.length).fill("del"), ...new Array<Op>(midB.length).fill("ins")];
  return { ops: [...same(start), ...middle, ...same(end)], coarse: found === null };
}

const fold = (text: string, options: CompareOptions) => (options.ignoreCase ? text.toLowerCase() : text);

function lineKey(line: string, options: CompareOptions): string {
  return fold(options.ignoreWhitespace ? line.replace(/\s+/g, " ").trim() : line, options);
}

/** Collects runs; deletions of one place always precede its insertions. */
function toSegments(a: string[], b: string[], ops: Op[]): Segment[] {
  const out: Segment[] = [];
  let same = { old: "", new: "" };
  let del = "";
  let ins = "";
  const flushSame = () => {
    if (same.old || same.new) out.push({ kind: "same", ...same });
    same = { old: "", new: "" };
  };
  const flushChange = () => {
    if (del) out.push({ kind: "del", old: del, new: "" });
    if (ins) out.push({ kind: "ins", old: "", new: ins });
    del = "";
    ins = "";
  };
  let i = 0;
  let j = 0;
  for (const op of ops) {
    if (op === "same") {
      flushChange();
      same.old += a[i++]!;
      same.new += b[j++]!;
    } else {
      flushSame();
      if (op === "del") del += a[i++]!;
      else ins += b[j++]!;
    }
  }
  flushSame();
  flushChange();
  return out;
}

/**
 * A space or comma that two rewritten passages happen to share would cut one
 * change into many. Such a run between two REPLACEMENTS joins them.
 */
function joinAcrossPunctuation(segments: Segment[]): Segment[] {
  const replacedAt = (i: number) => segments[i]?.kind === "del" && segments[i + 1]?.kind === "ins";
  const out: Segment[] = [];
  let i = 0;
  while (i < segments.length) {
    if (!replacedAt(i)) {
      out.push(segments[i++]!);
      continue;
    }
    let old = segments[i]!.old;
    let next = segments[i + 1]!.new;
    i += 2;
    while (segments[i]?.kind === "same" && !HAS_WORD.test(segments[i]!.old) && replacedAt(i + 1)) {
      old += segments[i]!.old + segments[i + 1]!.old;
      next += segments[i]!.new + segments[i + 2]!.new;
      i += 3;
    }
    out.push({ kind: "del", old, new: "" }, { kind: "ins", old: "", new: next });
  }
  return out;
}

/** Word-level difference within one line. */
export function compareWords(a: string, b: string, options: CompareOptions): { segments: Segment[]; coarse: boolean } {
  const tokensA = a.match(TOKEN) ?? [];
  const tokensB = b.match(TOKEN) ?? [];
  const key = (token: string) => (options.ignoreWhitespace && /^\s/.test(token) ? " " : fold(token, options));
  const { ops, coarse } = diffKeys(tokensA.map(key), tokensB.map(key));
  return { segments: joinAcrossPunctuation(toSegments(tokensA, tokensB, ops)), coarse };
}

const words = (line: string, options: CompareOptions) => fold(line, options).match(/[\p{L}\p{N}_]+/gu) ?? [];

/** Dice coefficient over the words of two lines, 0 to 1. */
function similarity(a: string[], b: string[]): number {
  if (a.length + b.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const word of a) counts.set(word, (counts.get(word) ?? 0) + 1);
  let common = 0;
  for (const word of b) {
    const left = counts.get(word) ?? 0;
    if (left > 0) {
      common++;
      counts.set(word, left - 1);
    }
  }
  return (2 * common) / (a.length + b.length);
}

/**
 * Which old line of a replaced block became which new line: the in-order
 * matching with the highest total similarity. Without it, one inserted line
 * at the top of the block would pair every following line with its neighbour.
 */
function pairLines(a: string[], b: string[], options: CompareOptions): [number, number][] {
  if (a.length * b.length > MAX_PAIRING_CELLS) return [];
  const wordsA = a.map((line) => words(line, options));
  const wordsB = b.map((line) => words(line, options));
  const score = a.map((_, i) => b.map((__, j) => {
    const s = similarity(wordsA[i]!, wordsB[j]!);
    return s >= MIN_SIMILARITY ? s : 0;
  }));
  const best = Array.from({ length: a.length + 1 }, () => new Float64Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      const s = score[i]![j]!;
      best[i]![j] = Math.max(best[i + 1]![j]!, best[i]![j + 1]!, s > 0 ? s + best[i + 1]![j + 1]! : 0);
    }
  }
  const pairs: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const s = score[i]![j]!;
    if (s > 0 && best[i]![j] === s + best[i + 1]![j + 1]!) pairs.push([i++, j++]);
    else if (best[i]![j] === best[i + 1]![j]) i++;
    else j++;
  }
  return pairs;
}

export const splitLines = (text: string): string[] =>
  text === "" ? [] : text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");

/** Rows of one replaced block; `i` and `j` are its first line numbers, counted from 0. */
function blockRows(a: string[], b: string[], i: number, j: number, options: CompareOptions): LineRow[] {
  const rows: LineRow[] = [];
  let x = 0;
  let y = 0;
  const upTo = (endX: number, endY: number) => {
    for (; x < endX; x++) rows.push({ kind: "del", oldNo: i + x + 1, segments: [{ kind: "del", old: a[x]!, new: "" }] });
    for (; y < endY; y++) rows.push({ kind: "ins", newNo: j + y + 1, segments: [{ kind: "ins", old: "", new: b[y]! }] });
  };
  for (const [px, py] of pairLines(a, b, options)) {
    upTo(px, py);
    rows.push({ kind: "changed", oldNo: i + x + 1, newNo: j + y + 1, ...compareWords(a[x]!, b[y]!, options) });
    x++;
    y++;
  }
  upTo(a.length, b.length);
  return rows;
}

/** For text and code: lines first, then words within an edited line. */
export function compareLines(a: string, b: string, options: CompareOptions): LineResult {
  const linesA = splitLines(a);
  const linesB = splitLines(b);
  const { ops, coarse } = diffKeys(linesA.map((l) => lineKey(l, options)), linesB.map((l) => lineKey(l, options)));

  const rows: LineRow[] = [];
  let i = 0;
  let j = 0;
  let at = 0;
  while (at < ops.length) {
    if (ops[at] === "same") {
      rows.push({ kind: "same", oldNo: i + 1, newNo: j + 1, segments: [{ kind: "same", old: linesA[i]!, new: linesB[j]! }] });
      i++;
      j++;
      at++;
      continue;
    }
    let dels = 0;
    let inserts = 0;
    for (; at < ops.length && ops[at] !== "same"; at++) {
      if (ops[at] === "del") dels++;
      else inserts++;
    }
    for (const row of blockRows(linesA.slice(i, i + dels), linesB.slice(j, j + inserts), i, j, options)) rows.push(row);
    i += dels;
    j += inserts;
  }
  const count = (kind: LineRow["kind"]) => rows.filter((row) => row.kind === kind).length;
  return { mode: "lines", rows, changed: count("changed"), added: count("ins"), removed: count("del"), coarse: coarse || rows.some((row) => row.coarse) };
}

export const countWords = (text: string): number => words(text, { ignoreCase: false, ignoreWhitespace: false }).length;

/**
 * For running text and PDFs: one stream of words. Line breaks count as spaces,
 * because a single added word moves every break after it.
 */
export function compareFlow(a: string, b: string, options: CompareOptions): FlowResult {
  const tokens = (text: string) => text.replace(/\s+/g, " ").trim().match(TOKEN) ?? [];
  const tokensA = tokens(a);
  const tokensB = tokens(b);
  const key = (token: string) => fold(token, options);
  const { ops, coarse } = diffKeys(tokensA.map(key), tokensB.map(key));
  const segments = joinAcrossPunctuation(toSegments(tokensA, tokensB, ops));
  let places = 0;
  segments.forEach((segment, i) => {
    if (segment.kind !== "same" && (i === 0 || segments[i - 1]!.kind === "same")) places++;
  });
  const sum = (kind: "del" | "ins") =>
    segments.reduce((total, s) => (s.kind === kind ? total + countWords(s.old + s.new) : total), 0);
  return { mode: "flow", segments, places, wordsAdded: sum("ins"), wordsRemoved: sum("del"), coarse };
}

/** Whether a text is within what the page can compare and show. */
export const isTooLong = (text: string): boolean => text.length > MAX_CHARS || splitLines(text).length > MAX_LINES;

export const hasDifferences = (result: CompareResult): boolean =>
  result.mode === "lines" ? result.rows.some((row) => row.kind !== "same") : result.places > 0;
