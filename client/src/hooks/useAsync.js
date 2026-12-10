import { useCallback, useEffect, useEffectEvent, useState } from 'react';

/**
 * Runs an async loader whenever `deps` change (or `reload()` is called) and
 * exposes { data, loading, error, reload }.
 *
 * - Stale responses from superseded requests are ignored.
 * - Previously loaded data stays visible while a refresh is in flight, so
 *   pages can dim instead of flashing a skeleton.
 * - `loading` is derived (the last settled request isn't the current one), so
 *   the effect never sets state synchronously.
 */
export function useAsync(loader, deps) {
  const [nonce, setNonce] = useState(0);
  const requestKey = `${JSON.stringify(deps)}#${nonce}`;
  const [result, setResult] = useState({ key: null, data: null, error: null });
  const runLoader = useEffectEvent(() => loader());

  useEffect(() => {
    let active = true;
    runLoader()
      .then((data) => active && setResult({ key: requestKey, data, error: null }))
      .catch((error) => active && setResult((prev) => ({ key: requestKey, data: prev.data, error })));
    return () => {
      active = false;
    };
  }, [requestKey]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const loading = result.key !== requestKey;

  return { data: result.data, error: loading ? null : result.error, loading, reload };
}
