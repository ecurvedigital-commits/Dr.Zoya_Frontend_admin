import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Runs `fn` on mount and whenever `deps` change.
 * Returns { data, error, loading, reload, setData }.
 */
export default function useAsync(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const callId = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);

  const reload = useCallback(
    async ({ silent = false } = {}) => {
      const id = ++callId.current;
      if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
      try {
        const data = await run();
        if (id === callId.current) setState({ data, error: null, loading: false });
        return data;
      } catch (error) {
        if (id === callId.current) setState((s) => ({ ...s, error, loading: false }));
        return undefined;
      }
    },
    [run],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  const setData = useCallback((updater) => {
    setState((s) => ({ ...s, data: typeof updater === "function" ? updater(s.data) : updater }));
  }, []);

  return { ...state, reload, setData };
}
