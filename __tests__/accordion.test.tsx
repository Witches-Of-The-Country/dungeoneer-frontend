import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Accordion } from '@/components/ui/accordion';

describe('Accordion', () => {
  it('renders collapsed by default and toggles expanded/collapsed on header click', () => {
    render(
      <Accordion title="Evocação" count={2}>
        <div>Bola de Fogo</div>
      </Accordion>
    );

    const trigger = screen.getByRole('button', { name: /Evocação/i });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.queryByText('Bola de Fogo')).toBeNull();

    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Bola de Fogo')).toBeTruthy();

    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Bola de Fogo')).toBeNull();
  });
});
