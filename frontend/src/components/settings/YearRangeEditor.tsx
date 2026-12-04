import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { strings } from "@/strings";

export interface YearRangeEditorProps {
  /** Lower-bound year filter; null disables the filter. */
  before: number | null;
  /** Upper-bound year filter; null disables the filter. */
  after: number | null;
  onBeforeChange: (next: number | null) => void;
  onAfterChange: (next: number | null) => void;
  /** Inclusive lower bound for the inputs (also the default for `before`). */
  minYear: number;
  /** Inclusive upper bound for the inputs (also the default for `after`). */
  maxYear: number;
}

interface YearFieldProps {
  id: string;
  label: string;
  value: number | null;
  defaultOn: number;
  onChange: (next: number | null) => void;
  min: number;
  max: number;
}

function YearField({
  id,
  label,
  value,
  defaultOn,
  onChange,
  min,
  max,
}: YearFieldProps) {
  const enabled = value !== null;
  // mame-curator-1248 (CR-10-2): only while typing, as `PathField` keeps one,
  // so a year can be typed through values outside the bounds ("1" on the way
  // to "1985") and is saved once.
  const [draft, setDraft] = useState<string | null>(null);

  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    if (draft === "") {
      onChange(null);
      return;
    }
    // FP13 § E2: guard against NaN (paste of "abc") and clamp out-of-range
    // values (paste of "1850" or "9999"). HTML `min`/`max` are spinner-only
    // constraints, not validation.
    const n = Number(draft);
    if (Number.isNaN(n)) return;
    const clamped = Math.min(max, Math.max(min, Math.round(n)));
    if (clamped !== value) onChange(clamped);
  };

  return (
    <div className="flex items-center gap-2">
      <Label htmlFor={id} className="flex-1">
        {label}
      </Label>
      <Switch
        aria-label={strings.settings.yearFields.apply(label)}
        checked={enabled}
        onCheckedChange={(on) => onChange(on ? defaultOn : null)}
      />
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        step={1}
        value={draft ?? value ?? ""}
        disabled={!enabled}
        // mame-curator-1283: a number box reports "" for text it cannot
        // read. That is not the user emptying it, so it is ignored.
        onChange={(e) =>
          setDraft(e.target.validity.badInput ? null : e.target.value)
        }
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
        className="w-24"
      />
    </div>
  );
}

export function YearRangeEditor({
  before,
  after,
  onBeforeChange,
  onAfterChange,
  minYear,
  maxYear,
}: YearRangeEditorProps) {
  return (
    <div className="flex flex-col gap-2">
      <YearField
        id="filters-drop-year-before"
        label={strings.settings.yearFields.before}
        value={before}
        defaultOn={minYear}
        onChange={onBeforeChange}
        min={minYear}
        max={maxYear}
      />
      <YearField
        id="filters-drop-year-after"
        label={strings.settings.yearFields.after}
        value={after}
        defaultOn={maxYear}
        onChange={onAfterChange}
        min={minYear}
        max={maxYear}
      />
    </div>
  );
}
