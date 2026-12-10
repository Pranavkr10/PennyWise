import { createContext, useContext, useMemo, useState } from 'react';
import { currentPeriod } from '../utils/format';
import { useMeta } from './MetaContext';

/** The month the user is looking at, shared by Dashboard and Budgets. */
const PeriodContext = createContext(null);

const toIndex = ({ month, year }) => year * 12 + (month - 1);
const fromIndex = (index) => ({ month: (index % 12) + 1, year: Math.floor(index / 12) });

export function PeriodProvider({ children }) {
  const { rules } = useMeta();
  const [period, setPeriod] = useState(currentPeriod);

  const value = useMemo(() => {
    // Stay inside the years the API accepts (Jan of min year … Dec of max year).
    const minIndex = toIndex({ month: 1, year: rules.year.min });
    const maxIndex = toIndex({ month: 12, year: rules.year.max });
    const clamp = (index) => Math.min(maxIndex, Math.max(minIndex, index));
    const index = toIndex(period);
    const shift = (delta) => setPeriod((p) => fromIndex(clamp(toIndex(p) + delta)));

    return {
      period,
      setPeriod: (p) => setPeriod(fromIndex(clamp(toIndex(p)))),
      prev: () => shift(-1),
      next: () => shift(1),
      reset: () => setPeriod(fromIndex(clamp(toIndex(currentPeriod())))),
      canPrev: index > minIndex,
      canNext: index < maxIndex,
    };
  }, [period, rules.year.min, rules.year.max]);

  return <PeriodContext.Provider value={value}>{children}</PeriodContext.Provider>;
}

export function usePeriod() {
  const ctx = useContext(PeriodContext);
  if (!ctx) throw new Error('usePeriod must be used inside <PeriodProvider>');
  return ctx;
}
