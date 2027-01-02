"""Muzyka filmu: skraca wstęp utworu o 2 s (nuta fortepianu nakłada się na tykanie), dokłada efekty zsynchronizowane
z obrazem (trzask iskier, zapadki licznika, zapłon płomieni) i wybrzmienie. Wynik: ../music.wav
Uruchom w katalogu prep/:  python music_edit.py"""
import numpy as np, subprocess, re
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve
SR = 48000; DUR = 50.0; N = int(SR * DUR); rng = np.random.default_rng(3)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'lyria_track.mp3', '-ar', str(SR), '-ac', '2', 'full.wav'], check=True)
x = wavfile.read('full.wav')[1].astype(float) / 32768
y = np.zeros((N, 2)); a = x[2 * SR:2 * SR + N]; y[:len(a)] = a
f = 24; y[:f] *= np.linspace(0, 1, f)[:, None]
h = x[:int(2.6 * SR)].copy(); h[-SR:] *= np.linspace(1, 0, SR)[:, None] ** 2; y[:len(h)] += h * 1.25        # pierwsza nuta
print('szczyt utworu', np.abs(y).max().round(3))
bp = lambda s, lo, hi: sosfilt(butter(2, [lo, hi], 'bandpass', fs=SR, output='sos'), s)
fx = np.zeros((N, 2))
def put(t, s, g, pan=0.0):
    i = int(t * SR); s = s[:max(0, N - i)]; fx[i:i + len(s), 0] += s * g * (1 - max(0, pan)); fx[i:i + len(s), 1] += s * g * (1 + min(0, pan))
def spark(d=.16):                                       # seria krótkich wyładowań
    n = int(d * SR); s = np.zeros(n)
    for _ in range(26): i = int(n * rng.random() ** 1.7); k = int(SR * .0035); w = rng.normal(0, 1, k) * np.exp(-np.arange(k) / (SR * .0007)); s[i:i + k] += w[:n - i] * (1 - i / n)
    return bp(s, 1800, 11000)
def click(hz=1900):                                     # zapadka licznika
    n = int(.05 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * hz * t) * .5 + np.sin(2 * np.pi * hz * 2.63 * t) * .3) * np.exp(-t / .006) + bp(rng.normal(0, 1, n), 900, 6000) * np.exp(-t / .004) * .7
def whoomp():                                           # zapłon płomienia
    n = int(1.3 * SR); t = np.arange(n) / SR; e = (1 - np.exp(-t / .03)) * np.exp(-t / .28); return bp(rng.normal(0, 1, n), 70, 900) * e * 2.2 + bp(rng.normal(0, 1, n), 1200, 5000) * e * np.exp(-t / .12) * .5
src = open('../src/time.js', encoding='utf8').read(); m = re.search(r'SPARKS = (\[\[.*?\]\]);', src)[1]
for t, g in eval(m): put(t, spark(), .085 * min(g, 2), rng.uniform(-.4, .4))
B = lambda k: .08 + .5 * k
for k in (12, 14, 15, 16, 17, 18, 20, 21, 22, 23, 24, 25, 26, 26.5, 27, 27.5, 28, 30, 31, 32, 33, 34, 36, 37, 38, 39, 40, 41, 42, 42.5, 43, 43.5, 44, 45, 46, 47, 48, 50, 51, 52, 53, 54, 55): put(B(k), click(), .075)
t = 28.08
while t < 30.05: put(t, click(1500 + 500 * rng.random()), .035); t += .0625
for k in (57, 58, 59, 60): put(B(k), click(1150), .17); put(B(k) + .004, click(520), .15)
for t, g in zip((42.08, 44.09, 46.08), (.09, .10, .13)): put(t, spark(.1), .10); put(t + .02, whoomp(), g)
n = int(2.6 * SR); ir = rng.normal(0, 1, (n, 2)) * np.exp(-np.arange(n) / (SR * .55))[:, None]; ir = np.stack([bp(ir[:, c], 180, 5200) for c in (0, 1)], 1); ir /= np.sqrt((ir ** 2).sum(0))
send = y.copy(); send[:int(45.9 * SR)] = 0; send = send * .55 + fx * .30
wet = np.stack([fftconvolve(send[:, c], ir[:, c])[:N] for c in (0, 1)], 1)
y = y + fx + wet * .55; k = int(1.0 * SR); y[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
pk = np.abs(y).max(); y = np.tanh(y / pk * 1.15) / np.tanh(1.15) * .93
wavfile.write('pre.wav', SR, (y * 32767).astype(np.int16))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'pre.wav', '-af', 'highshelf=f=5000:g=2,loudnorm=I=-14:TP=-1:LRA=11', '-ar', str(SR), '../music.wav'], check=True)
