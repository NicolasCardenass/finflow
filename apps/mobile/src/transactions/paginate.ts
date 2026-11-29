import type { Page } from "@finflow/shared";

/**
 * Merge a newly loaded page into the list. Page 1 replaces everything (a
 * refresh); later pages append, skipping items already present in case new
 * transactions shifted the offsets between requests.
 */
export function mergePage<T extends { id: string }>(current: T[], page: Page<T>): T[] {
  if (page.page === 1) return page.items;
  const seen = new Set(current.map((item) => item.id));
  return [...current, ...page.items.filter((item) => !seen.has(item.id))];
}

export const hasMore = (page: Pick<Page<unknown>, "page" | "totalPages">) =>
  page.page < page.totalPages;
