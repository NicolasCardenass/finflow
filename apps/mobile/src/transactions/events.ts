type Listener = () => void;
const listeners = new Set<Listener>();

/** Tiny event bus so screens can tell the list that transactions changed. */
export const transactionEvents = {
  emitChanged: () => listeners.forEach((listener) => listener()),
  onChanged(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
