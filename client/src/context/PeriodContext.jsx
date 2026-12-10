import { createContext, useContext, useMemo, useState } from 'react';
import { currentPeriod } from '../utils/format';

/** The month the user is looking at, shared by Dashboard and Budgets. */
const PeriodContext = createContext(null);

export function PeriodProvider({ children }) {
  const [period, setPeriod] = useState(currentPeriod);

  const value = useMemo(() => {
    const shift = (delta) =>
      setPeriod(({ month, year }) => {
        const index = year * 12 + (month - 1) + delta;
        return { month: (index % 12) + 1, year: Math.floor(index / 12) };
      });
    return {
      period,
      setPeriod,
      prev: () => shift(-1),
      next: () => shift(1),
      reset: () => setPeriod(currentPeriod()),
    };
  }, [period]);

  return <PeriodContext.Provider value={value}>{children}</PeriodContext.Provider>;
}

export function usePeriod() {
  const ctx = useContext(PeriodContext);
  if (!ctx) throw new Error('usePeriod must be used inside <PeriodProvider>');
  return ctx;
}
