import { createApiClient } from "./api-client";
import { API_URL } from "./config";
import { tokenStorage } from "./token-storage";

type Listener = () => void;
const expiredListeners = new Set<Listener>();

/** The app-wide API client. */
export const api = createApiClient({
  baseUrl: API_URL,
  tokens: tokenStorage,
  onSessionExpired: () => expiredListeners.forEach((listener) => listener()),
});

/** Subscribe to "session can no longer be renewed" events. */
export function onSessionExpired(listener: Listener): () => void {
  expiredListeners.add(listener);
  return () => expiredListeners.delete(listener);
}
