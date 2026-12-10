import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { MetaProvider } from '../context/MetaContext';
import { PeriodProvider } from '../context/PeriodContext';

/**
 * Renders inside the real Meta/Period providers. Tests must mock
 * '../api/meta.api' (see fixtures) so MetaProvider resolves; use findBy*.
 */
export function renderWithProviders(ui, { route = '/', wrap = (node) => node } = {}) {
  return render(
    <MemoryRouter initialEntries={[route]}>
      <MetaProvider>
        <PeriodProvider>{wrap(ui)}</PeriodProvider>
      </MetaProvider>
    </MemoryRouter>,
  );
}
