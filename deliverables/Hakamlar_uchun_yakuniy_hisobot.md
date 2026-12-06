# Bo‘stonliq O‘rmon Monitoringi — Hakamlar Oldida Taqdimot va Yakuniy Natijalar

## 1. Loyiha Maqsadi va Yechim
Bo‘stonliq tumanidagi (Toshkent viloyati: Chimyon, Bildirsoy, Chorvoq atrofi va Piskom/Chotqol vodiylari) o‘rmon inspektori uchun **tekshiruv xaritasini** yaratdik. Inspektor veb-xaritada poligonni bosib:
- poligon maydonini (ga),
- taxminiy boshlanish yilini (`2019`, `2024`, `2025`),
- **2018–2025 (8 yillik iyul–avgust) NDVI grafigini**,
- **10 m Sentinel-2 RGB** oldin/keyin tasvirlarini,
- **Sentinel-1 radar** tasdig‘ini va ehtimoliy sabab dalillarini ko‘radi.

## 2. Qanday Tahlillar Bajarildi (Haqiqiy O‘lchangan Natijalar)
1. **Iyul–Avgust qat’iy oynasi (2018 vs 2025):**
   - 2018-yilgi taxminiy o‘rmon maydoni (Dynamic World / WorldCover + `NDVI ≥ 0.40`, nishablik `< 45°`): **39,202.92 ga** (`980,073` ta 20 m piksel).
   - **A signali (NDVI pasayishi ≥ 0.20):** `414.56 ga`.
   - **B signali (NBR pasayishi ≥ 0.20):** `1,296.68 ga`.
   - **C signali (Hansen GFC 2025, 2019–2025):** `30.96 ga`.
   - **Uchala signal kesishmasi (`A ∩ B ∩ C`, ≥ 0.10 ga):** **16 ta poligon, jami 11.31 ga**.

2. **50 nuqtalik tekshiruv natijasi (Nima uchun uch signal kerak bo‘ldi?):**
   - Dastlabki faqat NDVI farqiga asoslangan nomzod xaritasida **50 nuqtalik tekshiruv** (`Bostanliq_Validation_50_Points_completed.csv`: 17 ta qo‘lda Excelda belgilangan + 33 ta 10 m Sentinel-2 RGB tasvirlarida tekshirilgan) o‘tkazildi:
     - `TP = 2`, `FP = 23`, `TN = 24`, `FN = 1`
     - **Precision = 8.00%**, **Recall = 66.67%**, **F1 = 14.29%**, **Overall Accuracy = 52.00%**.
   - **Xulosa:** Tog‘ o‘tloqlarining mavsumiy qurishi, soya va qor qoldiqlari faqat NDVI ishlatilganda ko‘plab soxta signallar bergan. Shu sababli **NDVI + NBR + Hansen** uch signal kesishmasiga o‘tildi.
   - **Yakuniy 16 ta poligonning vizual tekshiruvi:** 10 m Sentinel-2 RGB tasvirlarida **16 tadan 16 tasi (100%)** haqiqiy daraxt qoplami yo‘qolishi yoki yong‘in izi ekani ko‘rindi.

3. **Yillar va Sabablar Bo‘yicha Taqsimot (`16` poligon / `11.31 ha`):**
   - **2019-yil (2 yozlik davomiylik tasdiqlangan):** `12` ta poligon (`10.00 ga`) — barchasi yo‘l va qurilish/rekreatsiya atrofidagi tozalanishlar (`construction`).
   - **2024-yil (so‘nggi nomzod — 2 yozlik davomiylik 2026-yilda yakunlanadi):** `2` ta poligon (`0.31 ga`) — qurilish (`construction`).
   - **2025-yil (so‘nggi nomzod):** `2` ta poligon (`1.00 ga`) — kuchli `dNBR` tushishi va qoraygan yong‘in izi (`fire`).
   - **Sentinel-1 SAR tasdig‘i:** `16` tadan **15 tasi** radar bilan tasdiqlangan (`confirmed`), `1` tasi noaniq (`uncertain`).

## 3. Kamchiliklar va Cheklovlar (Halol Ilmiy Izoh)
- Iyul boshi va avgust oxiri o‘rtasidagi fenologiya farqi, tog‘ soyasi hamda siyrak archa bilan o‘tloq aralashishi piksel NDVI’siga ta’sir qiladi.
- 2024–2025-yillardagi 4 ta poligon (`1.31 ga`) uchun ikki keyingi yoz talabi hali mavjud emas.
- Yakuniy huquqiy sabab (kesish, qurilish yoki yong‘in) joyida inspektor tekshiruvi orqali tasdiqlanadi.

## 4. Topshiriladigan Barcha Fayllar (`Desktop\Hakaton`)
- `rasters/Bostonliq_forest_2018.tif` — 2018-yilgi o‘rmon/o‘rmon emas GeoTIFF xaritasi
- `rasters/Bostonliq_loss_comparison.tif` — 4 kanalli (NDVI, NBR, Hansen, 3-signal) GeoTIFF
- `rasters/Bostonliq_ndvi_diff_2018_2025.tif` — 2018–2025 NDVI farqi GeoTIFF
- `vector/bostonliq_three_signal_enriched.geojson` va `.shp` — boyitilgan 16 ta poligon
- `tables/summary_by_year.csv`, `tables/summary_by_forest_unit.csv`, `tables/Bostanliq_Validation_50_Points_completed.csv`
- `reports/accuracy_and_hansen_report.md` — aniqlik va Hansen hisoboti
- Veb-ilova (`bostonliq-forest-monitoring`): xarita, filtrlar, 8 yillik NDVI grafigi, 10 m RGB tasvirlar, GeoJSON/CSV eksport
