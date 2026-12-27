import { Fragment } from "react";
import { countWords, type FlowResult, type LineResult, type LineRow, type Segment } from "./diffCore";
import type { CompareStrings } from "./textCompareStrings";

export type View = "side" | "stacked";

/** Identical lines kept around each change when the rest is shortened. */
const CONTEXT_LINES = 3;
/** Characters kept at each end of a shortened identical passage. */
const CONTEXT_CHARS = 160;

const REMOVED = "bg-[color-mix(in_srgb,var(--color-danger)_18%,transparent)] text-[color:var(--color-ink)]";
const ADDED = "bg-[color-mix(in_srgb,var(--color-success)_22%,transparent)] text-[color:var(--color-ink)]";
// `!`: the shared table class sets padding, lines and a row hover for data tables.
// Its hover tint is reddish and would read as "removed" here.
const CELL = "border-0! bg-transparent! px-2! py-1! align-top";
const NUMBER = `${CELL} select-none text-right text-xs tabular-nums text-[color:var(--color-muted)]!`;
const TEXT = `${CELL} whitespace-pre-wrap [overflow-wrap:anywhere]`;

type Side = "old" | "new" | "both";

/** `<del>` and `<ins>`: struck through and underlined, so the marking never rests on colour alone. */
function Run({ segment, side }: { segment: Segment; side: Side }) {
  if (segment.kind === "same") return <>{side === "old" ? segment.old : segment.new}</>;
  if (segment.kind === "del") return side === "new" ? null : <del className={`${REMOVED} line-through`}>{segment.old}</del>;
  return side === "old" ? null : <ins className={`${ADDED} font-semibold underline`}>{segment.new}</ins>;
}

const Runs = ({ segments, side }: { segments: Segment[]; side: Side }) => (
  <>
    {segments.map((segment, i) => (
      <Run key={i} segment={segment} side={side} />
    ))}
  </>
);

type Block = { rows: LineRow[] } | { hidden: number };

/** Groups the rows into what is shown and how many identical lines are left out between. */
function toBlocks(rows: LineRow[], shorten: boolean): Block[] {
  if (!shorten) return [{ rows }];
  const keep = new Uint8Array(rows.length);
  rows.forEach((row, i) => {
    if (row.kind !== "same") keep.fill(1, Math.max(0, i - CONTEXT_LINES), i + CONTEXT_LINES + 1);
  });
  const blocks: Block[] = [];
  for (let i = 0; i < rows.length; ) {
    const start = i;
    while (i < rows.length && keep[i] === keep[start]) i++;
    // Hiding a single line would take as much room as showing it.
    if (keep[start] || i - start === 1) blocks.push({ rows: rows.slice(start, i) });
    else blocks.push({ hidden: i - start });
  }
  return blocks;
}

function SideRow({ row }: { row: LineRow }) {
  return (
    <tr>
      <td className={NUMBER}>{row.oldNo}</td>
      <td className={TEXT}>{row.oldNo !== undefined && <Runs segments={row.segments} side="old" />}</td>
      <td className={NUMBER}>{row.newNo}</td>
      <td className={TEXT}>{row.newNo !== undefined && <Runs segments={row.segments} side="new" />}</td>
    </tr>
  );
}

function StackedRow({ row }: { row: LineRow }) {
  if (row.kind === "same") {
    return (
      <tr>
        <td className={NUMBER}>{row.newNo}</td>
        <td className={TEXT}>
          <Runs segments={row.segments} side="new" />
        </td>
      </tr>
    );
  }
  return (
    <>
      {row.oldNo !== undefined && (
        <tr>
          <td className={NUMBER}>−{row.oldNo}</td>
          <td className={TEXT}>
            <Runs segments={row.segments} side="old" />
          </td>
        </tr>
      )}
      {row.newNo !== undefined && (
        <tr>
          <td className={NUMBER}>+{row.newNo}</td>
          <td className={TEXT}>
            <Runs segments={row.segments} side="new" />
          </td>
        </tr>
      )}
    </>
  );
}

