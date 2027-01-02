/** Small turning ring shown inside a button while its action runs. */
export function Spinner() {
  return <span aria-hidden className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent align-[-2px] motion-reduce:animate-none" />;
}
