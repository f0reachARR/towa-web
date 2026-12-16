const units: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
];

const format = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

// towa の時刻 (`*_ms`、UNIX の ms) を、今からの相対の時刻 (「3 分前」など) にする。
export function relativeTime(ms: number, now = Date.now()): string {
  const diff = (ms - now) / 1000;
  for (const [unit, secs] of units) {
    if (Math.abs(diff) >= secs) {
      return format.format(Math.round(diff / secs), unit);
    }
  }
  return format.format(Math.round(diff), 'second');
}

export function absoluteTime(ms: number): string {
  return new Date(ms).toLocaleString();
}
