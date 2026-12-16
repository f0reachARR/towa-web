import { describe, expect, it, vi } from 'vitest';

import { type LiveState, connectEvents, matching } from './stream';

class FakeSource extends EventTarget {
  readyState = 0;
  closed = false;
  close() {
    this.closed = true;
  }
  emit(name: string, data: string) {
    this.dispatchEvent(new MessageEvent(name, { data }));
  }
}

describe('connectEvents', () => {
  it('hands each kind to the listeners of its prefix and resyncs on open', () => {
    const source = new FakeSource();
    const machine = vi.fn<(data: unknown) => void>();
    const all = vi.fn<(data: unknown) => void>();
    const resync = vi.fn<(data: unknown) => void>();
    const states: LiveState[] = [];
    const stop = connectEvents({
      url: '/api/v1/events/stream',
      listeners: { 'machine.': [machine], '': [all], resync: [resync] },
      onState: (s) => states.push(s),
      kinds: ['machine.created', 'image.ready'],
      createSource: () => source as unknown as EventSource,
    });
    source.dispatchEvent(new Event('open'));
    source.emit('machine.created', '{"seq":1}');
    source.emit('image.ready', '{"seq":2}');
    expect(resync).toHaveBeenCalledTimes(1);
    expect(machine).toHaveBeenCalledWith({ seq: 1 });
    expect(all).toHaveBeenCalledTimes(2);
    expect(states).toEqual(['connecting', 'live']);
    stop();
    expect(source.closed).toBe(true);
  });

  it('never treats resync as a prefix', () => {
    expect(matching({ resync: [() => {}] }, 'resync.x')).toEqual([]);
  });
});
