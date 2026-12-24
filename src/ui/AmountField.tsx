import { useState } from "react";
import { MAX_AMOUNT } from "../app/settings.ts";
import { shortWon } from "../format.ts";

const PRESETS = [1_000, 5_000, 10_000, 30_000, 50_000, 100_000];
const written = (value: number) => (value ? value.toLocaleString("ko-KR") : "");

interface Props {
  label: string;
  value: number;
  /** Gets 0 while the field is empty. */
  onChange: (value: number) => void;
  onPreset?: (value: number) => void;
}

/** An amount in won: type it, or tap one of the usual ones. */
export function AmountField({ label, value, onChange, onPreset = onChange }: Props) {
  const [text, setText] = useState(() => written(value));
  return (
    <>
      <label className="amount">
        <input
          inputMode="numeric"
          autoComplete="off"
          aria-label={label}
          value={text}
          onChange={(event) => {
            const next = Math.min(MAX_AMOUNT, Number(event.target.value.replace(/\D/g, "")));
            setText(written(next));
            onChange(next);
          }}
        />
        원
      </label>
      <div className="presets">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            aria-pressed={value === preset}
            onClick={() => {
              setText(written(preset));
              onPreset(preset);
            }}
          >
            {shortWon(preset)}
          </button>
        ))}
      </div>
    </>
  );
}
