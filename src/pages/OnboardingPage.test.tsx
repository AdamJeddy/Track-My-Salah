import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { OnboardingPage } from './OnboardingPage';

describe('first-week onboarding', () => {
  it('keeps first-run help available without blocking tracker access', () => {
    const markup = renderToStaticMarkup(
      <MemoryRouter>
        <OnboardingPage />
      </MemoryRouter>,
    );

    expect(markup).toContain('How tracking works');
    expect(markup).toContain('A few helpful details');
    expect(markup).toContain('Prayed or Jamah');
    expect(markup).toContain('Strict on-time streaks');
    expect(markup).toContain('Keep a local backup');
    expect(markup).toContain('Get Started');
  });
});
