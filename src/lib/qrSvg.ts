// QR codes come from public/mod/qr.js (MIT, Kazuhiko Arase), the same file bos.html uses for invoices and equipment labels.
type QrSvg = (text: string, size: number) => string;

let loading: Promise<QrSvg | null> | null = null;

export function loadQr(): Promise<QrSvg | null> {
  const known = (window as unknown as { bosQrSvg?: QrSvg }).bosQrSvg;
  if (known) return Promise.resolve(known);
  loading ??= new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = `${import.meta.env.BASE_URL}mod/qr.js`;
    script.onload = () => resolve((window as unknown as { bosQrSvg?: QrSvg }).bosQrSvg ?? null);
    script.onerror = () => {
      loading = null;
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return loading;
}
