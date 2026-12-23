// Line illustrations for the sector cards (stroke = currentColor).
const svg = (body: string) =>
  `<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const SECTOR_ICONS: Record<string, string> = {
  // a group of people
  asso: svg(
    '<circle cx="16" cy="16" r="5"/><circle cx="32" cy="16" r="5"/><circle cx="24" cy="12" r="4"/><path d="M7 38c0-6 4-11 9-11s9 5 9 11"/><path d="M23 38c0-6 4-11 9-11s9 5 9 11"/>',
  ),
  // a folder with a document
  cabinet: svg(
    '<path d="M6 14h13l4 4h19v20a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><path d="M16 26h16M16 32h10"/>',
  ),
  // plate, fork and knife
  commerce: svg(
    '<circle cx="24" cy="26" r="11"/><circle cx="24" cy="26" r="6"/><path d="M6 10v8a3 3 0 0 0 3 3v17M9 10v8M12 10v8"/><path d="M41 10c-3 2-4 6-4 10h4v18"/>',
  ),
  // scissors
  beaute: svg(
    '<circle cx="13" cy="35" r="5"/><circle cx="35" cy="35" r="5"/><path d="M16 31 34 9M32 31 14 9"/>',
  ),
  // trowel / tool
  artisan: svg(
    '<path d="M28 20 40 8l0 0a3 3 0 0 1 0 4L30 22"/><path d="M8 40l14-4 10-10-6-6-10 10z"/><path d="M21 27l-3 3"/>',
  ),
};

/** Hourglass whose sand levels are set by setHourglass(). */
export const HOURGLASS = `
<svg viewBox="0 0 120 200" class="hourglass-svg" aria-hidden="true">
  <defs>
    <clipPath id="glass-top"><path d="M22 14 H98 C98 58 66 82 61 100 H59 C54 82 22 58 22 14 Z"/></clipPath>
    <clipPath id="glass-bottom"><path d="M59 100 H61 C66 118 98 142 98 186 H22 C22 142 54 118 59 100 Z"/></clipPath>
  </defs>
  <rect class="hg-sand-top" x="0" y="100" width="120" height="0" clip-path="url(#glass-top)"/>
  <rect class="hg-sand-bottom" x="0" y="186" width="120" height="0" clip-path="url(#glass-bottom)"/>
  <line class="hg-stream" x1="60" y1="98" x2="60" y2="186"/>
  <path class="hg-glass" d="M22 14 H98 C98 58 66 82 61 100 C66 118 98 142 98 186 H22 C22 142 54 118 59 100 C54 82 22 58 22 14 Z"/>
  <rect class="hg-frame" x="10" y="4" width="100" height="10" rx="3"/>
  <rect class="hg-frame" x="10" y="186" width="100" height="10" rx="3"/>
</svg>`;