interface ViewProps<R> {
  result: R;
  view: View;
  shorten: boolean;
  t: CompareStrings;
}

export function LinesView({ result, view, shorten, t }: ViewProps<LineResult>) {
  const side = view === "side";
  const Row = side ? SideRow : StackedRow;
  return (
    <table className="tds-table table-fixed font-mono">
      <caption className="sr-only">{t.resultHeading}</caption>
      <colgroup>
        <col className="w-12" />
        <col />
        {side && <col className="w-12" />}
        {side && <col />}
      </colgroup>
      <thead className={side ? undefined : "sr-only"}>
        <tr>
          <th scope="col" className="border-0!">
            <span className="sr-only">{t.lineNumber}</span>
          </th>
          <th scope="col" className="border-0! px-2!">{side ? t.oldText : t.resultHeading}</th>
          {side && (
            <th scope="col" className="border-0!">
              <span className="sr-only">{t.lineNumber}</span>
            </th>
          )}
          {side && <th scope="col" className="border-0! px-2!">{t.newText}</th>}
        </tr>
      </thead>
      <tbody>
        {toBlocks(result.rows, shorten).map((block, i) =>
          "hidden" in block ? (
            <tr key={i}>
              <td colSpan={side ? 4 : 2} className="border-0! bg-[color:var(--color-soft)]! px-2! py-1! text-xs text-[color:var(--color-muted)]!">
                {t.hiddenLines(block.hidden)}
              </td>
            </tr>
          ) : (
            <Fragment key={i}>
              {block.rows.map((row) => (
                <Row key={`${row.oldNo ?? ""}/${row.newNo ?? ""}`} row={row} />
              ))}
            </Fragment>
          ),
        )}
      </tbody>
    </table>
  );
}

/** An identical passage, cut at word boundaries when shortening is on. */
function SamePassage({ text, shorten, t }: { text: string; shorten: boolean; t: CompareStrings }) {
  const head = text.slice(0, CONTEXT_CHARS).replace(/\S*$/, "");
  const tail = text.slice(-CONTEXT_CHARS).replace(/^\S*/, "");
  const hidden = countWords(text.slice(head.length, text.length - tail.length));
  if (!shorten || text.length < CONTEXT_CHARS * 3 || hidden === 0) return <>{text}</>;
  return (
    <>
      {head}
      <span className="bg-[color:var(--color-soft)] px-1 text-xs text-[color:var(--color-muted)]">[… {t.hiddenWords(hidden)} …]</span>
      {tail}
    </>
  );
}

function Passage({ result, side, shorten, t }: { result: FlowResult; side: Side; shorten: boolean; t: CompareStrings }) {
  return (
    <p className="leading-relaxed [overflow-wrap:anywhere]">
      {result.segments.map((segment, i) =>
        segment.kind === "same" ? (
          <SamePassage key={i} text={side === "old" ? segment.old : segment.new} shorten={shorten} t={t} />
        ) : (
          <Run key={i} segment={segment} side={side} />
        ),
      )}
    </p>
  );
}

export function FlowView({ result, view, shorten, t }: ViewProps<FlowResult>) {
  if (view === "stacked") return <Passage result={result} side="both" shorten={shorten} t={t} />;
  return (
    <div className="grid grid-cols-2 gap-4">
      {(["old", "new"] as const).map((side) => (
        <div key={side} className="min-w-0 space-y-2">
          <h4 className="text-sm font-semibold">{side === "old" ? t.oldText : t.newText}</h4>
          <Passage result={result} side={side} shorten={shorten} t={t} />
        </div>
      ))}
    </div>
  );
}

export const Legend = ({ t }: { t: CompareStrings }) => (
  <p className="flex flex-wrap gap-4 text-sm">
    <del className={`${REMOVED} px-1 line-through`}>{t.legendRemoved}</del>
    <ins className={`${ADDED} px-1 font-semibold underline`}>{t.legendAdded}</ins>
  </p>
);
