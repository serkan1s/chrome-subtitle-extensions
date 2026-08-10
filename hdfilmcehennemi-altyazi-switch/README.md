# HDFilmCehennemi Altyazı Switch

HDFilmCehennemi'nin JW Player oynatıcısında çalışan küçük bir
Chrome/Chromium uzantısıdır. Sürüm 1.2.0'dan itibaren ses ve altyazı geçişi
menü satırlarına tıklamak yerine doğrudan JW Player API üzerinden yapılır.

## Kısayol

- `⌘ + Z`

Kısayol:

1. Ses `Turkish` ise **Original Audio (English)** kanalına geçirir.
2. Oynatıcının gerçek **CC** düğmesine basar ve seçili altyazıya göre
   **Türkçe** ile **English** arasında geçiş yapar.
3. CC/ayar menüsünü kapatıp odağı tekrar video oynatıcısına verir.

İşlemden sonra `Space` ile durdurma/oynatma ve yön tuşlarıyla ileri-geri sarma
çalışmaya devam eder.

Uzantı hem `hdfilmcehennemi.nl` sayfasında hem de oynatıcının
`hdfilmcehennemi.mobi` iframe'inde çalışır. Bu yüzden odak sayfada veya
oynatıcının içinde olsa da aynı kısayol kullanılabilir.

Kısayol yalnızca HDFilmCehennemi alan adlarında yakalanır. Bu sayfalarda
tarayıcının normal `⌘ + Z` (geri al) işlevinin yerini alır; diğer sitelerde
normal davranış değişmez.

## Kurulum

1. ZIP dosyasını açın.
2. Chrome'da `chrome://extensions` adresine gidin.
3. Sağ üstteki **Geliştirici modu** seçeneğini açın.
4. **Paketlenmemiş öğe yükle** düğmesine basın.
5. ZIP'ten çıkan `hdfilmcehennemi-altyazi-switch` klasörünü seçin.
6. Açık bir HDFilmCehennemi sekmesi varsa sayfayı bir kez yenileyin.

Video açıldıktan sonra `⌘ + Z` ile Türkçe ve English altyazıları arasında
geçiş yapabilirsiniz.
