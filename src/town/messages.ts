// Which message shows now. A surprise stays for at least five seconds; other messages replace each other at once.
export interface Messages { say(text: string, kind: 'info' | 'surprise'): void; tick(dt: number): void; current(): string }

const HOLD = 5;

export function newMessages(): Messages {
  let text = '', kind: 'info' | 'surprise' = 'info', age = 0;
  const waiting: { text: string; kind: 'info' | 'surprise' }[] = [];
  const holding = () => kind === 'surprise' && age < HOLD;
  const show = (t: string, k: 'info' | 'surprise') => { text = t; kind = k; age = 0; };
  return {
    say(t, k) {
      if (!holding()) { show(t, k); return; }
      if (k === 'info') { for (let i = waiting.length - 1; i >= 0; i--) if (waiting[i].kind === 'info') waiting.splice(i, 1); }
      waiting.push({ text: t, kind: k });
    },
    tick(dt) {
      age += dt;
      if (!holding() && waiting.length) { const n = waiting.shift()!; show(n.text, n.kind); }
    },
    current: () => text,
  };
}
