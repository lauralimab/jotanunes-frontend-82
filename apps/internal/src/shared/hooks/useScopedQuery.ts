import { useEffect, useState } from 'react';

/** Results are visible only for their exact scope; cleanup cancels and rejects late callbacks. */
export default function useScopedQuery<T>(key: string, query: (signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<{ key: string; data?: T; error?: unknown } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    Promise.resolve().then(() => {
      controller.signal.throwIfAborted();
      return query(controller.signal);
    }).then(data => {
      if (active && !controller.signal.aborted) setResult({ key, data });
    }).catch(error => {
      if (active && !controller.signal.aborted) setResult({ key, error });
    });
    return () => { active = false; controller.abort(); };
  }, [key, query]);
  const current = result?.key === key ? result : null;
  return { data: current?.data, error: current?.error, loading: current === null };
}
