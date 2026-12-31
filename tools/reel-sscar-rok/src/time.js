// Czas: siatka zdjęta z utworu (music.wav po cięciu). Wszystko w sekundach.
export const DUR = 42;
export const HIT = 4.076;                               // pierwsze pełne uderzenie: światła w hali
const PA = 0.4825, PC = 60 / 126;
export const A = a => HIT + PA * a;                     // część A: 16 beatów, 124,35 BPM
export const DROP = 15.660;
export const C = c => DROP + PC * c;                    // część C: 32 beaty, 126 BPM
export const D = d => C(32) + PC * d;                   // wyciszenie: 16 beatów
export const FIN = D(16);                               // akord końcowy (38,52 s)
// część B: synkopowane akcenty (co 3/16) i dobieg do wejścia
export const BH = [11.822, 12.182, 12.542, 12.902, 13.262, 13.622, 13.982, 14.462, 14.822, 15.182];
export const KICKS = [HIT, A(8), ...BH.slice(0, 7), ...Array.from({ length: 32 }, (_, i) => C(i)), FIN];
