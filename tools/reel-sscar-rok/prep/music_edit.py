"""Skraca utwór Suno o jedną frazę (16 beatów, 7,72 s) w miejscu zgodnym harmonicznie i zapisuje ../music.wav.
Uruchom w katalogu prep/:  python music_edit.py"""
import numpy as np, subprocess
from scipy.io import wavfile
from scipy.signal import stft, butter, sosfiltfilt
SR = 48000
subprocess.run(['ffmpeg','-v','error','-y','-i','suno_track1.mp3','-ar',str(SR),'-ac','2','full.wav'], check=True)
sr, x = wavfile.read('full.wav'); x = x.astype(float) / 32768; m = x.mean(1)
# podobieństwo harmonii (chroma) dla przesunięć w okolicy 16 beatów
f, t, Z = stft(m, SR, nperseg=8192, noverlap=8192 - 960); M = np.abs(Z); fps = SR / 960
C = np.zeros((12, M.shape[1])); b = (f > 80) & (f < 2000)
for i in np.where(b)[0]: C[int(round(12 * np.log2(f[i] / 440))) % 12] += M[i] ** 2
C = np.sqrt(C); C /= np.linalg.norm(C, axis=0) + 1e-9
for beats in (8, 16, 24): 
    d = int(beats * .4825 * fps); a = int(5 * fps); e = int(11.5 * fps); print('chroma lag', beats, round(float((C[:, a:e] * C[:, a + d:e + d]).sum(0).mean()), 3))
CUT = 7.93                                   # tuż przed uderzeniem w 7,956 s
best = None
seg = sosfiltfilt(butter(2, [60, 4000], 'bandpass', fs=SR, output='sos'), m)
w = int(.10 * SR); i0 = int((CUT - .05) * SR); ref = seg[i0:i0 + w]
for lag in range(int(7.712 * SR), int(7.728 * SR), 2):
    s = seg[i0 + lag:i0 + lag + w]; c = (ref * s).sum() / np.sqrt((ref ** 2).sum() * (s ** 2).sum())
    if best is None or c > best[0]: best = (c, lag)
lag = best[1]; print('lag', lag / SR, 'korelacja', round(best[0], 3))
n = int(CUT * SR); xf = int(.09 * SR); k = np.linspace(0, 1, xf)[:, None]
A = x[:n]; B = x[n + lag:]
mid = x[n - xf:n] * np.cos(k * np.pi / 2) + x[n + lag - xf:n + lag] * np.sin(k * np.pi / 2)
y = np.concatenate([x[:n - xf], mid, B]); DUR = 42.0; N = int(DUR * SR)
y = np.concatenate([y, np.zeros((max(0, N - len(y)), 2))])[:N]
fo = int(1.2 * SR); y[-fo:] *= np.linspace(1, 0, fo)[:, None] ** 1.5
y *= .94 / np.abs(y).max()
wavfile.write('../music.wav', SR, (y * 32767).astype(np.int16)); print('music.wav', len(y) / SR)
