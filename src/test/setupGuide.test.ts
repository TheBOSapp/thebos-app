import { describe, expect, it } from "vitest";
import docText from "../../docs/PODLACZENIE-KROK-PO-KROKU.md?raw";
import { GUIDES, GUIDE_SOURCES, guideForPlace, guideMarkdown } from "@/lib/setupGuide";

// Every .tsx file of the app as text: used to check that the buttons the guide names really exist.
const sources = import.meta.glob("../components/*.tsx", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const appText = Object.entries(sources)
  .filter(([file]) => !file.endsWith("SetupGuide.tsx"))
  .map(([, text]) => text)
  .join("\n");
const guideSource = sources["../components/SetupGuide.tsx"] ?? "";

describe("setup guide content", () => {
  it("has unique ids and no empty steps", () => {
    const ids = GUIDES.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const guide of GUIDES) {
      expect(guide.sections.length).toBeGreaterThan(0);
      for (const section of guide.sections) {
        expect(section.steps.length).toBeGreaterThan(0);
        for (const step of section.steps) expect(step.title.trim().length).toBeGreaterThan(3);
      }
    }
  });

  it("keeps bold markers balanced", () => {
    const texts: string[] = [];
    for (const g of GUIDES) {
      texts.push(g.lead, ...(g.tips ?? []));
      for (const s of g.sections) for (const st of s.steps) texts.push(st.title, st.text ?? "");
    }
    for (const text of texts) expect(text.split("**").length % 2, text).toBe(1);
  });

  it("sends the wizard to guides that exist", () => {
    const ids = new Set(GUIDES.map((g) => g.id));
    for (const joining of [true, false]) for (const mode of [null, "onedrive", "sharepoint", "server"] as const) expect(ids.has(guideForPlace(mode, joining))).toBe(true);
    // every `initial="…"` literal used in the app points at a real guide
    for (const match of appText.matchAll(/initial="([^"]+)"/g)) expect(ids.has(match[1]!), match[1]).toBe(true);
  });

  it("names only buttons that exist in the app", () => {
    // Labels the guide tells the person to tap. If one is renamed in the app, the guide must follow.
    const labels = [
      "Utwórz nową firmę",
      "Dołącz do istniejącej firmy",
      "Połącz i sprawdź",
      "Połącz miejsce danych",
      "Utwórz firmę",
      "Dołącz do firmy",
      "Nadaj dostęp",
      "Mam zaproszenie do firmy",
      "Kod i link zaproszenia",
      "Udostępnij zaproszenie",
      "Włącz folder poufny",
      "Otwórz folder poufny w OneDrive",
      "Dla informatyka: jednorazowa zgoda administratora",
      "Zainstaluj aktualizację",
      "Sprawdź aktualizacje",
      "Aktywna przestrzeń",
      "Serwer firmowy",
      "Szukaj",
      "Na razie nie",
    ];
    for (const label of labels) {
      expect(appText.includes(label), `brak w aplikacji: ${label}`).toBe(true);
      expect(GUIDES.some((g) => JSON.stringify(g).includes(label)), `brak w instrukcji: ${label}`).toBe(true);
    }
  });

  it("links only to https sources", () => {
    for (const source of GUIDE_SOURCES) expect(source.url.startsWith("https://")).toBe(true);
  });
});

describe("docs/PODLACZENIE-KROK-PO-KROKU.md", () => {
  it("is generated from the same source", () => {
    // If this fails: node --experimental-strip-types scripts/gen-setup-guide.mjs
    expect(docText).toBe(guideMarkdown());
  });
});

describe("SetupGuide component", () => {
  it("keeps the API the account panel uses", () => {
    expect(guideSource).toContain("export function SetupGuide(");
    expect(guideSource).toContain("export function GuideButton(");
  });
});
