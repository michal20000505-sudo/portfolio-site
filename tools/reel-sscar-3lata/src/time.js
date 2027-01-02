// Czas: równe 120 BPM, siatka zdjęta z utworu po skróceniu wstępu o 2 s (prep/music_edit.py). Sekundy.
export const DUR = 50;
export const B = k => 0.08 + 0.5 * k;                   // uderzenie nr k
export const Y24 = B(12), Y25 = B(28), Y26 = B(44);     // wejścia kolejnych lat: 6,08 / 14,08 / 22,08
export const SPIN = B(56), STOP = B(60);                // licznik wiruje, na ciszy staje: 30,08
export const THX = [32.09, 34.09, 36.09, 38.09, 40.09]; // nuty fortepianu: podziękowania
export const ACC = [42.08, 44.09, 46.08];               // trzy akcenty: trzy świece
export const SPARKS = [[.10, .55], [1.10, .6], [2.10, 1.0], [2.18, .5], [3.10, .9], [3.60, .6], [4.10, 1.3], [4.18, .7], [4.60, .9], [5.10, 1.3], [5.35, 1.1], [5.60, 1.6], [5.72, 1.2], [5.84, 1.8], [5.94, 2.2], [6.02, 3.0]];
export const KICKS = Array.from({ length: 48 }, (_, i) => B(12 + i));
