// cursorFor covers all six states; the sink writes the DOM only when the state changes.
import { describe, expect, it } from 'vitest';
import { CURSOR_IMG, type CursorState, createCursorSink, cursorFor, cursorValue } from './cursor.ts';

describe('cursorFor', () => {
  it('maps hit and mode to the six states', () => {
    expect(cursorFor('none', 'normal')).toBe('default');
    expect(cursorFor('own', 'normal')).toBe('select');
    expect(cursorFor('enemy', 'normal')).toBe('attack');
    expect(cursorFor('drop', 'normal')).toBe('pickup');
    expect(cursorFor('none', 'aim')).toBe('target');
    expect(cursorFor('none', 'placeBlocked')).toBe('invalid');
    expect(cursorFor('none', 'aimBlocked')).toBe('invalid');
  });
  it('modes override what is under the pointer', () => {
    expect(cursorFor('enemy', 'aim')).toBe('target');
    expect(cursorFor('own', 'place')).toBe('default');
    expect(cursorFor('drop', 'placeBlocked')).toBe('invalid');
  });
  it('every state has an image; only the arrow has no cursor value', () => {
    const all: CursorState[] = ['default', 'select', 'attack', 'pickup', 'target', 'invalid'];
    for (const s of all) expect(CURSOR_IMG[s]).toBeTruthy();
    expect(cursorValue('default')).toBe('');
    for (const s of all.slice(1)) expect(cursorValue(s)).toMatch(/^url\("data:image\/svg\+xml,.+"\) 16 16, auto$/);
  });
});

describe('cursor sink', () => {
  it('writes on every switch between two states', () => {
    let writes = 0;
    const sink = createCursorSink(() => writes++);
    for (let i = 0; i < 100; i++) sink(i % 2 ? 'attack' : 'select');
    expect(writes).toBe(100);
  });
  it('writes once while one state is held', () => {
    let writes = 0;
    const sink = createCursorSink(() => writes++);
    for (let i = 0; i < 100; i++) sink('target');
    expect(writes).toBe(1);
  });
  it('the arrow is the start state: no write while it holds', () => {
    let writes = 0;
    const sink = createCursorSink(() => writes++);
    for (let i = 0; i < 100; i++) sink('default');
    expect(writes).toBe(0);
  });
});
