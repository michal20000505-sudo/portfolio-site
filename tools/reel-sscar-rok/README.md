# SSCAR: rok na jednym stanowisku (42 s, 1080×1920, 60 kl./s)

Film z postów SSCAR na Facebooku z 2026 roku. Auta sfotografowane w tym samym miejscu hali są ustawione co do piksela,
więc zmieniają się w rytm muzyki, a hala zostaje. Dwie końcówki: trzecie urodziny stacji i Nowy Rok 2027.

| czas | muzyka | obraz |
|---|---|---|
| 0–4,1 s | fortepian | ciemna hala, budzą się reflektory Porsche |
| 4,1–11,8 s | 16 beatów, 124,35 BPM | zapalają się światła; cztery auta, laser przejeżdża przez głębię sceny i odsłania następne |
| 11,8–15,7 s | synkopowane akcenty | śruba przed, w trakcie i po, emblematy, głowice geometrii, obrót koła |
| 15,7–30,9 s | pełna muzyka, 32 beaty, 126 BPM | auto na uderzenie, tunel ze zdjęć całego roku, druga połowa roku, seria co ćwierć beatu |
| 30,9–38,5 s | wyciszenie | „Każde z tych aut ktoś nam powierzył. Dziękujemy.” Stacja nocą w śniegu |
| 38,5–42 s | akord końcowy | zdjęcia układają się w cyfrę 3 albo rok 2027 |

## Użycie

Zależności (three, puppeteer-core), fonty i logo pochodzą z `../reel-sscar` (tam `npm install`).

```bash
node record.js stills 5.3 20.9        # klatki do stills/, arkusz: python sheet.py stills/a.jpg 5.3 20.9
bash render.sh draft                  # podgląd 540 px, 30 kl./s
bash render.sh final                  # 60 kl./s, 6 subklatek rozmycia ruchu
```

## Budowa

- `src/time.js`: siatka uderzeń zdjęta z utworu.
- `src/main.js`: lista ujęć (`SHOTS`), teksty, tunel, mozaika, śnieg, stan sceny w czasie.
- `src/gl.js`: shader sceny (paralaksa z mapy głębi, laserowe przejście po głębi, światła), bloom, rozmycie ruchu, ziarno.
- `prep/prep.py`: usunięcie podpisów ze zdjęć i dobudowa sufitu i podłogi (LaMa), wspólne ustawienie aut, rozmycie tablic,
  mapy głębi (Depth Anything V2 small). Modele ONNX z Hugging Face: `Carve/LaMa-ONNX`, `onnx-community/depth-anything-v2-small`.
- `prep/music_edit.py`: skrócenie utworu o jedną frazę. Muzyka: Suno V6 przez kie.ai (12 kredytów, 0,06 USD, 31.12.2026).

Repo jest publiczne, więc zdjęć, muzyki i filmów tu nie ma (`.gitignore`). Zdjęcia: posty `facebook.com/Diagnosta.z.Posta`
z 2026 roku, pobrane w kolejności numerów `fbid` do `fb/*.jpg`; numery w `prep.py` to pozycje na tej liście.
