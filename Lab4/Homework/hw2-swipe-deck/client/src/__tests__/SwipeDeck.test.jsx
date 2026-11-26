import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import SwipeDeck from '../deck/SwipeDeck.jsx';
import { createFakeApi, PROFILES } from './fixtures.js';

// Card heading is "Name, age" — compare the name part only.
const topCardName = () => screen.getByRole('heading', { level: 2 }).textContent.split(',')[0];
const score = () => screen.getByTestId('score').textContent;

function setup(api = createFakeApi()) {
  const user = userEvent.setup();
  render(<SwipeDeck profiles={PROFILES} api={api} />);
  return { user, api };
}

describe('HW2 deck state: queue + LIFO undo + derived score', () => {
  it('starts on the first profile with score 0', () => {
    setup();
    expect(topCardName()).toBe('Minh Anh');
    expect(score()).toBe('0');
  });

  it('swipe ×3 then undo ×3 restores cards in exact reverse order and score 0', async () => {
    const { user, api } = setup();
    await user.click(screen.getByRole('button', { name: /^like/i }));
    await user.click(screen.getByRole('button', { name: /^nope/i }));
    await user.click(screen.getByRole('button', { name: /^super like/i }));
    expect(score()).toBe('30');
    expect(screen.getByText(/no more profiles/i)).toBeInTheDocument();

    const undo = screen.getByRole('button', { name: /undo last swipe/i });
    await user.click(undo);
    expect(topCardName()).toBe('Thu Trang');
    expect(score()).toBe('5');
    await user.click(undo);
    expect(topCardName()).toBe('Quoc Bao');
    await user.click(undo);
    expect(topCardName()).toBe('Minh Anh');
    expect(score()).toBe('0');
    expect(undo).toBeDisabled();

    expect(api.postSwipe).toHaveBeenCalledTimes(3);
    expect(api.deleteSwipe.mock.calls.map(([id]) => id)).toEqual(['s3', 's2', 's1']);
  });

  it('announces actions and score in a polite live region', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /^like/i }));
    expect(screen.getByTestId('announcer')).toHaveTextContent('Liked Minh Anh. Score 10.');
  });
});

describe('HW2 keyboard listener', () => {
  it('ArrowRight / ArrowLeft / ArrowUp swipe and Backspace undoes', async () => {
    const { user, api } = setup();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(api.postSwipe).toHaveBeenLastCalledWith({ profileId: 'a1', direction: 'right' }));
    await user.keyboard('{ArrowLeft}');
    await waitFor(() => expect(api.postSwipe).toHaveBeenLastCalledWith({ profileId: 'b2', direction: 'left' }));
    await user.keyboard('{ArrowUp}');
    await waitFor(() => expect(api.postSwipe).toHaveBeenLastCalledWith({ profileId: 'c3', direction: 'up' }));
    expect(score()).toBe('30');
    await user.keyboard('{Backspace}');
    expect(topCardName()).toBe('Thu Trang');
  });

  it('ignores keys typed into a text field', async () => {
    const user = userEvent.setup();
    const api = createFakeApi();
    render(
      <>
        <label htmlFor="note">Note</label>
        <input id="note" />
        <SwipeDeck profiles={PROFILES} api={api} />
      </>
    );
    await user.click(screen.getByLabelText('Note'));
    await user.keyboard('{ArrowRight}{Backspace}');
    expect(api.postSwipe).not.toHaveBeenCalled();
    expect(topCardName()).toBe('Minh Anh');
  });
});

describe('HW2 pointer listener', () => {
  const card = () => screen.getByTestId('swipe-card');

  it('drag right by 80px swipes right', async () => {
    const { api } = setup();
    fireEvent.pointerDown(card(), { clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(card(), { clientX: 180, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(card(), { clientX: 180, clientY: 100, pointerId: 1 });
    await waitFor(() => expect(api.postSwipe).toHaveBeenCalledWith({ profileId: 'a1', direction: 'right' }));
    expect(topCardName()).toBe('Quoc Bao');
  });

  it('drag up by 90px is a super like', async () => {
    const { api } = setup();
    fireEvent.pointerDown(card(), { clientX: 100, clientY: 200, pointerId: 1 });
    fireEvent.pointerUp(card(), { clientX: 105, clientY: 110, pointerId: 1 });
    await waitFor(() => expect(api.postSwipe).toHaveBeenCalledWith({ profileId: 'a1', direction: 'up' }));
  });

  it('a 20px drag snaps back and changes nothing', () => {
    const { api } = setup();
    fireEvent.pointerDown(card(), { clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(card(), { clientX: 120, clientY: 100, pointerId: 1 });
    expect(api.postSwipe).not.toHaveBeenCalled();
    expect(topCardName()).toBe('Minh Anh');
  });

  it('pointerup without a pointerdown does not throw', () => {
    // React reports errors thrown inside event handlers via window `error` (reportError),
    // so `fireEvent` itself never throws — listen for the error event instead.
    const errors = [];
    const onError = (event) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener('error', onError);
    const { api } = setup();
    try {
      fireEvent.pointerUp(card(), { clientX: 400, clientY: 100, pointerId: 1 });
    } finally {
      window.removeEventListener('error', onError);
    }
    expect(errors).toEqual([]);
    expect(api.postSwipe).not.toHaveBeenCalled();
  });

  it('pointercancel resets the gesture', () => {
    const { api } = setup();
    fireEvent.pointerDown(card(), { clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerCancel(card(), { pointerId: 1 });
    fireEvent.pointerUp(card(), { clientX: 300, clientY: 100, pointerId: 1 });
    expect(api.postSwipe).not.toHaveBeenCalled();
  });
});

describe('HW2 optimistic persistence with rollback', () => {
  it('rolls the card back and shows an alert when POST fails', async () => {
    const api = createFakeApi();
    api.postSwipe.mockRejectedValueOnce(new Error('Failed to fetch'));
    const { user } = setup(api);
    await user.click(screen.getByRole('button', { name: /^like/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not save.*minh anh/i);
    expect(topCardName()).toBe('Minh Anh');
    expect(score()).toBe('0');
  });

  it('restores the swipe when DELETE fails', async () => {
    const api = createFakeApi();
    api.deleteSwipe.mockRejectedValueOnce(new Error('HTTP 500'));
    const { user } = setup(api);
    await user.click(screen.getByRole('button', { name: /^like/i }));
    await user.click(screen.getByRole('button', { name: /undo last swipe/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not undo/i);
    expect(topCardName()).toBe('Quoc Bao');
    expect(score()).toBe('10');
  });

  it('undo is disabled while the last swipe is still being saved', async () => {
    const api = createFakeApi();
    let resolve;
    api.postSwipe.mockImplementationOnce(() => new Promise((r) => (resolve = r)));
    const { user } = setup(api);
    await user.click(screen.getByRole('button', { name: /^like/i }));
    expect(screen.getByRole('button', { name: /undo last swipe/i })).toBeDisabled();
    await act(async () => resolve({ id: 's9' }));
    expect(screen.getByRole('button', { name: /undo last swipe/i })).toBeEnabled();
  });
});

describe('HW2 accessibility', () => {
  it('every icon button has an accessible name and axe finds no violations', async () => {
    const { container } = render(<SwipeDeck profiles={PROFILES} api={createFakeApi()} />);
    for (const button of screen.getAllByRole('button')) {
      expect(button).toHaveAccessibleName();
    }
    const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
    expect(violations.map((v) => v.id)).toEqual([]);
  });
});
