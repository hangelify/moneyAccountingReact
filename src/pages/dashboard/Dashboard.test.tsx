import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  MemoryRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import type { ReactElement } from 'react';
import { Dashboard } from './Dashboard';
import { DashboardIndexRedirect } from './DashboardIndexRedirect';

function LocationProbe(): ReactElement {
  const { pathname, search } = useLocation();
  return <output data-testid="loc">{`${pathname}|${search}`}</output>;
}

function renderAt(url: string): void {
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/dashboard" element={<Dashboard />}>
          <Route index element={<DashboardIndexRedirect />} />
          <Route path="limits" element={<div>limits content</div>} />
          <Route path="spending" element={<div>spending content</div>} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
      <LocationProbe />
    </MemoryRouter>
  );
}

const loc = (): string => screen.getByTestId('loc').textContent;

describe('Dashboard route tabs', () => {
  it('redirects the index to limits and marks the tab active', () => {
    renderAt('/dashboard');
    expect(loc()).toBe('/dashboard/limits|');
    expect(screen.getByRole('link', { name: 'Budget limits' })).toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  it('redirects legacy spending params to the spending tab', () => {
    renderAt('/dashboard?period=quarter&anchor=2026-08-01&category=c1');
    expect(loc()).toBe(
      '/dashboard/spending|?period=quarter&anchor=2026-08-01&category=c1'
    );
  });

  it('redirects limits params to the limits tab', () => {
    renderAt('/dashboard?type=YEARLY&date=2026-01-01');
    expect(loc()).toBe('/dashboard/limits|?type=YEARLY&date=2026-01-01');
  });

  it('redirects unknown sub-paths to limits', () => {
    renderAt('/dashboard/foo');
    expect(loc()).toBe('/dashboard/limits|');
  });

  it('switches to spending without params', () => {
    renderAt('/dashboard/limits?type=YEARLY&date=2026-01-01');
    fireEvent.click(screen.getByRole('link', { name: 'Spending analysis' }));
    expect(loc()).toBe('/dashboard/spending|');
  });
});
