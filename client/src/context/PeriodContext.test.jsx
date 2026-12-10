import { describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { MetaProvider } from './MetaContext';
import { PeriodProvider, usePeriod } from './PeriodContext';

vi.mock('../api/meta.api', async () => {
  const { META } = await import('../test/fixtures');
  return { metaApi: { get: vi.fn().mockResolvedValue(META) } };
});

const wrapper = ({ children }) => (
  <MetaProvider>
    <PeriodProvider>{children}</PeriodProvider>
  </MetaProvider>
);

async function setup() {
  const hook = renderHook(() => usePeriod(), { wrapper });
  await waitFor(() => expect(hook.result.current).not.toBeNull());
  return hook;
}

describe('PeriodContext', () => {
  it('rolls over year boundaries', async () => {
    const { result } = await setup();
    act(() => result.current.setPeriod({ month: 12, year: 2026 }));
    act(() => result.current.next());
    expect(result.current.period).toEqual({ month: 1, year: 2027 });
    act(() => result.current.prev());
    expect(result.current.period).toEqual({ month: 12, year: 2026 });
  });

  it('stays inside the years the API accepts', async () => {
    const { result } = await setup();
    act(() => result.current.setPeriod({ month: 12, year: 2100 }));
    expect(result.current.canNext).toBe(false);
    act(() => result.current.next());
    expect(result.current.period).toEqual({ month: 12, year: 2100 });

    act(() => result.current.setPeriod({ month: 1, year: 2000 }));
    expect(result.current.canPrev).toBe(false);
    act(() => result.current.prev());
    expect(result.current.period).toEqual({ month: 1, year: 2000 });

    act(() => result.current.setPeriod({ month: 6, year: 1850 }));
    expect(result.current.period).toEqual({ month: 1, year: 2000 });
  });
});
