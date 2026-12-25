import { cli } from './common.mjs';

// The fixture is defined entirely in integer cents. Bars 64 through 95 have
// zero volume. Bar 96 resumes at the last close with a new high and low.
export function wave() {
  function cents(index) {
    const i = index >= 64 && index < 96 ? 63 : index;
    const triangle = period => Math.abs(i % (2 * period) - period);
    return 10000 + 2 * i + 22 * triangle(31) + 15 * triangle(9) + i * 113 % 79 - 39;
  }
  return Array.from({ length: 256 }, (_, i) => {
    const o = cents(Math.max(0, i - 1)), c = cents(i);
    const flat = i >= 64 && i < 96;
    return {
      time: 1704067200000 + i * 60000,
      open: o / 100,
      high: (flat ? c : Math.max(o, c) + 10 + (i * 13) % 43) / 100,
      low: (flat ? c : Math.min(o, c) - 10 - (i * 19) % 41) / 100,
      close: c / 100,
      volume: flat ? 0 : (1000 + (i * 131) % 701) * (i % 23 === 0 ? 4 : 1),
    };
  });
}

cli(import.meta, [], [], () => console.log(JSON.stringify(wave())));
