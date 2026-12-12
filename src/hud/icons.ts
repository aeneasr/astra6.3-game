// All symbols use the same 32-unit stencil, including the small tool silhouettes.
const paths = {
  airlift: 'M6 3h24v2H20v3h3c4 0 8 5 8 10v2h-5v4h3v3H10v-3h4v-4h-3l-2-4-8-4V5h3l2 5 6 1 2-3h3V5H6Zm15 8v5h7q-2-5-7-5Zm-4 9v4h6v-4Z',
  cell: 'M12 1h8l11 11v8L20 31h-8L1 20v-8Zm6 4L8 18h7l-2 9 11-14h-8Z',
  pulse: 'M20 2a16 16 0 0 1 0 28l-1.6-3a12.6 12.6 0 0 0 0-22ZM16.3 7a10 10 0 0 1 0 18l-1.6-3a6.6 6.6 0 0 0 0-12ZM2 9l11 3a4.2 4.2 0 0 1 0 8L2 23l4-5H1v-4h5Z',
  tag: 'M8 3h16l7 12-7 12H8L1 15Zm2.2 4L5.5 15l4.7 8h11.6l4.7-8-4.7-8ZM12 10h8l3 5-3 5h-8l-3-5Zm-5.8 18H26l-2.2 3H8.4Z',
  tether: 'M4 4h6v12a6 6 0 0 0 12 0V4h6v12a12 12 0 0 1-24 0Zm1 3v2h4V7Zm18 0v2h4V7ZM16 1l4 6-4 6-4-6Z',
  grapple: 'M21 1a6 6 0 0 1 5 9l4 4-4 4-4-4-10 10c-4 4-11 0-10-6l1-8 7 6-4 1c-1 4 2 6 5 3l8-9-3-3-3-3 4-4 1 1Zm0 3a2 2 0 1 0 0 4 2 2 0 1 0 0-4Z',
  jump: 'M2 14 16 2l14 12-3 4-9-8v13h-4V10l-9 8ZM9 26h14v4H9Z',
  aim: 'M14 1h4v4a11 11 0 0 1 9 9h4v4h-4a11 11 0 0 1-9 9v4h-4v-4a11 11 0 0 1-9-9H1v-4h4a11 11 0 0 1 9-9Zm2 7a8 8 0 1 0 0 16 8 8 0 1 0 0-16Zm0 5a3 3 0 1 0 0 6 3 3 0 1 0 0-6Z',
  slow: 'M12 1h9v3h-9ZM16 6a12 12 0 1 0 0 24 12 12 0 1 0 0-24Zm0 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18Zm0 2a7 7 0 1 1-5 12l5-5Z',
  trigger: 'm6 5 7 5L16 1l3 9 8-5-5 8 9 3-9 3 5 8-8-5-3 9-3-9-8 5 5-8-9-3 9-3Zm10 7a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z',
  pause: 'M6 4h7v24H6Zm13 0h7v24h-7Z',
  play: 'M6 3v26l22-13Z',
  back: 'M15 4 3 16l12 12 3-3-7-7h18v-4H11l7-7Z',
  check: 'm2 17 4-4 7 7L26 6l4 4-17 17Z',
  guide: 'M3 4h9q3 0 4 2 1-2 4-2h9v22h-9l-4 2-4-2H3Zm3 4v14h6l2 1V9l-2-1Zm20 0h-6l-2 1v14l2-1h6Z',
  eye: 'M1 16Q16-5 31 16 16 37 1 16Zm15-7a7 7 0 1 0 0 14 7 7 0 1 0 0-14Zm0 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z',
  sound: 'M1 11h6l9-8v26l-9-8H1Zm20-4a11 11 0 0 1 0 18l-2-3a7 7 0 0 0 0-12Zm4-5a17 17 0 0 1 0 28l-2-3a13 13 0 0 0 0-22Z',
  reset: 'M4 3v11h11l-4-4a8 8 0 1 1-3 9H4a12 12 0 1 0 4-12Z',
  mouse: 'M16 1C9 1 5 5 5 12v8c0 7 4 11 11 11s11-4 11-11v-8C27 5 23 1 16 1ZM8 15h16v6c0 4-3 7-8 7s-8-3-8-7Zm9-11q7 1 7 8h-7Z',
}

export type Icon = keyof typeof paths

export function icon(name: Icon) {
  return `<svg viewBox="0 0 32 32" class="i-${name}" fill="currentColor" aria-hidden="true">
    <path d="${paths[name]}" fill-rule="evenodd"/></svg>`
}
