import { useMemo, useRef, useState } from "react";
import { Alert } from "@tracht-digital-labs/tds-shared/alert";
import { FileDropZone } from "@tracht-digital-labs/tds-shared/dropzone";
import { compareFlow, compareLines, hasDifferences, isTooLong, type CompareOptions, type CompareResult } from "./diffCore";
import { FlowView, Legend, LinesView, type View } from "./DiffView";
import { readFileText, ReadError } from "./readText";
import { STRINGS, type CompareStrings, type Lang } from "./textCompareStrings";

type Mode = CompareResult["mode"];
type Side = "old" | "new";

interface Version {
  text: string;
  warning?: string;
  error?: string;
}

const OMNIDIFF_URL = "https://github.com/ivankovic/omnidiff";
const EMPTY: Version = { text: "" };
/** Below this width two columns leave too little room for a sentence. */
const TWO_COLUMNS = "(min-width: 48rem)";

interface ChoiceProps<V extends string> {
  label: string;
  value: V;
  options: { value: V; label: string }[];
  onChange: (value: V) => void;
}

/** One of a few equal options, as pressed chips. */
function Choice<V extends string>({ label, value, options, onChange }: ChoiceProps<V>) {
  return (
    <div className="space-y-1 text-sm">
      <span className="block opacity-80">{label}</span>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button key={option.value} type="button" className="chip" aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

interface CheckProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const Check = ({ label, checked, onChange }: CheckProps) => (
  <label className="flex items-center gap-2 text-sm">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    {label}
  </label>
);

interface VersionInputProps {
  label: string;
  version: Version;
  reading: boolean;
  /** A new key empties the drop zone, which keeps showing the last file name otherwise. */
  zoneKey: number;
  onText: (text: string) => void;
  onFile: (file: File) => void;
  t: CompareStrings;
}

function VersionInput({ label, version, reading, zoneKey, onText, onFile, t }: VersionInputProps) {
  return (
    <div className="min-w-0 space-y-3">
      <label className="block text-sm">
        <span className="mb-1 block font-semibold">{label}</span>
        <textarea
          className="field-boxed w-full font-mono"
          rows={10}
          spellCheck={false}
          value={version.text}
          placeholder={t.placeholder}
          onChange={(e) => onText(e.target.value)}
        />
      </label>
      {/* No `accept`: any text file is welcome, and `readFileText` explains what it cannot read. */}
      <FileDropZone
        key={zoneKey}
        label={`${label}: ${t.chooseFile}`}
        hint={reading ? t.reading : t.dropHint}
        activeLabel={t.dropActive}
        disabled={reading}
        onFiles={(files) => files[0] && onFile(files[0])}
      />
      <Alert>{version.error}</Alert>
      <Alert tone="warning">{version.warning}</Alert>
    </div>
  );
}

interface ResultProps {
  result: CompareResult;
  options: CompareOptions;
  initialView: View;
  t: CompareStrings;
}

function Result({ result, options, initialView, t }: ResultProps) {
  const [view, setView] = useState<View>(initialView);
  const [shorten, setShorten] = useState(true);

  if (!hasDifferences(result)) {
    const relaxed = options.ignoreCase || options.ignoreWhitespace || result.mode === "flow";
    return <Alert tone="success">{relaxed ? t.equalWithOptions : t.equal}</Alert>;
  }
  return (
    <section className="tds-appear space-y-4" aria-label={t.resultHeading}>
      <h3 className="text-lg font-semibold">{t.resultHeading}</h3>
      <Alert tone="info">
        {result.mode === "lines"
          ? t.linesSummary(result.changed, result.added, result.removed)
          : t.flowSummary(result.places, result.wordsAdded, result.wordsRemoved)}
      </Alert>
      {result.coarse && <Alert tone="warning">{t.coarse}</Alert>}
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <Choice
          label={t.view}
          value={view}
          options={[
            { value: "side", label: t.sideBySide },
            { value: "stacked", label: t.stacked },
          ]}
          onChange={setView}
        />
        <Check label={t.shorten} checked={shorten} onChange={setShorten} />
        <Legend t={t} />
      </div>
      <div className="tds-card p-4">
        {result.mode === "lines" ? (
          <LinesView result={result} view={view} shorten={shorten} t={t} />
        ) : (
          <FlowView result={result} view={view} shorten={shorten} t={t} />
        )}
      </div>
    </section>
  );
}

interface Props {
  lang?: Lang;
}

/**
 * Compares two versions of a text, a source file or a PDF's text and marks
 * what was removed and added. Everything happens in the browser.
 */
export default function TextCompare({ lang = "de" }: Props) {
  const t: CompareStrings = STRINGS[lang];
  const [versions, setVersions] = useState<Record<Side, Version>>({ old: EMPTY, new: EMPTY });
  const [reading, setReading] = useState<Record<Side, boolean>>({ old: false, new: false });
  const [mode, setMode] = useState<Mode>("lines");
  const [options, setOptions] = useState<CompareOptions>({ ignoreCase: false, ignoreWhitespace: false });
  /** The texts of the last click; any edit withdraws the result. */
  const [compared, setCompared] = useState<{ old: string; new: string; view: View } | null>(null);
  const [zoneKeys, setZoneKeys] = useState<Record<Side, number>>({ old: 0, new: 0 });
  const [problem, setProblem] = useState<string | null>(null);
  /** Counts up per side, so a slow file never overwrites what came after it. */
  const revision = useRef<Record<Side, number>>({ old: 0, new: 0 });

  const replace = (next: Partial<Record<Side, Version>>) => {
    for (const side of Object.keys(next) as Side[]) revision.current[side]++;
    setVersions((before) => ({ ...before, ...next }));
    setCompared(null);
    setProblem(null);
  };

  /** Text that did not come from the chosen file: the file name no longer applies. */
  const enter = (next: Partial<Record<Side, Version>>) => {
    replace(next);
    setZoneKeys((before) => ({ old: before.old + (next.old ? 1 : 0), new: before.new + (next.new ? 1 : 0) }));
  };

  const readInto = async (side: Side, file: File) => {
    const mine = ++revision.current[side];
    const settle = (version: Version) => {
      if (revision.current[side] === mine) replace({ [side]: version });
    };
    setReading((before) => ({ ...before, [side]: true }));
    try {
      const { text, isPdf, emptyPages, pages } = await readFileText(file);
      if (isPdf) setMode("flow");
      settle({ text, warning: emptyPages > 0 ? t.emptyPages(emptyPages, pages) : undefined });
    } catch (error) {
      settle({ text: "", error: t.problems[error instanceof ReadError ? error.problem : "unreadable"] });
    } finally {
      setReading((before) => ({ ...before, [side]: false }));
    }
  };

  const compare = () => {
    const [a, b] = [versions.old.text, versions.new.text];
    const issue = !a.trim() || !b.trim() ? t.needBoth : isTooLong(a) || isTooLong(b) ? t.tooLong : null;
    setProblem(issue);
    const view: View = window.matchMedia(TWO_COLUMNS).matches ? "side" : "stacked";
    setCompared(issue ? null : { old: a, new: b, view });
  };

  const result = useMemo(
    () => compared && (mode === "lines" ? compareLines : compareFlow)(compared.old, compared.new, options),
    [compared, mode, options],
  );

  const busy = reading.old || reading.new;
  const setOption = (key: keyof CompareOptions) => (checked: boolean) => setOptions((before) => ({ ...before, [key]: checked }));

  return (
    <div className="text-compare space-y-5">
      <div className="grid gap-5 md:grid-cols-2">
        {(["old", "new"] as const).map((side) => (
          <VersionInput
            key={side}
            label={side === "old" ? t.oldText : t.newText}
            version={versions[side]}
            reading={reading[side]}
            zoneKey={zoneKeys[side]}
            onText={(text) => enter({ [side]: { text } })}
            onFile={(file) => void readInto(side, file)}
            t={t}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        <Choice
          label={t.mode}
          value={mode}
          options={[
            { value: "lines", label: t.modeLines },
            { value: "flow", label: t.modeFlow },
          ]}
          onChange={setMode}
        />
        <div className="space-y-2">
          <Check label={t.ignoreCase} checked={options.ignoreCase} onChange={setOption("ignoreCase")} />
          {mode === "lines" && (
            <Check label={t.ignoreWhitespace} checked={options.ignoreWhitespace} onChange={setOption("ignoreWhitespace")} />
          )}
        </div>
      </div>
      <p className="text-xs opacity-70">{t.modeHint[mode]}</p>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-primary" onClick={compare} disabled={busy}>
          {t.compare}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => enter({ old: versions.new, new: versions.old })} disabled={busy}>
          {t.swap}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => enter({ old: { text: t.exampleOld }, new: { text: t.exampleNew } })} disabled={busy}>
          {t.example}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => enter({ old: EMPTY, new: EMPTY })} disabled={busy}>
          {t.clear}
        </button>
      </div>
      <p className="sr-only" role="status">
        {busy ? t.reading : ""}
      </p>

      <Alert>{problem}</Alert>
      {result && compared && <Result result={result} options={options} initialView={compared.view} t={t} />}

      <p className="text-xs opacity-70">
        {t.note} {t.credit[0]}
        <a href={OMNIDIFF_URL} className="underline" rel="noopener">
          OmniDiff
        </a>
        {t.credit[1]}
      </p>
    </div>
  );
}
