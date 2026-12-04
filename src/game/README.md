# src/game/ — oyun motorunun parçaları

`src/game.js` artık elle düzenlenmez; bu klasördeki parçalardan üretilir.

- Parçalar **tek bir kapanışın (IIFE) dilimleridir**, tek başına çalışmazlar. `00-core.js` kapanışı açar, `90-title-boot.js` kapatır. Hepsi aynı değişkenleri (G, P, ctx…) paylaşır.
- Dosyalar ad sırasıyla birleştirilir (`00-`, `10-`, … `90-`). Yeni parça eklerken araya uygun bir numara ver.
- Kesimleri fonksiyon sınırlarında yap; bir fonksiyonu iki dosyaya bölme.

## Düzenleme
1. İlgili parçayı düzenle (ör. HUD için `85-player-hud.js`).
2. `node tools/build-game.js` → `src/game.js` yeniden yazılır.
3. `node tools/check-build.js` → `src/game.js` güncel mi kontrol eder (değilse hata verir).
4. `node --check src/game.js` ve `node tools/check-levels.js`.
5. Yayında `index.html` içindeki `?v=` sayısını artır; yayınlanan dosya yine `src/game.js`.

| Dosya | İçerik |
|---|---|
| 00-core | sabitler, yardımcılar, paletler, arazi, durum (G, P) |
| 10-input | klavye, fare, dokunma, oyun kolu, duraklatma |
| 20-flow-pages | arm/rearm, menü, ayarlar, bulut/liderlik, koleksiyon sayfası, günlük ödül, ara dükkân |
| 30-store-run | mağaza, banner, günlük meydan okuma, oyun başlat/ölüm |
| 40-player | parçacıklar, otomatik pilot, updatePlayer |
| 50-enemies-events | güçlendirmeler, yaylım, düşman/bekçi güncelleme, etap olayları, ara bekçiler, ipuçları |
| 55-fortress | Buz Üssü: durum, akış, dalgalar, hasar, çatlak ağı |
| 56-fortress-update | Buz Üssü: güncelleme (oynanış, kartlar, taretler, takviyeler) ve girdi |
| 57-fortress-draw | Buz Üssü: çizim ve çizgi roman girişi |
| 60-intro-codex-ultis | açılış, koleksiyon verisi, bekçi ultileri, nükleer, kill |
| 70-update | updateEnts/Shots/Orbs…, ana update |
| 80-render-world | çizim yardımcıları, su, kıyılar, düşman, altın, atış çizimi |
| 85-player-hud | oyuncu, HUD, düğmeler |
| 90-title-boot | başlık, yardım, oyun sonu, render, döngü, test kancaları |
