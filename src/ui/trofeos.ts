/** Los trofeos dibujados, uno por caudillo: cuelgan de su argolla, en tres tonos (`a`, chapa; `b`, pintura de su tribu; `c`, sombra). La silueta es el mismo dibujo de un solo color. */
const D: readonly string[] = [
  /* pinza */ '<path class="a" d="M16 8h8v7h-8z"/><path class="b" d="M16 14C6 15 3 24 8 32l6 5 1-5-3-5 4-2-3-3 5-2zM24 14c10 1 13 10 8 18l-6 5-1-5 3-5-4-2 3-3-5-2z"/><path class="c" d="M17 15h6v5l-3 3-3-3z"/>',
  /* dentadura */ '<path class="b" d="M4 17c0 13 7 19 16 19s16-6 16-19h-6c0 8-4 12-10 12S10 25 10 17z"/><path class="a" d="M5 17l2-8 3 8zM10 23l2-9 4 12zM17 28l3-11 3 11zM24 26l4-12 2 9zM30 17l3-8 2 8z"/><path class="c" d="M12 31h16l-3 3H15z"/>',
  /* maza */ '<path class="a" d="M17 7h6v16h-6z"/><path class="b" d="M9 21h22v14H9z"/><path class="c" d="M12 23h2v10h-2zM17 23h2v10h-2zM22 23h2v10h-2zM27 23h2v10h-2z"/><path class="a" d="M7 19h26v3H7zM7 34h26v3H7z"/>',
  /* broca */ '<path class="a" d="M14 7h12v5H14z"/><path class="b" d="M10 12h20L20 38z"/><path class="c" d="M11 15l18-2-1 3-16 3zM13 21l14-3-1 3-12 3zM15 27l9-2-1 3-7 2z"/>',
  /* yunque */ '<path class="a" d="M18 7h4v9h-4z"/><path class="b" d="M3 16h32v4c-6 0-9 3-9 7H14c0-5-5-6-11-11z"/><path class="c" d="M14 27h12v3H14z"/><path class="a" d="M10 30h20v6H10z"/>',
  /* pinzas de batería */ '<path class="b" d="M9 8l5-1 4 14-4 3zM31 8l-5-1-4 14 4 3z"/><path class="c" d="M17 18h6v5h-6z"/><path class="a" d="M14 22l5 2v13l-6-5zM26 22l-5 2v13l6-5z"/><path class="c" d="M16 27l3 1-3 1zM24 27l-3 1 3 1z"/>',
  /* sello */ '<path class="b" d="M16 7h8l1 6-3 4v8h-4v-8l-3-4z"/><path class="a" d="M9 25h22v7H9z"/><path class="c" d="M7 32h26v4H7z"/>',
  /* guillotina */ '<path class="a" d="M7 7h26v5H7z"/><path class="b" d="M9 12h22v13L9 34z"/><path class="c" d="M12 15h4v4h-4zM18 15h4v4h-4zM24 15h4v4h-4z"/><path class="a" d="M9 31l22-9v4L9 37z"/>',
  /* ancla */ '<path class="b" d="M17.5 9h5v26h-5zM11 13h18v4H11z"/><path class="a" d="M4 23l8 1-3 2c2 4 6 6 11 6s9-2 11-6l-3-2 8-1c0 9-8 15-16 15S4 32 4 23z"/>',
  /* bola */ '<path class="a" d="M18.5 5h3v10h-3z"/><path class="c" d="M15 12h10v4H15z"/><circle class="b" cx="20" cy="26" r="11"/><path class="a" d="M9.5 24h21v4h-21z"/><path class="c" d="M12 25h2v2h-2zM19 25h2v2h-2zM26 25h2v2h-2z"/>',
  /* pistón */ '<path class="b" d="M10 7h20v11H10z"/><path class="c" d="M10 9.5h20v2H10zM10 13.5h20v2H10z"/><path class="a" d="M17 18h6v11h-6z"/><circle class="b" cx="20" cy="32" r="6"/><circle class="c" cx="20" cy="32" r="2.5"/>',
  /* machete */ '<path class="b" d="M17 6h6v9h-6z"/><path class="c" d="M14 15h12v2.5H14z"/><path class="a" d="M16 17h9c3 6 4 13 1 20-6-1-10-5-10-10z"/><path class="c" d="M17 19h1.5v8c0 3 2 5 4 6-3 0-5.5-3-5.5-6z"/>',
  /* incensario */ '<path class="a" d="M19.2 3h1.6v9h-1.6zM19.5 7L10 20l1.2.8L20 8.5l8.8 12.300L30 20z"/><path class="b" d="M9 20h22c0 9-4 13-8 14v3h-6v-3c-4-1-8-5-8-14zM13 18c1-4 4-6 7-6s6 2 7 6z"/><path class="c" d="M13 23h3v5h-3zM18.5 23h3v5h-3zM24 23h3v5h-3z"/>',
  /* agujas y ovillo */ '<path class="a" d="M10 8l3-1 17 28 1 4-4-3zM30 8l-3-1-17 28-1 4 4-3z"/><circle class="b" cx="20" cy="24" r="9"/><circle class="b" cx="11" cy="7" r="3"/><circle class="b" cx="29" cy="7" r="3"/><path class="c" d="M12 22c5-4 11-4 16 0l-1 2c-4-3-10-3-14 0zM12 28c5-4 11-4 16 0l-2 2c-4-3-8-3-12 0z"/>',
];
const ARO = '<circle cx="20" cy="4.5" r="2.8" fill="none" stroke-width="1.6" class="r"/>';
export const trofeo = (n: number, silueta = false) => `<svg class="tro-dib${silueta ? ' sil' : ''}" viewBox="0 0 40 40" aria-hidden="true">${ARO}${D[n] ?? ''}</svg>`;
