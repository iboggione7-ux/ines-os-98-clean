/**
 * ExpTile unit tests — verify the onError → placeholder fallback path.
 *
 * These tests exist to catch regressions where a refactor silently removes the
 * imgError state, the onError handler, or the showPlaceholder branch, which
 * would cause broken image tiles instead of the green placeholder.
 */
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { ExpTile } from './Sustainability';

// ── helpers ───────────────────────────────────────────────────────────────────

function renderTile(overrides: Partial<Parameters<typeof ExpTile>[0]> = {}) {
  // Use 'in' check so an explicitly-passed `null` is not replaced by the default.
  const src = 'src' in overrides
    ? overrides.src!
    : '/api/sustainability/experiments/0/photo';
  return render(
    <ExpTile
      src={src}
      titleEs={overrides.titleEs ?? 'Experimento 01'}
      titleEn={overrides.titleEn ?? 'Experiment 01'}
      descEs={overrides.descEs ?? null}
      descEn={overrides.descEn ?? null}
      isEs={overrides.isEs ?? false}
    />,
  );
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('ExpTile', () => {
  it('renders the img element when src is provided and no error has occurred', () => {
    renderTile({ src: '/api/sustainability/experiments/0/photo' });

    const img = screen.getByRole('img');
    expect(img).toBeInTheDocument();
    // The green placeholder emoji must NOT be visible
    expect(screen.queryByText('🔬')).not.toBeInTheDocument();
  });

  it('replaces the img with the green placeholder when onError fires', () => {
    renderTile({ src: '/api/sustainability/experiments/0/photo' });

    const img = screen.getByRole('img');
    // Simulate the browser failing to load the image (e.g. 504 from the proxy)
    fireEvent.error(img);

    // The img should be gone
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    // The placeholder emoji must now be visible
    expect(screen.getByText('🔬')).toBeInTheDocument();
  });

  it('shows the placeholder immediately when src is null (no photo uploaded yet)', () => {
    renderTile({ src: null });

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('🔬')).toBeInTheDocument();
  });

  it('resets the error state when the src prop changes to a new URL', async () => {
    const { rerender } = renderTile({
      src: '/api/sustainability/experiments/0/photo',
    });

    // Trigger an error on the first URL
    fireEvent.error(screen.getByRole('img'));
    expect(screen.getByText('🔬')).toBeInTheDocument();

    // Admin uploads a replacement — src prop changes
    rerender(
      <ExpTile
        src="/api/sustainability/experiments/0/photo?v=2"
        titleEs="Experimento 01"
        titleEn="Experiment 01"
        descEs={null}
        descEn={null}
        isEs={false}
      />,
    );

    // Should show the img again (no longer in error state)
    expect(screen.getByRole('img')).toBeInTheDocument();
    expect(screen.queryByText('🔬')).not.toBeInTheDocument();
  });
});
