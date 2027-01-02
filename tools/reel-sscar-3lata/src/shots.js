// Lista ujęć. t: uderzenie muzyki, d: dni od otwarcia stacji (2.01.2024) do daty posta, title i spec: z treści postów.
import { B, THX } from './time.js';
export const DRUM = [
  { n: 'a1', t: B(12), d: 2, title: 'Pierwszy przegląd', slam: 1, o: .07, g: .85 }, { n: 'a2', t: B(14), d: 10, title: 'Jaguar', spec: 'czyli przegląd kota', o: -.03, g: 1.1 },
  { n: 'a3', t: B(15), d: 47, title: 'Alpina B7', o: .02, g: .85 }, { n: 'a4', t: B(16), d: 137, title: 'Volvo TGB 11', spec: 'rocznik 1975', o: .02, g: .82 }, { n: 'a5', t: B(17), d: 140, title: 'Gazela', spec: 'polski motocykl' },
  { n: 'a6', t: B(18), d: 225, title: 'Gość specjalny', spec: 'takie przeglądy tylko u nas', g: 1.1 }, { n: 'a7', t: B(20), d: 227, title: 'Ford Mustang', spec: 'rocznik 1966', g: 1.25 }, { n: 'a8', t: B(21), d: 233, title: 'Mandaryna', spec: 'na bazie Chevroleta 3100', o: -.03 },
  { n: 'a9', t: B(22), d: 252, title: 'Służby', spec: 'też się badają' }, { n: 'a10', t: B(23), d: 260, title: 'Fiat 126p', spec: 'jak numer stacji: DW/126/P', o: .02, g: 1.1 },
  { n: 'a11', t: B(25), d: 290, title: 'Bugatti', g: 1.15 }, { n: 'a13', t: B(26), d: 364, g: .9 },
];
export const TALL = [
  { n: 'b1', t: B(28), d: 384, hall: 1, tr: 'cut', z: [1.10, 1.0], title: 'Renault Twingo', spec: 'najbardziej kolorowe auto', slam: 1 }, { n: 'b2', t: B(30), d: 413, hall: 1, title: 'Charger Hellcat', spec: 'V8 6,2 l  ·  707 KM' },
  { n: 'b3', t: B(31), d: 422, alt: 1, f: [[.5, .5], [.535, .505]], z: [1.02, 1.30], g: .72, title: 'Tłusty czwartek', spec: 'wynik negatywny: wyciek nadzienia' }, { n: 'b4', t: B(33), d: 455, f: [[.74, .46], [.40, .5]], z: [1.04, 1.04], title: 'Czołg', spec: '1 kwietnia' },
  { n: 'b5', t: B(35), d: 464, hall: 1, title: 'BMW 628 CSi', spec: 'rocznik 1985' }, { n: 'b6', t: B(36), d: 468, hall: 1, alt: 1, z: [1.06, 1.0], title: 'Porsche 911 GT3 RS' }, { n: 'b7', t: B(37), d: 545, hall: 1, title: 'Mazda MX-5', spec: 'rocznik 1991' },
  { n: 'b8', t: B(38), d: 623, f: [[.34, .5], [.62, .5]], z: [1.02, 1.02], title: 'BMW serii 1', spec: 'do driftu  ·  635 KM' }, { n: 'b9', t: B(40), d: 663, hall: 1, alt: 1, title: 'Mercedes G350' }, { n: 'b10', t: B(41), d: 674, hall: 1, z: [1.06, 1.0], title: 'Mercedes A35 AMG' },
  { n: 'b11', t: B(42), d: 694, f: [[.5, .5], [.54, .5]], z: [1.0, 1.08], g: 1.3 }, { n: 'b12', t: B(43), d: 700, hall: 1, title: 'Corvette', spec: 'rocznik 1980' },
  { n: 'h9', t: B(44), d: 783, hall: 1, tr: 'gate', z: [1.10, 1.0], title: 'Aston Martin DBS', spec: 'V12 5,2 l  ·  725 KM', slam: 1 }, { n: 'h16', t: B(46), d: 856, hall: 1, tr: 'gate', title: 'Nissan 200SX' }, { n: 'h17', t: B(47), d: 861, hall: 1, tr: 'gate', z: [1.06, 1.0], title: 'Ariel Atom' },
  { n: 'h24', t: B(48), d: 910, hall: 1, tr: 'gate', title: 'Ferrari 296' }, { n: 'p31', t: B(49), d: 976, tr: 'gate', f: [[.5, .5], [.48, .52]], z: [1.0, 1.06], title: 'Land Cruiser' }, { n: 'h36', t: B(50), d: 1008, hall: 1, tr: 'gate', title: 'Citroën XM' },
  { n: 'h38', t: B(51), d: 1021, hall: 1, tr: 'gate', z: [1.06, 1.0], title: 'Chrysler Cirrus' }, { n: 'h44', t: B(52), d: 1059, hall: 1, tr: 'gate', title: 'BMW M5' }, { n: 'r1', t: B(53), d: 1081, tr: 'gate', z: [1.0, 1.05], title: 'Sanie Mikołaja', spec: 'telefon o 6:99, przegląd na szybko' },
];
export const CLIPS = { r1: { count: 40, fps: 24, w: 810, h: 1431, g: 1.15 } };
export const CALM = [
  { n: 'c6', t: THX[0], d: 19, calm: 1, f: [[.50, .5], [.45, .47]], z: [1.0, 1.08], say: ['ZA KAŻDYM AUTEM', 'STOI CZŁOWIEK.'] },
  { n: 'c1', t: THX[1], d: 69, calm: 1, f: [[.36, .5], [.50, .5]], z: [1.02, 1.02], say: ['DZIĘKUJEMY', 'ZA ZAUFANIE,'] }, { n: 'c2', t: THX[2], d: 392, calm: 1, g: .74, f: [[.56, .5], [.40, .5]], z: [1.02, 1.02], say: ['ZA KAŻDE', 'POLECENIE,'] },
  { n: 'c3', t: THX[3], d: 196, calm: 1, f: [[.74, .5], [.64, .5]], z: [1.04, 1.0], say: ['ZA ROZMOWY', 'PRZY KAWIE'] }, { n: 'c5', t: THX[4], d: 533, calm: 1, f: [[.47, .5], [.56, .5]], z: [1.0, 1.06], say: ['I ZA TO,', 'ŻE WRACACIE.'] },
];
export const SPINNERS = ['h25', 'b2', 'h14', 'b6', 'h0', 'b9', 'h19', 'b1', 'h22', 'h2', 'b10', 'h39', 'b5', 'h30', 'h1', 'b12', 'h42', 'h24'];
