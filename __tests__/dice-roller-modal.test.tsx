import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { DiceRollerModal } from '@/components/character-sheet/dice-roller-modal';

describe('DiceRollerModal', () => {
  it('renders only attack and damage sections when only those are provided', () => {
    render(
      <DiceRollerModal
        isOpen={true}
        onClose={vi.fn()}
        title="Raio de Fogo"
        attackBonus={7}
        damageRolls={[{ diceFormula: '2d10', damageType: 'FIRE' }]}
      />
    );

    expect(screen.getByText('Rolar Ataque')).toBeTruthy();
    expect(screen.getByText('Rolar Dano')).toBeTruthy();
    expect(screen.queryByText('Rolar Salvaguarda')).toBeNull();
    expect(screen.queryByText('Rolar Cura')).toBeNull();
    expect(screen.queryByText('Rolar PV Temporários')).toBeNull();
  });

  it('renders separate save, healing, and temp HP sections and auto-applies self effects on roll', () => {
    const onApplyHealing = vi.fn();
    const onApplyTempHp = vi.fn();

    render(
      <DiceRollerModal
        isOpen={true}
        onClose={vi.fn()}
        title="Vitalidade Falsa"
        saveAbility="CONSTITUTION"
        saveDc={14}
        saveEffect="HALF"
        healingRolls={[{ diceFormula: '1d4+3', damageType: 'HEALING' }]}
        tempHpRolls={[{ diceFormula: '1d4+4', damageType: 'TEMP_HP' }]}
        autoApplyHealing={true}
        autoApplyTempHp={true}
        onApplyHealing={onApplyHealing}
        onApplyTempHp={onApplyTempHp}
      />
    );

    expect(screen.getByText(/Salvaguarda de Constituição • CD 14/)).toBeTruthy();
    expect(screen.getByText('Rolar Salvaguarda')).toBeTruthy();
    expect(screen.queryByText('Rolar Ataque')).toBeNull();
    expect(screen.queryByText('Rolar Dano')).toBeNull();

    fireEvent.click(screen.getByText('Rolar Cura'));
    expect(onApplyHealing).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Aplicado automaticamente \(\+\d+ PV\)/)).toBeTruthy();

    fireEvent.click(screen.getByText('Rolar PV Temporários'));
    expect(onApplyTempHp).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Aplicado automaticamente \(\+\d+ PV Temp\)/)).toBeTruthy();
  });

  it('allows choosing damage type from dropdown before rolling (e.g., Chromatic Orb)', () => {
    render(
      <DiceRollerModal
        isOpen={true}
        onClose={vi.fn()}
        title="Orbe Cromático"
        attackBonus={6}
        damageRolls={[
          {
            diceFormula: '3d8',
            damageType: 'ACID',
            damageTypeOptions: ['ACID', 'COLD', 'FIRE', 'LIGHTNING', 'POISON', 'THUNDER'],
          },
        ]}
      />
    );

    const select = screen.getByLabelText('Tipo de Dano (3d8)') as HTMLSelectElement;
    expect(select.value).toBe('ACID');

    fireEvent.change(select, { target: { value: 'LIGHTNING' } });
    fireEvent.click(screen.getByText('Rolar Dano'));

    expect(screen.getByText(/Elétrico \(3d8\):/)).toBeTruthy();
  });
});
