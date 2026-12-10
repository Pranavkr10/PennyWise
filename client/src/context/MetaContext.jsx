import { createContext, useContext, useMemo } from 'react';
import { metaApi } from '../api/meta.api';
import { useAsync } from '../hooks/useAsync';
import { ErrorState, Spinner } from '../components/ui/States';

/**
 * Categories and validation limits come from GET /api/meta, so the server is
 * the single source of truth. Client-side checks built on them are for UX only.
 */
const MetaContext = createContext(null);

export function MetaProvider({ children }) {
  const { data, error, reload } = useAsync(() => metaApi.get(), []);

  const value = useMemo(() => {
    if (!data) return null;
    const { income, expense } = data.categories;
    return { ...data, allCategories: [...new Set([...expense, ...income])] };
  }, [data]);

  if (error && !data) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <ErrorState error={error} onRetry={reload} title="Couldn't reach PennyWise" />
      </div>
    );
  }
  if (!value) return <Spinner label="Loading PennyWise" />;
  return <MetaContext.Provider value={value}>{children}</MetaContext.Provider>;
}

export function useMeta() {
  const ctx = useContext(MetaContext);
  if (!ctx) throw new Error('useMeta must be used inside <MetaProvider>');
  return ctx;
}
