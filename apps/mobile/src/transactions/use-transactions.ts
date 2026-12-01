import type { Page, TransactionDto } from "@finflow/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { hasMore, mergePage } from "./paginate";

const PAGE_SIZE = 20;

/** Paginated transactions with pull-to-refresh and infinite scroll. */
export function useTransactions() {
  const [items, setItems] = useState<TransactionDto[]>([]);
  const [page, setPage] = useState<Page<TransactionDto> | null>(null);
  const [status, setStatus] = useState<"loading" | "refreshing" | "loadingMore" | "idle" | "error">(
    "loading",
  );
  const inFlight = useRef(false);

  /** Fetch a page; state is only updated once the request settles. */
  const fetchPage = useCallback((pageNumber: number) => {
    inFlight.current = true;
    return api
      .request<Page<TransactionDto>>(`/transactions?page=${pageNumber}&pageSize=${PAGE_SIZE}`)
      .then((result) => {
        setItems((current) => mergePage(current, result));
        setPage(result);
        setStatus("idle");
      })
      .catch(() => setStatus("error"))
      .finally(() => {
        inFlight.current = false;
      });
  }, []);

  const load = useCallback(
    (pageNumber: number, mode: "loading" | "refreshing" | "loadingMore") => {
      if (inFlight.current) return;
      setStatus(mode);
      void fetchPage(pageNumber);
    },
    [fetchPage],
  );
  const refresh = useCallback(() => load(1, "refreshing"), [load]);

  // First page on mount; status starts as "loading" already.
  useEffect(() => {
    void fetchPage(1);
  }, [fetchPage]);

  return {
    items,
    total: page?.total ?? 0,
    status,
    refresh,
    retry: () => load(page ? page.page + 1 : 1, page ? "loadingMore" : "loading"),
    loadMore: () => {
      if (page && hasMore(page) && status === "idle") load(page.page + 1, "loadingMore");
    },
  };
}
