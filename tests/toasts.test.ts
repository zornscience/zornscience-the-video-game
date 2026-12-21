import { describe, expect, it } from 'vitest';
import { ToastLane } from '../src/toasts';

const MS = 2600;
const lane = () => new ToastLane<string>(MS);

describe('caption lane messages', () => {
  it('shows a message for its full time, then nothing', () => {
    const l = lane();
    l.push({ key: 'a', rank: 3 }, 1000);
    expect(l.current(1000)).toBe('a');
    expect(l.current(1000 + MS - 1)).toBe('a');
    expect(l.current(1000 + MS)).toBeNull();
  });

  it('a message with its own time shows for that long, and the next goes back to the usual', () => {
    const l = lane();
    l.push({ key: 'how', rank: 6, ms: 5000 }, 0);
    l.push({ key: 'next', rank: 3 }, 1000);
    expect(l.current(4999)).toBe('how');
    expect(l.current(5000)).toBe('next');
    expect(l.current(5000 + MS)).toBeNull();
  });

  it('a more important message replaces the one showing', () => {
    const l = lane();
    l.push({ key: 'low', rank: 3 }, 0);
    l.push({ key: 'high', rank: 6 }, 500);
    expect(l.current(500)).toBe('high');
    expect(l.current(500 + MS - 1)).toBe('high');
    expect(l.current(500 + MS)).toBeNull();
  });

  it('a less important message waits, then shows for its full time', () => {
    // The checkpoint stamp followed a second later by the goggles pickup.
    const l = lane();
    l.push({ key: 'checkpoint', rank: 6 }, 0);
    l.push({ key: 'goggles', rank: 3 }, 1000);
    expect(l.current(1000)).toBe('checkpoint');
    expect(l.current(MS - 1)).toBe('checkpoint');
    expect(l.current(MS)).toBe('goggles');
    expect(l.current(2 * MS - 1)).toBe('goggles');
    expect(l.current(2 * MS)).toBeNull();
  });

  it('a waiting message still gets its full time when the lane is next looked at late', () => {
    const l = lane();
    l.push({ key: 'first', rank: 6 }, 0);
    l.push({ key: 'second', rank: 3 }, 100);
    expect(l.current(MS + 400)).toBe('second');
    expect(l.current(2 * MS + 399)).toBe('second');
    expect(l.current(2 * MS + 400)).toBeNull();
  });

  it('waiting messages show most important first, and in arrival order among equals', () => {
    const l = lane();
    l.push({ key: 'top', rank: 8 }, 0);
    l.push({ key: 'c', rank: 2 }, 10);
    l.push({ key: 'a', rank: 4 }, 20);
    l.push({ key: 'b', rank: 4 }, 30);
    expect(l.current(MS)).toBe('a');
    expect(l.current(2 * MS)).toBe('b');
    expect(l.current(3 * MS)).toBe('c');
    expect(l.current(4 * MS)).toBeNull();
  });

  it('keeps at most three waiting, dropping the least important', () => {
    const l = lane();
    l.push({ key: 'top', rank: 9 }, 0);
    l.push({ key: 'w2', rank: 2 }, 1);
    l.push({ key: 'w5', rank: 5 }, 2);
    l.push({ key: 'w4', rank: 4 }, 3);
    l.push({ key: 'w3', rank: 3 }, 4);
    expect(l.current(MS)).toBe('w5');
    expect(l.current(2 * MS)).toBe('w4');
    expect(l.current(3 * MS)).toBe('w3');
    expect(l.current(4 * MS)).toBeNull();
  });

  it('a message can be made to give way: it ends at once and the next one waiting shows for its full time', () => {
    const l = lane();
    l.push({ key: 'station', rank: 6 }, 0);
    l.push({ key: 'goggles', rank: 3 }, 100);
    l.giveWay(['station'], 400);
    expect(l.current(400)).toBe('goggles');
    expect(l.current(400 + MS - 1)).toBe('goggles');
    expect(l.current(400 + MS)).toBeNull();
  });

  it('giving way leaves other messages alone, and removes a waiting copy too', () => {
    const l = lane();
    l.push({ key: 'bell', rank: 8 }, 0);
    l.push({ key: 'station', rank: 6 }, 100);
    l.giveWay(['station'], 200);
    expect(l.current(200)).toBe('bell');
    expect(l.current(MS)).toBeNull();
    // Nothing showing: nothing happens.
    l.giveWay(['station'], MS + 1);
    expect(l.current(MS + 1)).toBeNull();
  });

  it('a waiting message can be dropped when it stops being true', () => {
    const l = lane();
    l.push({ key: 'checkpoint', rank: 6 }, 0);
    l.push({ key: 'goggles', rank: 3 }, 100);
    l.push({ key: 'coffee', rank: 4 }, 200);
    l.dropWaiting(['goggles']);
    expect(l.current(MS)).toBe('coffee');
    expect(l.current(2 * MS)).toBeNull();
  });

  it('dropWaiting with no names empties the queue but keeps the message showing', () => {
    const l = lane();
    l.push({ key: 'bell', rank: 8 }, 0);
    l.push({ key: 'goggles', rank: 3 }, 100);
    l.dropWaiting();
    expect(l.current(200)).toBe('bell');
    expect(l.current(MS)).toBeNull();
  });

  it('the same message again restarts its time instead of queueing twice', () => {
    const l = lane();
    l.push({ key: 'top', rank: 8 }, 0);
    l.push({ key: 'x', rank: 3 }, 10);
    l.push({ key: 'x', rank: 3 }, 20);
    expect(l.current(MS)).toBe('x');
    expect(l.current(2 * MS)).toBeNull();
    l.push({ key: 'top', rank: 8 }, 3 * MS);
    l.push({ key: 'top', rank: 8 }, 3 * MS + 1000);
    expect(l.current(4 * MS + 999)).toBe('top');
    expect(l.current(4 * MS + 1000)).toBeNull();
  });

  it('clear removes everything', () => {
    const l = lane();
    l.push({ key: 'a', rank: 8 }, 0);
    l.push({ key: 'b', rank: 3 }, 10);
    l.clear();
    expect(l.current(20)).toBeNull();
    expect(l.current(MS)).toBeNull();
  });
});
