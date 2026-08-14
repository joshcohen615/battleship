import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from './App';
import { AI_TURN_DELAY_MS } from './state/useGame';

function grids() {
  return {
    own: screen.getByRole('grid', { name: 'Your waters' }),
    enemy: screen.getByRole('grid', { name: 'Enemy waters' }),
  };
}

describe('App', () => {
  it('shows two 10x10 boards and the placement panel', () => {
    render(<App />);
    const { own, enemy } = grids();
    expect(within(own).getAllByRole('gridcell')).toHaveLength(100);
    expect(within(enemy).getAllByRole('gridcell')).toHaveLength(100);
    expect(screen.getByRole('heading', { name: 'Place your fleet' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Start game/ })).toBeDisabled();
  });

  it('places the selected ship where the player clicks', async () => {
    const user = userEvent.setup();
    render(<App />);
    const { own } = grids();

    await user.click(within(own).getByRole('gridcell', { name: /^A1,/ }));

    expect(within(own).getByRole('gridcell', { name: 'A1, your Carrier' })).toBeInTheDocument();
    expect(within(own).getByRole('gridcell', { name: 'E1, your Carrier' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/Carrier placed at A1/);
  });

  it('explains why an invalid placement was refused', async () => {
    const user = userEvent.setup();
    render(<App />);
    const { own } = grids();

    await user.click(within(own).getByRole('gridcell', { name: /^H1,/ }));

    expect(screen.getByRole('status')).toHaveTextContent(/hang off the board/);
    expect(within(own).queryByRole('gridcell', { name: /your Carrier/ })).toBeNull();
  });

  it('rotates with the R key', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.keyboard('r');
    expect(screen.getByRole('button', { name: /Rotate \(vertical\)/ })).toBeInTheDocument();
  });

  it('randomizes a fleet, starts the battle and takes alternating turns', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Randomize' }));
    await user.click(screen.getByRole('button', { name: 'Start game' }));

    expect(screen.getByText('Your turn')).toBeInTheDocument();
    const { own, enemy } = grids();

    // The enemy fleet must stay hidden until it is sunk.
    expect(within(enemy).queryByRole('gridcell', { name: /your /i })).toBeNull();
    expect(enemy.querySelectorAll('.cell--ship')).toHaveLength(0);
    expect(own.querySelectorAll('.cell--ship').length).toBeGreaterThan(0);

    await user.click(within(enemy).getByRole('gridcell', { name: /^E5,/ }));
    expect(screen.getByText("AI's turn")).toBeInTheDocument();
    expect(within(enemy).getByRole('gridcell', { name: /^E5, (hit|miss|sunk)/ })).toBeInTheDocument();

    await waitFor(
      () => expect(screen.getByText('Your turn')).toBeInTheDocument(),
      { timeout: AI_TURN_DELAY_MS * 4 },
    );
    // The AI's shot is visible on the player's board.
    expect(own.querySelectorAll('.cell--miss, .cell--hit, .cell--sunk')).toHaveLength(1);
  });

  it('answers a shot clicked during the AI turn instead of staying silent', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Randomize' }));
    await user.click(screen.getByRole('button', { name: 'Start game' }));

    const { enemy } = grids();
    await user.click(within(enemy).getByRole('gridcell', { name: /^E5,/ }));
    await user.click(within(enemy).getByRole('gridcell', { name: /^G7,/ }));

    expect(screen.getByRole('status')).toHaveTextContent(/Hold fire/);
    expect(within(enemy).getByRole('gridcell', { name: /^G7, not fired at yet/ })).toBeInTheDocument();
  });

  it('drops the placement preview when the game restarts', async () => {
    const user = userEvent.setup();
    render(<App />);
    const { own } = grids();

    // Moving the keyboard cursor onto an invalid origin paints a rejected preview...
    const cell = within(own).getByRole('gridcell', { name: /^J5,/ });
    await act(async () => cell.focus());
    expect(own.querySelectorAll('.cell--preview-invalid').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Randomize' }));
    await user.click(screen.getByRole('button', { name: 'Start game' }));
    await user.click(screen.getByRole('button', { name: 'Restart game' }));

    // ...which must not survive onto the fresh board.
    expect(grids().own.querySelectorAll('.cell--preview-invalid')).toHaveLength(0);
  });

  it('reports ships as not placed until they are on the board', async () => {
    const user = userEvent.setup();
    render(<App />);
    const fleet = screen.getByRole('region', { name: 'Your fleet' });

    expect(within(fleet).getAllByText('Not placed')).toHaveLength(5);

    await user.click(within(grids().own).getByRole('gridcell', { name: /^A1,/ }));

    expect(within(fleet).getAllByText('Not placed')).toHaveLength(4);
    expect(within(fleet).getByText('5/5 afloat')).toBeInTheDocument();
  });

  it('restarts back to placement', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: 'Randomize' }));
    await user.click(screen.getByRole('button', { name: 'Start game' }));
    await user.click(screen.getByRole('button', { name: 'Restart game' }));

    expect(screen.getByRole('heading', { name: 'Place your fleet' })).toBeInTheDocument();
    expect(grids().own.querySelectorAll('.cell--ship')).toHaveLength(0);
  });
});
