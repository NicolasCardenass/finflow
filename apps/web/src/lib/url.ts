type QueryValue = string | number | boolean | null | undefined;

/** Build "?a=1&b=2" from an object, skipping empty values. Returns "" when nothing is left. */
export function toQueryString(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

/**
 * Page numbers to show in a paginator, with `null` for gaps:
 * page 6 of 12 → [1, null, 5, 6, 7, null, 12].
 */
export function pageWindow(page: number, totalPages: number, radius = 1): (number | null)[] {
  const pages: (number | null)[] = [];
  for (let n = 1; n <= totalPages; n++) {
    const edge = n === 1 || n === totalPages;
    if (edge || Math.abs(n - page) <= radius) pages.push(n);
    else if (pages.at(-1) !== null) pages.push(null);
  }
  return pages;
}

/** Request header with the page being visited, set by the proxy for Server Components. */
export const PAGE_HEADER = "x-finflow-page";

/**
 * A return target that is certain to stay on this site: a path, never another
 * origin. Resolving the value first catches forms that browsers read as an
 * external URL, such as "//evil.test", "/\\evil.test" or "/.//evil.test".
 */
export function safePath(value: string | null | undefined, fallback = "/dashboard"): string {
  const site = "http://site.invalid";
  if (!value?.startsWith("/") || !URL.canParse(value, site)) return fallback;
  const url = new URL(value, site);
  if (url.origin !== site || url.pathname.startsWith("//")) return fallback;
  return url.pathname + url.search;
}
