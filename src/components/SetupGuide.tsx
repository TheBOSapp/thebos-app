// The step-by-step instructions (content: src/lib/setupGuide.ts). Opened from the company wizard, the install screen,
// the sign-in screens and the account panel. It is a full-screen sheet rendered into <body>, so it sits above whatever
// opened it (a wizard overlay, the account panel) and can be closed without losing the place underneath.
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { GUIDES, GUIDE_CAVEAT, GUIDE_INTRO, GUIDE_SOURCES, GUIDE_TITLE, type Guide } from "@/lib/setupGuide";
import { copyText } from "@/lib/share";

// Local copies of the shared class names: importing them from MicrosoftAuthScreens would make a circular import,
// because that file offers this guide on its own screens.
const focus = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
const press = "transition-transform active:scale-[.98] motion-reduce:transition-none motion-reduce:active:scale-100";

/** Renders `**bold**` markers as bold text. */
function Rich({ text }: { text: string }) {
  const parts = text.split("**");
  return (
    <>
      {parts.map((part, i) => (i % 2 === 1 ? <b key={i} className="font-semibold text-foreground">{part}</b> : <Fragment key={i}>{part}</Fragment>))}
    </>
  );
}

function MessageBox({ label, text }: { label: string; text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <div className="mt-4 rounded-2xl border bg-muted/50 p-3">
      <p className="text-sm font-semibold">{label}</p>
      <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl border bg-background p-3 text-left text-xs leading-relaxed">{text}</pre>
      <button
        className={`mt-2 min-h-12 w-full rounded-xl border bg-background px-4 py-3 text-base font-semibold hover:bg-muted ${focus} ${press}`}
        onClick={() => void copyText(text).then((ok) => setState(ok ? "copied" : "failed"))}
      >
        {state === "copied" ? "Skopiowano" : "Skopiuj wiadomość"}
      </button>
      {state === "failed" && <p role="alert" className="mt-2 text-sm">Nie udało się skopiować. Zaznacz tekst palcem i skopiuj go ręcznie.</p>}
    </div>
  );
}

function Steps({ steps }: { steps: Guide["sections"][number]["steps"] }) {
  return (
    <ol className="mt-3 space-y-4">
      {steps.map((step, i) => (
        <li key={i} className="flex gap-3">
          <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-base font-semibold text-primary-foreground">{i + 1}</span>
          <div className="min-w-0 pt-0.5">
            <p className="text-base font-medium leading-snug"><Rich text={step.title} /></p>
            {step.text && <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground"><Rich text={step.text} /></p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function GuideBody({ guide }: { guide: Guide }) {
  return (
    <div className="border-t px-4 pb-5 pt-3">
      <p className="text-[15px] leading-relaxed text-muted-foreground"><Rich text={guide.lead} /></p>
      {guide.sections.map((section, i) => (
        <section key={i} className="mt-4">
          {section.heading && <h3 className="text-lg font-semibold">{section.heading}</h3>}
          <Steps steps={section.steps} />
        </section>
      ))}
      {guide.message && <MessageBox label={guide.message.label} text={guide.message.text} />}
      {guide.tips && guide.tips.length > 0 && (
        <div className="mt-5 rounded-2xl border bg-muted/50 p-3">
          <p className="text-sm font-semibold">Warto wiedzieć</p>
          <ul className="mt-2 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-muted-foreground">
            {guide.tips.map((tip, i) => <li key={i}><Rich text={tip} /></li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SetupGuide({ onClose, initial }: { onClose: () => void; initial?: string | undefined }) {
  const [open, setOpen] = useState<string | null>(initial && GUIDES.some((g) => g.id === initial) ? initial : null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const rows = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    sheetRef.current?.focus({ preventScroll: true }); // focus the sheet itself: no ring on a button the person did not choose
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Opening a guide from a link scrolls to it; the sheet keeps its own scroll position otherwise.
  useEffect(() => {
    if (initial) rows.current.get(initial)?.scrollIntoView?.({ block: "start" });
  }, [initial]);

  return createPortal(
    <div ref={sheetRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={GUIDE_TITLE} className="fixed inset-0 z-[75] overflow-y-auto bg-background text-foreground outline-none">
      <div className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-2">
          <h1 className="text-lg font-semibold tracking-tight">{GUIDE_TITLE}</h1>
          <button className={`min-h-11 rounded-xl border bg-background px-4 text-sm font-semibold hover:bg-muted ${focus} ${press}`} onClick={onClose}>
            Zamknij
          </button>
        </div>
      </div>
      <div className="mx-auto max-w-xl px-4 pb-16 pt-4">
        <div className="space-y-2 text-[15px] leading-relaxed text-muted-foreground">
          {GUIDE_INTRO.map((line, i) => <p key={i}><Rich text={line} /></p>)}
        </div>
        <div className="mt-5 space-y-3">
          {GUIDES.map((guide) => {
            const isOpen = open === guide.id;
            return (
              <section
                key={guide.id}
                ref={(node) => {
                  if (node) rows.current.set(guide.id, node);
                  else rows.current.delete(guide.id);
                }}
                className={`scroll-mt-16 rounded-2xl border bg-card text-card-foreground shadow-sm ${isOpen ? "ring-2 ring-primary" : ""}`}
              >
                <h2>
                  <button
                    className={`flex min-h-16 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left ${focus} ${press}`}
                    aria-expanded={isOpen}
                    aria-controls={`guide-${guide.id}`}
                    onClick={() => setOpen(isOpen ? null : guide.id)}
                  >
                    <span aria-hidden className="text-2xl">{guide.icon}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block text-base leading-snug">{guide.title}</b>
                      <span className="block text-sm text-muted-foreground">Dla: {guide.who}</span>
                    </span>
                    <span aria-hidden className={`text-xl text-muted-foreground transition-transform motion-reduce:transition-none ${isOpen ? "rotate-90" : ""}`}>›</span>
                  </button>
                </h2>
                {isOpen && <div id={`guide-${guide.id}`}><GuideBody guide={guide} /></div>}
              </section>
            );
          })}
        </div>
        <div className="mt-8 border-t pt-4 text-sm text-muted-foreground">
          <p>{GUIDE_CAVEAT}</p>
          <p className="mt-3 font-semibold text-foreground">Źródła</p>
          <ul className="mt-1 space-y-1">
            {GUIDE_SOURCES.map((source) => (
              <li key={source.url}>
                <a className={`inline-block min-h-8 underline underline-offset-4 hover:text-foreground ${focus}`} href={source.url} target="_blank" rel="noreferrer noopener">{source.title}</a>
              </li>
            ))}
          </ul>
        </div>
        <button className={`mt-6 min-h-12 w-full rounded-xl bg-primary px-4 py-3 font-semibold text-primary-foreground hover:opacity-90 ${focus} ${press}`} onClick={onClose}>
          Zamknij instrukcję
        </button>
      </div>
    </div>,
    document.body,
  );
}

/** A button that opens the guide, optionally already at one topic. */
export function GuideButton({ initial, className, children }: { initial?: string | undefined; className?: string | undefined; children?: ReactNode }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className ?? `min-h-11 rounded-lg px-3 text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground ${focus}`}
        onClick={() => setShown(true)}
      >
        {children ?? GUIDE_TITLE}
      </button>
      {shown && <SetupGuide initial={initial} onClose={() => setShown(false)} />}
    </>
  );
}
