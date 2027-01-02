# Rolka urodzinowa SSCAR: 3 lata (2.01.2027)

Pionowy film 50 s (1080×1920, 60 kl./s) z przebitkami z postów stacji z lat 2024, 2025 i 2026 oraz z podziękowaniami.
Motyw: licznik dni od otwarcia (2.01.2024 = 0, 2.01.2027 = 1096). Dzień i data przy każdym ujęciu pochodzą z posta.

| Czas | Część | Technika |
|---|---|---|
| 0–6 s | świeca zapłonowa, pierwsza iskra | Blender Cycles (`prep/plugs_blender.py`), iskra w shaderze |
| 6–14 s | 2024 | bęben licznika ze zdjęciami poziomymi, three.js |
| 14–22 s | 2025 | ujęcia pionowe z głębią, przejście czterema bębnami |
| 22–28 s | 2026 | przejście bramą segmentową, klip z saniami |
| 28–32 s | 1096 dni razem | bębny stają po kolei na cyfrach |
| 32–41,5 s | podziękowania | zdjęcia związane z treścią podziękowania |
| 41,5–50 s | trzy świece zapłonowe zamiast tortu | Blender, płomienie w shaderze |

## Pliki
- `src/shots.js`: lista ujęć (zdjęcie, uderzenie muzyki, dzień, podpis). `src/time.js`: siatka muzyki, 120 uderzeń na minutę.
- `src/main.js`: choreografia i napisy. `src/gl.js`: shader sceny, płomienie, poświata, rozmycie ruchu.
- `prep/prep.py`: usunięcie wklejonych podpisów (LaMa), rozmycie tablic, dobudowa kadru, mapy głębi. Wymaga `opencv-python-headless`, `onnxruntime`, `model/lama.onnx`, `model/depth.onnx`.
  Modele z Hugging Face: `Carve/LaMa-ONNX` (`lama_fp32.onnx`) i `onnx-community/depth-anything-v2-small` (`onnx/model.onnx`).
- `prep/music_edit.py`: skrót utworu do 50 s i efekty, wynik `music.wav` (−13,5 LUFS). Polecenie do muzyki: `prep/lyria_prompt.txt`.

Zdjęcia, klatki, muzyka i filmy nie są w repo, bo repo jest publiczne. Na HARDPC: zdjęcia źródłowe i treść postów w `assets/source/` (katalog dla `prep.py`, modele dograć do `assets/source/model/`), gotowy film jako `SSCAR_3_urodziny*.mp4`. Rdzeń, fonty i `node_modules` pochodzą z `../reel-sscar`.

## Render
`node record.js stills 12.1 30.3` i `python sheet.py stills/a.jpg 12.1 30.3`: pojedyncze klatki.
`bash render.sh draft`: podgląd 540 px. `bash render.sh final`: wersja do publikacji. Sześć części liczy się naraz.

## Koszt
Muzyka: Lyria 3 Pro w fal, 0,08 USD. Reszta powstała lokalnie.
