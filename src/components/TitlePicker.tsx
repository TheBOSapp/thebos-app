import { TITLE_OPTIONS, type TitleChoice, type TitleKind } from "@/lib/cloudCore";
import { focus } from "@/components/MicrosoftAuthScreens";

const input = `w-full min-h-12 rounded-xl border bg-background px-3 py-2 text-base ${focus}`;

export function TitlePicker(props: { value: TitleChoice | null; onChange: (c: TitleChoice) => void }) {
  const { value, onChange } = props;
  return (
    <fieldset className="w-full space-y-2">
      <legend className="mb-1 text-sm font-medium">Twój tytuł w firmie</legend>
      {TITLE_OPTIONS.map((o) => {
        const on = value?.kind === o.kind;
        return (
          <div key={o.kind} className={`rounded-xl border bg-card ${on ? "border-primary ring-2 ring-primary" : ""}`}>
            <label className="flex min-h-12 cursor-pointer items-start gap-3 p-3 text-left">
              <input type="radio" name="title" className="mt-1 h-5 w-5 shrink-0" checked={on} onChange={() => onChange({ kind: o.kind as TitleKind, ...(o.kind === "inne" ? { text: value?.text ?? "" } : {}) })} />
              <span className="min-w-0">
                <b className="block text-sm">{o.label}</b>
                <span className="block text-xs text-muted-foreground">{o.hint}</span>
              </span>
            </label>
            {o.kind === "inne" && on && (
              <div className="px-3 pb-3">
                <input className={input} value={value?.text ?? ""} onChange={(e) => onChange({ kind: "inne", text: e.target.value })} placeholder="np. Wspólnik, Dyrektor, Kierownik" aria-label="Własny tytuł" maxLength={60} autoFocus />
              </div>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
