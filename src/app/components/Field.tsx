import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { fromKg, LB_PER_KG, toKg, type WeightUnit } from "../units";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

interface NumFieldProps {
  label: string;
  value: number | "" | undefined;
  onChange: (v: number | "") => void;
  suffix?: string;
  step?: number;
  hint?: string;
  min?: number;
  placeholder?: string;
}

export function NumField({ label, value, onChange, suffix, step = 1, hint, min = 0, placeholder }: NumFieldProps) {
  return (
    <Field label={label} hint={hint}>
      <div className="relative">
        <Input
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          value={value ?? ""}
          placeholder={placeholder}
          aria-label={label}
          onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
          className={suffix ? "pr-12" : ""}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{suffix}</span>}
      </div>
    </Field>
  );
}

interface ChoiceProps<T extends string> {
  value: T;
  options: readonly { value: NoInfer<T>; label: string }[];
  onChange: (v: NoInfer<T>) => void;
  columns?: number;
}

export function Choice<T extends string>({ value, options, onChange, columns = 2 }: ChoiceProps<T>) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${value === o.value ? "border-foreground bg-foreground text-background" : "bg-card hover:bg-muted"}`}
          aria-pressed={value === o.value}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

interface WeightFieldProps {
  label: string;
  /** Kilograms, or empty. */
  kg: number | "" | undefined;
  onChange: (kg: number | "") => void;
  unit: WeightUnit;
  hint?: string;
}

/** A body weight typed in the person's unit and handed back in kilograms. Stones take two boxes. */
export function WeightField({ label, kg, onChange, unit, hint }: WeightFieldProps) {
  if (unit !== "st") {
    return <NumField label={label} value={typeof kg === "number" ? fromKg(kg, unit) : ""} onChange={(v) => onChange(v === "" ? "" : toKg(v, unit))} suffix={unit} step={unit === "kg" ? 0.1 : 0.5} hint={hint} />;
  }
  const total = typeof kg === "number" ? kg * LB_PER_KG : null;
  const st = total === null ? "" : Math.floor((total + 0.05) / 14);
  const lb = total === null ? "" : Math.max(0, Math.round((total - (st as number) * 14) * 10) / 10);
  const set = (s: number | "", l: number | "") => onChange(s === "" && l === "" ? "" : toKg((s || 0) * 14 + (l || 0), "lb"));
  const box = (value: number | "", aria: string, suffix: string, change: (v: number | "") => void) => (
    <div className="relative min-w-0 flex-1">
      <Input type="number" inputMode="decimal" min={0} step={suffix === "st" ? 1 : 0.5} value={value} aria-label={aria} onChange={(e) => change(e.target.value === "" ? "" : Number(e.target.value))} className="pl-2.5 pr-6" />
      <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">{suffix}</span>
    </div>
  );
  return (
    <Field label={label} hint={hint}>
      <div className="flex gap-1.5">
        {box(st, `${label}, stones`, "st", (v) => set(v, lb))}
        {box(lb, `${label}, pounds`, "lb", (v) => set(st, v))}
      </div>
    </Field>
  );
}
