// W testach nie ma wtyczki PWA: ten plik zastępuje moduł „virtual:pwa-register”.
export function registerSW(_options?: unknown): (reload?: boolean) => Promise<void> {
  return async () => {};
}
