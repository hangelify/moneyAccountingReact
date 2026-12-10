import '@/i18n';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { SaveButton } from './SaveButton';

describe('SaveButton', () => {
  it('is small by default', () => {
    render(
      <SaveButton disabled={false} pending={false}>
        Save
      </SaveButton>
    );
    expect(screen.getByRole('button', { name: 'Save' })).toHaveClass('h-8');
  });

  it('takes the field height when asked', () => {
    render(
      <SaveButton disabled={false} pending={false} size="default">
        Save
      </SaveButton>
    );
    expect(screen.getByRole('button', { name: 'Save' })).toHaveClass('h-9');
  });
});
