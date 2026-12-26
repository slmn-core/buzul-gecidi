/* Buzul Geçidi — İngilizce sözlük (src/i18n.js motoruna yüklenir).
   Anahtar = oyunun ürettiği Türkçe metin (aynen). Değer = İngilizce karşılığı.
   '#' içeren anahtarlar şablondur: metindeki sayılar sırayla '#' yerine geçer ({1} {2} ile sıra değişir,
   {s} / {S} ilk sayı 1 değilse çoğul eki). Özel adlar (pilotlar, Buzul Geçidi) kendine eşlenir.
   Sözlük: etap = stage, bekçi = guardian, ara bekçi = mini guardian, Buz Üssü = Ice Base, dalga = wave,
   yakıt = fuel, kalkan = shield, buz fırtınası = ice storm, patlama = blast, fener = beacon, kademe = tier,
   sıra = row, takviye = reinforcement, ikmal = supply, rütbe = rank, madalya = medal, görev = mission. */
(function () {
  'use strict';
  var I = window.I18N;
  if (!I || !I.add) return;

  // ------------------------------------------------------------------ genel / özel adlar
  I.add({
    'BUZUL GEÇİDİ': 'BUZUL GEÇİDİ', 'Buzul Geçidi': 'Buzul Geçidi', 'BUZUL': 'BUZUL', 'GEÇİDİ': 'GEÇİDİ',
    'NOVA': 'NOVA', 'ROKET': 'ROKET', 'AYAZ': 'AYAZ', 'VEGA': 'VEGA', 'PUSULA': 'PUSULA', 'AURORA': 'AURORA',
    'SERA': 'SERA', 'LUNA': 'LUNA', 'MİRA': 'MIRA',
    'Güneş doğmadan yakıt rotasını açar.': 'She opens the fuel route before dawn.',
    'Ay ışığında filoya kılavuzluk eder.': 'She guides the fleet by moonlight.',
    'Dronuyla buzların arasında kayıp yük arar.': 'She searches the ice for lost cargo with her drone.',
    'Gece karanlığı %# azalır': 'Night darkness reduced by #%',
    '#. kademe dronla başlar': 'Starts with a tier # drone',
    'gece −%#': 'night darkness −#%', 'dron 2. kademe': 'tier 2 drone', 'mıknatıs 2. kademe': 'tier 2 magnet',
    'KIVILCIM': 'KIVILCIM', 'GÖLGE': 'GÖLGE', 'ÇELİK': 'ÇELİK', 'Pilot': 'Pilot', 'FPS': 'FPS', 'META': 'META',
    'TANK': 'TANK', 'SONAR': 'SONAR', 'HANGAR': 'HANGAR', 'METEOR': 'METEOR', 'NORMAL': 'NORMAL', 'ZZZT!': 'ZZZT!', 'BAM!': 'BAM!',
    'ENGLISH': 'ENGLISH', 'TÜRKÇE': 'TÜRKÇE', 'DİL / LANGUAGE': 'DİL / LANGUAGE',
    // birimler
    '# sn': '# s', '# SN': '# SEC', '# dk': '# min', '#s #d': '#h #m', '#d': '#m', '#d/#d': '#m/#m',
    'altın': 'gold', 'ALTIN': 'GOLD', 'kristal': 'crystals', 'KRİSTAL': 'CRYSTALS'
  });

  // ------------------------------------------------------------------ src/level.js (etap adları)
  I.add({
    'Sakin Körfez': 'Calm Bay', 'Durgun Koy': 'Still Cove', 'Çam Kıyısı': 'Pine Shore', 'Ladin Sahili': 'Spruce Coast',
    'İkiz Adalar': 'Twin Isles', 'Kardeş Kayalar': 'Sister Rocks', 'Girdap Koyu': 'Whirlpool Cove', 'Burgaç Körfezi': 'Maelstrom Bay',
    'Sisli Boğaz': 'Foggy Strait', 'Puslu Geçit': 'Misty Pass', 'Kırık Buzullar': 'Broken Glaciers', 'Çatlak Buzul': 'Cracked Glacier',
    'Kurt Geçidi': 'Wolf Pass', 'Avcı Vadisi': 'Hunter Valley', 'Işık Çitleri': 'Light Fences', 'Kızıl Bariyer': 'Red Barrier',
    'Aurora Düzlüğü': 'Aurora Flats', 'Yeşil Ova': 'Green Plain', 'Gözcünün Koyu': "Watcher's Cove", 'Gözcünün Pususu': "Watcher's Ambush",
    'Hızlı Akıntı': 'Fast Current', 'Çağlayan Hattı': 'Cascade Line', 'Yılan Kanal': 'Snake Channel', 'Kıvrım Boğazı': 'Winding Strait',
    'Fener Adaları': 'Beacon Isles', 'Işıklı Takımada': 'Lit Archipelago', 'Fırtına Hattı': 'Storm Line', 'Tipi Koridoru': 'Blizzard Corridor',
    'Kör Gece': 'Blind Night', 'Zifiri Geçit': 'Pitch-Black Pass', 'Dar Boğaz': 'Narrow Strait', 'Sıkışık Kanal': 'Tight Channel',
    'Buz Labirenti': 'Ice Maze', 'Kristal Dehliz': 'Crystal Tunnel', 'Kuzey Kapısı': 'North Gate', 'Son Boğaz': 'Last Strait',
    'Pusu Koyu': 'Ambush Cove', 'Tuzak Körfezi': 'Trap Bay', 'Bekçinin Kapısı': "Guardian's Gate", 'Bekçinin Dönüşü': "Guardian's Return",
    'Gümüş Sular': 'Silver Waters', 'Kuzgun Burnu': 'Raven Cape', 'Sessiz Fiyort': 'Silent Fjord', 'Kar Fırtınası': 'Snowstorm',
    'Donmuş Şelale': 'Frozen Falls', 'Mavi Mağara': 'Blue Cave', 'Kuzey Rüzgârı': 'North Wind', 'Buz Sarayı': 'Ice Palace',
    'Yıldız Koyu': 'Star Cove', 'Kralın Tahtı': "King's Throne", 'Derin Akıntı': 'Deep Current', 'Kristal Vadi': 'Crystal Valley',
    'Sis Perdesi': 'Fog Veil', 'Ay Işığı Kanalı': 'Moonlight Channel', 'Buhar Bacaları': 'Steam Vents', 'Kuyruklu Yıldız': 'Comet',
    'Gölge Ormanı': 'Shadow Forest', 'Aurora Kapısı': 'Aurora Gate', 'Yılan Burnu': 'Serpent Cape', 'Yılanın İni': "Serpent's Lair",
    'Kayıp Liman': 'Lost Harbor', 'Buzkıran Hattı': 'Icebreaker Line', 'Kırağı Düzlüğü': 'Frost Flats', 'Fırtına Gözü': "Storm's Eye",
    'Kristal Orman': 'Crystal Forest', 'Elmas Sırtı': 'Diamond Ridge', 'Uçurum Boğazı': 'Cliff Strait', 'Soğuk Ateş': 'Cold Fire',
    'Gök Kubbe': 'Sky Dome', 'Gözün Aynası': "Eye's Mirror", 'Kar Kalesi': 'Snow Fort', 'Beyaz Sessizlik': 'White Silence',
    'Çığ Yolu': 'Avalanche Road', 'Donmuş Deniz': 'Frozen Sea', 'Sonsuz Tipi': 'Endless Blizzard', 'Kemik Adaları': 'Bone Isles',
    'Yankı Koyu': 'Echo Cove', 'Dev Adımları': "Giant's Steps", 'Devlerin Yurdu': 'Land of Giants', 'Devin Tahtı': "Giant's Throne",
    'Karanlık Su': 'Dark Water', 'Kuzgun Tepesi': 'Raven Hill', 'Gece Yarısı': 'Midnight', 'Ruh Işıkları': 'Spirit Lights',
    'Kara Buz': 'Black Ice', 'Fırtına Kalesi': 'Storm Fort', 'Unutulmuş Kıyı': 'Forgotten Shore', 'Yıldız Tozu': 'Stardust',
    'Gölge Vadisi': 'Shadow Valley', 'Kuzgunun Yuvası': "Raven's Nest", 'Son Işık': 'Last Light', 'Tanrıların Yolu': 'Path of Gods',
    'Kristal Merdiven': 'Crystal Stairs', 'Ebedi Kış': 'Eternal Winter', 'Buzul Kalbi': 'Glacier Heart', 'Göksel Kapı': 'Celestial Gate',
    'Işık Nehri': 'River of Light', 'Son Fener': 'Last Beacon', 'Eve Dönüş': 'Homecoming', 'Buzulun Tahtı': "Glacier's Throne",
    'Eğitim Uçuşu': 'Training Flight'
  });

  // ------------------------------------------------------------------ src/map.js (etap haritası)
  I.add({
    'Kıyı Buzulu': 'Coastal Glacier', 'Donmuş Fiyort': 'Frozen Fjord', 'Sis Vadisi': 'Fog Valley', 'Kristal Mağaralar': 'Crystal Caves',
    'Kutup Fırtınası': 'Polar Storm', 'Kayan Buz Tabakası': 'Sliding Ice Sheet', 'Mavi Yarıklar': 'Blue Crevasses',
    'Aysberg Geçidi': 'Iceberg Pass', 'Kuzey Işıkları': 'Northern Lights', 'Ana Üs Yolu': 'Road to Main Base',
    'BÖLÜM': 'CHAPTER', 'BÖLÜM #': 'CHAPTER #', 'ETAP': 'STAGE', 'ETAP #': 'STAGE #', 'Etap #': 'Stage #', 'ETAP #–#': 'STAGES #–#',
    'ANA ÜS': 'MAIN BASE', 'Ana Üs': 'Main Base', 'BEKÇİ': 'GUARDIAN', 'BEDAVA': 'FREE', 'ETAP HARİTASI': 'STAGE MAP',
    'EN İYİ': 'BEST', '# altın': '# gold', 'KİLİTLİ': 'LOCKED', 'SIRADAKİ': 'NEXT', 'SON SAVUNMA': 'LAST STAND',
    'Geçildi': 'Cleared', 'Fener hazır': 'Beacon ready', 'Önce #. etabı geç': 'Clear stage # first', 'BAŞLA': 'START'
  });

  // ------------------------------------------------------------------ src/cosmetics.js (gemiler, pilotlar)
  I.add({
    'KEŞİF': 'SCOUT', 'Üslerin sadık turuncu kurye gemisi.': 'The trusty orange courier of the bases.',
    'KUTUP TİLKİSİ': 'ARCTIC FOX', 'İnce burunlu, buz kadar hafif yarışçı.': 'Slim-nosed racer, light as ice.',
    'KIZIL ŞİMŞEK': 'RED LIGHTNING', 'Kırmızı kama, sarı şimşek çizgisi.': 'Red wedge with a yellow bolt stripe.',
    'MOR KUYRUKLU YILDIZ': 'PURPLE COMET', 'Kalbinde parlayan bir yıldız taşır.': 'Carries a shining star in its heart.',
    'ZÜMRÜT EJDER': 'EMERALD DRAGON', 'Pullu gövde, kanat gibi açılan motorlar.': 'Scaled hull, engines that spread like wings.',
    'ALTIN İMPARATOR': 'GOLD EMPEROR', 'Altın ve fildişi; buzun hükümdarı.': 'Gold and ivory; ruler of the ice.',
    'KUTUP BALİNASI': 'POLAR WHALE', 'Ağır zırhlı, ışıltılı benekli kruvazör.': 'Heavily armored cruiser with glowing spots.',
    'KARA DUL': 'BLACK WIDOW', 'Mat siyah hayalet; kırmızı kum saati.': 'Matte black ghost; red hourglass.',
    'PRİZMA': 'PRISM', 'Işığı kıran kristal; gökkuşağı kenarlı.': 'Light-bending crystal with rainbow edges.',
    'Kürk kapüşonlu, gözlüklü kâşif pilot.': 'Explorer pilot in a fur hood and goggles.',
    'Atkılı, bereli, durmadan gaza basar.': 'Scarf, beanie, and always full throttle.',
    'İri, sakin, buz gibi cesur kutup ayısı.': 'Big, calm polar bear with ice-cold courage.',
    'Gece nöbetini kaçırmayan kar baykuşu.': 'Snowy owl who never misses the night watch.',
    'Denizci yakalı, rotayı hiç şaşırmaz.': 'Sailor collar; never loses the route.',
    'Kristal taçlı, kutup ışıklarının sahibi.': 'Crystal-crowned keeper of the polar lights.',
    'Kaynak gözlüklü, muzip tilki tamirci.': 'Mischievous fox mechanic in welding goggles.',
    'Kapüşonlu kurt; tek gözü sisi deler.': 'Hooded wolf; one eye pierces the fog.',
    'Krom yüzlü robot; vizörü hep tarar.': 'Chrome-faced robot; visor always scanning.'
  });

  // ------------------------------------------------------------------ src/game/00-core.js (gemi/pilot özellikleri, motor izleri)
  I.add({
    'DENGELİ': 'BALANCED', 'Düz saçma: yan yana fişek duvarı': 'Straight shot: a wall of shells side by side', 'Her işe yarar': 'Good at everything',
    'HIZLI': 'FAST', 'Buz mızrağı: düz hatta her şeyi deler': 'Ice lance: pierces everything in a line', 'Patlama %25 daha çabuk dolar': 'Blast charges 25% faster',
    'SALDIRI': 'ATTACK', 'Zincir şimşek: düşmandan düşmana seker': 'Chain lightning: jumps from foe to foe', 'Atış hızı +%15': 'Fire rate +15%',
    'SAVUNMA': 'DEFENSE', 'KONTROL': 'CONTROL', 'Yıldız halkası: 360° patlama, mermileri siler': 'Star ring: 360° blast, clears bullets', 'Kalkan daha sık düşer': 'Shields drop more often',
    'ALAN': 'AREA', 'BEKÇİ AVCISI': 'GUARDIAN HUNTER', 'Ejder nefesi: önüne alev püskürtür': 'Dragon breath: spews flame ahead', 'Bekçilere +%25 hasar': '+25% damage to guardians',
    'ÖZEL': 'SPECIAL', 'ZENGİN': 'RICH', 'Altın füze yağmuru: güdümlü füzeler': 'Gold missile rain: homing missiles', 'Toplanan altın +%20': 'Gold collected +20%',
    'AĞIR': 'HEAVY', 'Sonar dalgası: önüne geniş yay, mermileri siler': 'Sonar wave: wide arc ahead, clears bullets', 'Düşman mermileri %20 yavaş': 'Enemy bullets 20% slower',
    'MAYIN': 'MINE', 'Avcı mayınlar: ileri saçılır, düşmana süzülür': 'Hunter mines: scatter ahead, drift to foes', 'Kalkan kırılınca uzun dokunulmazlık': 'Long invincibility when shield breaks',
    'IŞIK': 'LIGHT', 'Prizma ışını: 1,2 sn kesintisiz delici ışın': 'Prism beam: 1.2 s of nonstop piercing beam', 'Patlama 2 kat hızlı şarj olur': 'Blast charges twice as fast',
    'YAKIT': 'FUEL', 'İstasyonlardan %# fazla yakıt alır': 'Gets #% more fuel from stations', 'Yakıtı %15 daha yavaş biter': 'Burns fuel 15% slower',
    'BUZ FIRTINASI': 'ICE STORM', 'Buz fırtınası beklemesi %# kısa': 'Ice storm cooldown #% shorter', 'Buz fırtınası bekçilere 2 kat hasar verir': 'Ice storm deals double damage to guardians',
    'KALKAN': 'SHIELD', 'Her cana kalkanla başlar': 'Starts every life with a shield', 'Oyuna 4 gemiyle başlar': 'Starts the game with 4 ships',
    'GÖZCÜ': 'WATCHER', 'HAVA': 'AIR', 'SU': 'WATER', 'KARA': 'LAND', 'Rüzgârdan hiç etkilenmez': 'Never affected by wind', 'Sis ve gece karanlığı çok azalır': 'Fog and night darkness greatly reduced',
    'MIKNATIS': 'MAGNET', '#. kademe mıknatısla başlar': 'Starts with a tier # magnet', 'Her cana mıknatısla döner': 'Returns with a magnet every life',
    'DRON': 'DRONE', '#. kademe dronlarla başlar': 'Starts with tier # drones', 'Her cana dronlarla döner': 'Returns with drones every life',
    'ATEŞ': 'FIRE', 'Atış hızı +%10': 'Fire rate +10%', 'Mermiler +# hasar': 'Bullets +# damage',
    'Her cana bir kez kıyıdan seker': 'Bounces off the shore once per life', 'Yeniden doğunca # sn görünmez': 'Invisible for # s after respawn',
    'Her # puanda ek gemi': 'Extra ship every # points',
    'Her cana kalkanla başlar · kalkan kırılınca 2 sn koruma': 'Starts every life with a shield · 2 s guard when it breaks',
    'Kalkan her etapta bir kez yenilenir': 'Shield renews once every stage',
    'Sis ve gece karanlığı %# azalır': 'Fog and night darkness reduced #%',
    // rütbe kazanımları (kısa)
    'yakıt +%#': 'fuel +#%', 'fırtına −%#': 'storm −#%', 'kalkan koruması # sn': 'shield guard # s', 'etapta kalkan yenilenir': 'shield renews each stage',
    'sis/gece −%#': 'fog/night −#%', 'mıknatıs #. kademe': 'magnet tier #', 'dron #. kademe': 'drone tier #', 'atış hızı +%#': 'fire rate +#%',
    'hasar +#': 'damage +#', 'görünmezlik # sn': 'invisible # s', 'gemi her #': 'ship every #',
    // motor izleri
    'STANDART': 'STANDARD', 'Sıcak turuncu motor izi.': 'Warm orange engine trail.',
    'BUZ KRİSTALİ': 'ICE CRYSTAL', 'Arkanda parlayan buz kıvılcımları.': 'Glittering ice sparks behind you.',
    'ALTIN TOZ': 'GOLD DUST', 'Işıltılı altın toz bulutu.': 'A shimmering cloud of gold dust.',
    'GÖKKUŞAĞI': 'RAINBOW', 'Her renkten akan bir şerit.': 'A ribbon flowing in every color.',
    'ALEV': 'FLAME', 'İri kor ve kızıl alev dili.': 'Big embers and a red tongue of flame.',
    'HAYALET': 'GHOST', 'Mor sis ve süzülen ruh ışıkları.': 'Purple mist and drifting spirit lights.'
  });

  // ------------------------------------------------------------------ src/meta.js (görevler, madalyalar)
  I.add({
    'GEMİ': 'SHIP', 'GEMİ #': 'SHIP #',
    'DÜŞMAN AVI': 'ENEMY HUNT', '# düşman vur': 'Hit # enemies',
    'ALTIN AVCISI': 'GOLD HUNTER', '# altın topla': 'Collect # gold',
    'BEKÇİ AVI': 'GUARDIAN HUNT', 'Bir bekçi yen': 'Defeat a guardian',
    'YOL AL': 'PRESS ON', '# etap geç': 'Clear # stages',
    'HASARSIZ': 'UNSCATHED', 'Hasar almadan bir etap bitir': 'Finish a stage without damage',
    'PATLAMA ATEŞİ': 'BLAST FIRE', '# patlama kullan': 'Use # blasts',
    'MERMİ KALKANI': 'BULLET SHIELD', '# düşman mermisi vur': 'Shoot # enemy bullets',
    'FIRTINA BEKÇİSİ': 'STORM KEEPER', '# buz fırtınası kullan': 'Use # ice storm{s}',
    'KRİSTAL KIRICI': 'CRYSTAL BREAKER', '# kristal parçala': 'Shatter # crystals',
    'UZUN UÇUŞ': 'LONG FLIGHT', '# dakikadan uzun bir oyun oyna': 'Play a run longer than # minutes',
    'ZİNCİR': 'CHAIN', '# kombo yap': 'Reach a # combo',
    'YAKIT İSTASYONU': 'FUEL STATION', '# yakıt istasyonu kullan': 'Use # fuel stations',
    'MAYIN TARLASI': 'MINEFIELD', '# mayın patlat': 'Blow up # mines',
    'GÜÇ TOPLAYICI': 'POWER COLLECTOR', '# güçlendirme topla': 'Collect # power-ups',
    'AVCI AVI': 'HUNTER HUNT', '# avcı düşür': 'Down # hunters',
    'Görev tamamlandı': 'Mission complete', 'Madalya': 'Medal',
    'İLK ADIMLAR': 'FIRST STEPS', 'SAVAŞ': 'COMBAT', 'BEKÇİLER': 'GUARDIANS', 'ZENGİNLİK': 'WEALTH', 'KOLEKSİYON': 'COLLECTION', 'USTALIK': 'MASTERY', 'GİZLİ': 'SECRET',
    'İLK KIVILCIM': 'FIRST SPARK', 'İlk düşmanı vur': 'Hit your first enemy',
    'İLK ETAP': 'FIRST STAGE', 'Bir etap geç': 'Clear a stage',
    'İLK BEKÇİ': 'FIRST GUARDIAN',
    'AVCI I': 'HUNTER I', 'AVCI II': 'HUNTER II', 'AVCI III': 'HUNTER III',
    'MERMİ AVCISI': 'BULLET HUNTER', 'PATLATICI': 'BLASTER', 'PATLAMA USTASI': 'BLAST MASTER', 'BUZ ÇAĞI': 'ICE AGE', 'ZİNCİR USTASI': 'CHAIN MASTER',
    'TÜR BİLİMCİ': 'TAXONOMIST', 'Her düşman türünden en az birini vur': 'Hit at least one of every enemy type',
    'BEKÇİ KATİLİ': 'GUARDIAN SLAYER', '# bekçi yen': 'Defeat # guardians',
    'BEKÇİLERİN KÂBUSU': "GUARDIANS' NIGHTMARE",
    'BEKÇİ ALBÜMÜ': 'GUARDIAN ALBUM', '# farklı bekçiyi yen': 'Defeat # different guardians',
    'ŞİMŞEK ÇAKTI': 'LIGHTNING STRIKE', 'Bir bekçiyi # saniyede yen': 'Defeat a guardian in # seconds',
    'HAZİNE I': 'TREASURE I', 'HAZİNE II': 'TREASURE II', 'HAZİNE III': 'TREASURE III', 'Toplam # altın topla': 'Collect # gold in total',
    'TEK SEFERDE': 'IN ONE GO', 'Bir oyunda # altın topla': 'Collect # gold in one run',
    'YENİ GEMİ': 'NEW SHIP', 'Bir gemi satın al': 'Buy a ship',
    'FİLO': 'FLEET', 'Tüm gemileri satın al': 'Buy all ships',
    'YENİ PİLOT': 'NEW PILOT', 'Bir pilot satın al': 'Buy a pilot',
    'MÜRETTEBAT': 'CREW', 'Tüm pilotları satın al': 'Buy all pilots',
    'EFSANE PİLOT': 'LEGENDARY PILOT', 'Pilot seviyesi #': 'Pilot level #',
    'KÂŞİF': 'EXPLORER', '#. etaba ulaş': 'Reach stage #',
    'YOLCU': 'TRAVELER', 'DERİN BUZ': 'DEEP ICE',
    'GEÇİT AÇILDI': 'PASS OPENED', '#. etabı geç, oyunu bitir': 'Clear stage # and finish the game',
    'KUSURSUZ': 'FLAWLESS', '# etabı hasarsız bitir': 'Finish # stages without damage',
    'DOKUNULMAZ': 'UNTOUCHABLE',
    'YILDIZ TOPLAYICISI': 'STAR COLLECTOR', '# yıldız kazan': 'Earn # stars',
    'TÜM GÖKYÜZÜ': 'THE WHOLE SKY',
    'KUTUP SAATİ': 'POLAR HOUR', 'Toplam # saat uç': 'Fly # hour{s} in total',
    'ERKEN VEDA': 'EARLY GOODBYE', '#. etapta düş': 'Crash in stage #',
    'KAÇIRDIN': 'GOT AWAY', '# bekçinin kaçmasına izin ver': 'Let # guardians escape',
    'GECE KUŞU': 'NIGHT OWL', 'Gece 00:00–05:00 arasında bir oyun bitir': 'Finish a run between 00:00 and 05:00',
    'TUTUMLU': 'THRIFTY', 'Patlama ve buz fırtınası kullanmadan 5. etaba ulaş': 'Reach stage 5 without using blast or ice storm',
    'YILMAYAN': 'RELENTLESS', '# kez düş ve yine de uç': 'Crash # times and keep flying',
    'Gizli madalya': 'Secret medal', 'ALINDI': 'CLAIMED', 'MADALYALAR': 'MEDALS', 'GÖREVLER': 'MISSIONS',
    '#/# madalya': '#/# medals', '# yıldız': '# stars', 'Günlük görevler': 'Daily missions', '#/# tamamlandı': '#/# done',
    'Yenilenmeye kalan': 'Resets in', 'GERİ': 'BACK'
  });

  // ------------------------------------------------------------------ src/intro.js (çizgi roman)
  I.add({
    'KRİYO-7.': 'KRIYO-7.', 'GALAKSİNİN EN SOĞUK DÜNYASI.': 'THE COLDEST WORLD IN THE GALAXY.',
    'İÇ ISI': 'INSIDE TEMP', 'ÜS ISISI': 'BASE TEMP',
    'ÜSLERİN ISISI TÜKENİYOR.': 'THE BASES ARE LOSING HEAT.', 'ANA ÜS YAKIT BEKLİYOR...': 'MAIN BASE NEEDS FUEL...',
    'YOL UZUN. GEMİYİ ESKİ ISI': "IT'S A LONG ROAD. REFUEL AT", 'İSTASYONLARINDA DOLDUR.': 'THE OLD HEAT STATIONS.',
    'PİLOT NOVA': 'PILOT NOVA', 'KARGO YÜKLENDİ.': 'CARGO LOADED.', 'ANA ÜSSE YETİŞECEĞİM!': "I'LL MAKE IT TO MAIN BASE!",
    'VUUUŞ!': 'WHOOSH!', 'AMA KANYONDA': 'BUT IN THE CANYON', 'YALNIZ DEĞİLSİN...': "YOU'RE NOT ALONE...",
    'SAYI #1 · KRİYO-7 GÜNLÜKLERİ': 'ISSUE #1 · KRIYO-7 CHRONICLES', 'KRAK!': 'CRACK!', 'KRRAK!': 'CRRACK!',
    'YAKIT ULAŞTI.': 'FUEL DELIVERED.', 'ANA ÜS YENİDEN ISINDI!': 'MAIN BASE IS WARM AGAIN!',
    'AMA GÖK YARILDI...': 'BUT THE SKY SPLIT OPEN...', 'BUZ KÜTLELERİ': 'CHUNKS OF ICE ARE', 'ÜSSE YAĞIYOR!': 'RAINING ON THE BASE!',
    'ÜSSÜ BIRAKMAM.': "I WON'T LEAVE THE BASE.", 'TARETLERİ ISITIN!': 'WARM UP THE TURRETS!',
    'DALGA DALGA GELİYORLAR.': 'THEY COME WAVE AFTER WAVE.', 'ÜSSÜ SEN KORUYACAKSIN!': "YOU'LL DEFEND THE BASE!",
    'BUZ ÜSSÜ': 'ICE BASE', 'SAVUNMASI': 'DEFENSE', 'SAYI #2': 'ISSUE #2', 'SAYI #2 · BUZ ÜSSÜ SAVUNMASI': 'ISSUE #2 · ICE BASE DEFENSE'
  });

  // ------------------------------------------------------------------ src/foes.js, src/fortress-art.js
  I.add({
    'BUZ GÖZCÜSÜ': 'ICE WATCHER', 'KUTUP KALAMARI': 'POLAR SQUID', 'KIRAĞI ŞAHİNİ': 'FROST HAWK',
    'ÇİFT HASAR': 'DOUBLE DAMAGE', '10 sn ×2 hasar': '×2 damage for 10 s', 'KRİTİK': 'CRITICAL', '%25 ihtimalle ×5': '25% chance of ×5',
    'DELİCİ': 'PIERCING', 'Arkadaki bloğu da deler': 'Also pierces the block behind', 'ÇOKLU ATIŞ': 'MULTI SHOT', '+2 namlu': '+2 barrels',
    'Yandakilere sıçrar': 'Splashes to neighbors', 'DONDURUCU': 'FREEZER', 'İniş 5 sn durur': 'Descent stops for 5 s'
  });

  // ------------------------------------------------------------------ src/game/10-input.js, 20-flow-pages.js
  I.add({
    'TEST: BEKÇİYE ATLANDI': 'TEST: SKIPPED TO GUARDIAN',
    'MAĞAZA': 'STORE', 'HARİTA': 'MAP', 'KARTLAR': 'CARDS', 'GÜNÜN ETABI': 'DAILY STAGE', 'LİDERLİK': 'LEADERS',
    'YENİ AÇILDI': 'NEW UNLOCK', '#. ETABI BİTİRİNCE AÇILIR': 'UNLOCKS AFTER STAGE #',
    'MÜZİK': 'MUSIC', 'EFEKTLER': 'SOUND FX', 'TİTREŞİM': 'VIBRATION', 'EKRAN SARSINTISI': 'SCREEN SHAKE', 'DÜĞMELER': 'BUTTONS',
    'DÜŞÜK GRAFİK (HIZLI)': 'LOW GRAPHICS (FAST)', 'FPS GÖSTER': 'SHOW FPS', 'RENK KÖRÜ MODU': 'COLORBLIND MODE', 'YAZI BOYUTU': 'TEXT SIZE',
    'AYARLAR': 'SETTINGS', 'AÇIK': 'ON', 'KAPALI': 'OFF', 'BÜYÜK': 'LARGE', 'SAĞDA': 'RIGHT', 'SOLDA': 'LEFT', 'ANA EKRANA EKLE': 'ADD TO HOME',
    'KRİYO-7 · YAKIT KURYESİ': 'KRIYO-7 · FUEL COURIER', 'EVE ULAŞTIM!': 'I MADE IT HOME!', 'YOLCULUK BİTTİ': 'JOURNEY OVER', 'PUAN': 'SCORE',
    'Buzul Geçidi’nde # puan! Etap #': '# points in Buzul Geçidi! Stage #',
    'BULUT KAYDI BİRLEŞTİ': 'CLOUD SAVE MERGED', 'TÜM ZAMANLAR': 'ALL TIME', 'BU HAFTA': 'THIS WEEK', 'BUGÜN': 'TODAY',
    'Çevrimiçi liderlik yakında.': 'Online leaderboard coming soon.', 'Şimdilik kendi rekorların:': 'For now, your own records:',
    'EN İYİ PUAN': 'BEST SCORE', 'EN UZAK ETAP': 'FARTHEST STAGE', 'BUGÜNÜN ETABI': "TODAY'S STAGE",
    'Skorunu kaydetmek için giriş yap.': 'Sign in to save your score.',
    'Yükleniyor…': 'Loading…', 'Liste alınamadı. Bağlantını kontrol et.': "Couldn't load the list. Check your connection.",
    'Henüz skor yok. İlk sen ol!': 'No scores yet. Be the first!',
    'AL': 'CLAIM', 'olay bitti': 'event over', 'ÇIKIŞ YAP': 'SIGN OUT', 'GOOGLE İLE GİRİŞ YAP': 'SIGN IN WITH GOOGLE',
    '# PUAN': '# PTS', 'PUAN YOK': 'NO POINTS', 'HIZ': 'SPEED', 'TEHLİKE': 'DANGER',
    'CAN': 'HP', 'CAN # (silahına göre artar)': 'HP # (scales with your weapon)', 'İLK GÖRÜLDÜĞÜ ETAP': 'FIRST SEEN IN STAGE', 'YENİLEN': 'DEFEATED',
    '# kart': '# cards',
    'GÜNLÜK ÖDÜL': 'DAILY REWARD', '#. GÜN': 'DAY #', 'her gün gel': 'come back daily', 'ödül büyüsün': 'rewards grow',
    'YARDIMCI DRON': 'WING DRONE', 'Sol yanında ateş eder': 'Fires at your left side',
    'ÇİFT ATIŞ': 'DOUBLE SHOT', 'En az iki namludan ateş': 'Fires from at least two barrels',
    'Yakındaki altın ve kartları çeker': 'Pulls in nearby gold and cards',
    'BUZ KALKANI': 'ICE SHIELD', 'Bir darbeyi karşılar': 'Blocks one hit',
    'YEDEK YAKIT': 'RESERVE FUEL', 'Yakıt %20’ye inince bir kez +35': 'One-time +35 when fuel drops to 20%',
    'HÜCUM SETİ': 'ASSAULT SET', 'Dron + Çift Atış + Kalkan · Altın Kasası için': 'Drone + Double Shot + Shield · for the Gold Vault',
    'TOPLAYICI SETİ': 'COLLECTOR SET', 'Mıknatıs + Kalkan + Yakıt': 'Magnet + Shield + Fuel',
    'EKİPMAN HAZIR': 'GEAR READY', 'DEVAM': 'CONTINUE', 'EKİPMAN · TUR BOYUNCA': 'GEAR · LASTS THE RUN', 'HAZIR SETLER': 'READY SETS',
    '# ALTINLA DEVAM ET': 'CONTINUE FOR # GOLD', 'Ekipman veya set seç': 'Pick gear or a set', 'EKİPMANSIZ DEVAM': 'CONTINUE WITHOUT GEAR',
    'Etap bedeli # + ekipman #': 'Stage cost # + gear #'
  });

  // ------------------------------------------------------------------ src/game/30-store-run.js, 40-player.js
  I.add({
    'MOTOR İZİ': 'ENGINE TRAIL', 'TEST · TÜM GEMİ VE PİLOTLAR AÇILDI': 'TEST · ALL SHIPS AND PILOTS UNLOCKED',
    'PİLOT SV': 'PILOT LV', 'SV': 'LV', 'EN ÜST': 'MAX', 'GEMİLER': 'SHIPS', 'PİLOTLAR': 'PILOTS', 'SEÇİLİ': 'SELECTED', 'SEÇ': 'SELECT',
    'ARTI': 'PLUS', 'RÜTBE': 'RANK', 'RÜTBE #': 'RANK #', 'sonraki rütbe # dk': 'next rank in # min', 'YETENEK': 'ABILITY', 'SATIN AL': 'BUY',
    'SONSUZ MOD': 'ENDLESS MODE', 'YARDIMCI DRONLAR': 'WING DRONES', '1. kademe dronla başla': 'Start with a tier 1 drone', 'Bir darbeyi emer': 'Absorbs one hit',
    'EKSTRA FIRTINA': 'EXTRA STORM', 'Beklemeden ikinci bir buz fırtınası': 'A second ice storm with no wait',
    'SİLAH +4': 'WEAPON +4', '4. kademe silahla başla': 'Start with a tier 4 weapon',
    '# ETAP': '# STAGES', '# etap': '# stages', 'herkese aynı': 'same for all', 'istersen takviye al': 'optional reinforcements',
    'TAKVİYESİZ': 'NO REINFORCEMENTS', 'HAFTALIK BEKÇİ': 'WEEKLY GUARDIAN', 'BAŞARISIZ': 'FAILED',
    'GÖREV TAMAM': 'MISSION DONE', 'MADALYA': 'MEDAL',
    'KALKAN KIRILDI': 'SHIELD BROKEN', 'YAKIT BİTTİ — DÜŞTÜN': 'OUT OF FUEL — YOU CRASHED', 'BUZA SAPLANDIN': 'STUCK IN THE ICE',
    'IŞIK ÇİTİNE ÇARPTIN': 'HIT A LIGHT FENCE', 'GİRDABA KAPILDIN': 'CAUGHT IN A WHIRLPOOL', 'GEMİ PARÇALANDI': 'SHIP DESTROYED', 'GEMİLER BİTTİ': 'OUT OF SHIPS',
    'BUZ FIRTINASI HAZIR': 'ICE STORM READY', 'YEDEK YAKIT +35': 'RESERVE FUEL +35', 'ZAMAN YAVAŞLADI': 'TIME SLOWED', 'ÇİFT PUAN': 'DOUBLE SCORE',
    'YAKIT DOLDU': 'FUEL FULL', 'GÖLGE SEKMESİ': 'SHADOW BOUNCE', 'SÜZÜLME BİTTİ': 'GLIDE ENDED', 'FENER': 'BEACON',
    'AYAZ KALKANI YENİLENDİ': 'AYAZ SHIELD RESTORED'
  });

  // ------------------------------------------------------------------ src/game/50-enemies-events.js (silah, olaylar, ipuçları)
  I.add({
    'HIZLI ATIŞ': 'RAPID FIRE', 'HIZLI ATIŞ II': 'RAPID FIRE II', 'HIZLI ATIŞ III': 'RAPID FIRE III',
    'GÜÇLÜ MERMİ': 'POWER SHOT', 'GÜÇLÜ MERMİ II': 'POWER SHOT II', 'GÜÇLÜ MERMİ III': 'POWER SHOT III',
    'ÜÇLÜ ATIŞ': 'TRIPLE SHOT', 'SEKEN MERMİ': 'BOUNCING SHOT', 'ÇİFT SEKME': 'DOUBLE BOUNCE', 'DELİCİ MERMİ': 'PIERCING SHOT',
    'TAM GÜÇ': 'FULL POWER', 'SİLAH GÜÇLENDİ': 'WEAPON UP', 'MİSİL YAĞMURU': 'MISSILE RAIN',
    'SÜZÜLME MOTORU': 'GLIDE ENGINE', 'RÜZGÂR KALKANI': 'WIND SHIELD', 'ÇİFT KALKAN': 'DOUBLE SHIELD',
    'DRONLAR HIZLANDI': 'DRONES SPED UP', 'DRONLAR TAM GÜÇ': 'DRONES AT FULL POWER', 'ÇİT KAPANDI': 'FENCE DOWN',
    'BUZ ÖRÜMCEĞİ': 'ICE SPIDER', 'FIRTINA KARTALI': 'STORM EAGLE', 'BUZ KALESİ': 'ICE FORTRESS', 'KUZEY KRALI': 'NORTH KING',
    'BUZ YILANI': 'ICE SERPENT', 'KRİSTAL GÖZ': 'CRYSTAL EYE', 'KAR DEVİ': 'SNOW GIANT', 'GÖLGE KUZGUN': 'SHADOW RAVEN', 'BUZULUN TANRISI': 'GLACIER GOD',
    'BEKÇİ KAÇTI': 'GUARDIAN ESCAPED', 'METEOR YAĞMURU': 'METEOR SHOWER', 'AURORA · ÇİFT ALTIN': 'AURORA · DOUBLE GOLD', 'ÇİFT ALTIN': 'DOUBLE GOLD', 'KAR FIRTINASI': 'SNOWSTORM',
    'ARA BEKÇİ': 'MINI GUARDIAN', 'ARA BEKÇİ KAÇTI': 'MINI GUARDIAN ESCAPED', 'KİLİTLENİYOR': 'LOCKING ON', 'MÜREKKEP HALKASI': 'INK RING', 'DALIŞ': 'DIVE',
    // ipuçları (satırlar birleştirilip yeniden sarılır)
    'UÇUŞ': 'FLIGHT', 'Parmağını sağa sola sürükle: dümen.': 'Drag your finger left and right to steer.',
    'Yukarı it: hızlan · aşağı çek: yavaşla.': 'Push up: speed up · pull down: slow down.', 'Ateş otomatik.': 'Fire is automatic.',
    '← → ile dümen, ↑ ↓ ile hız.': 'Steer with ← →, speed with ↑ ↓.', 'Boşluk ya da tık: ateş.': 'Space or click: fire.', 'Fareyle de uçabilirsin.': 'You can fly with the mouse too.',
    'GÖREVİN': 'YOUR MISSION', "Kargoyu kanyonun sonundaki Ana Üs'e taşı.": 'Carry the cargo to Main Base at the end of the canyon.',
    'Alttaki çubuk geminin kendi yakıtı: biterse düşersin.': "The bar below is your ship's own fuel: run out and you crash.",
    'Üstünden ne kadar yavaş geçersen': 'The slower you pass over it,', 'o kadar çok yakıt alırsın.': 'the more fuel you get.',
    'DÜŞMANLAR': 'ENEMIES', 'Ateş et ya da kaç. Çarpmak bir gemiye mal olur.': 'Shoot or dodge. A collision costs a ship.',
    'Art arda vuruşlar KOMBO çarpanı verir.': 'Hits in a row give a COMBO multiplier.',
    'GÜÇLENDİRME': 'POWER-UP', 'Dönen kutular güç verir: silah, kalkan,': 'Spinning boxes give power: weapon, shield,',
    "mıknatıs, dron ve dahası. Hepsi KARTLAR'da.": "magnet, drone and more. They're all in CARDS.",
    'Altınla mağazadan gemi ve pilot alırsın,': 'Gold buys ships and pilots in the store,', 'kaldığın etaptan devam edebilirsin.': 'and lets you continue from your stage.',
    'PATLAMA': 'BLAST', 'PATLAMA düğmesine dokun ya da basılı tut,': 'Tap or hold the BLAST button;', 'bırakınca şarjlı patlama ateşler.': 'release to fire a charged blast.',
    'Ateşi basılı tut, şarj olsun;': 'Hold fire to charge;', 'bırakınca patlama ateşler. Her geminin patlaması farklı.': 'release to fire a blast. Every ship has its own.',
    'FIRTINA düğmesi': 'The STORM button', 'X ya da sağ tık:': 'X or right click:',
    'ekrandaki bütün düşmanları ve mermileri siler. 60 sn dolum.': 'clears every enemy and bullet on screen. 60 s recharge.',
    'Her fener yoldaki bir karakol ve kayıt noktası.': 'Each beacon is an outpost and a checkpoint.',
    '100. etap Ana Üs: oraya varınca görev biter.': 'Stage 100 is Main Base: reach it to finish the mission.',
    'BEKÇİ!': 'GUARDIAN!', 'Her 10 etapta bir bekçi gelir.': 'A guardian appears every 10 stages.',
    'Kırmızı uyarılar özel saldırıdır: yeşil alana kaç.': 'Red warnings mean a special attack: run to the green zone.',
    'Her turuncu kutu silahını bir kademe büyütür:': 'Each orange box raises your weapon one tier:',
    'hızlı atış, çift, üçlü, seken ve delici mermi.': 'rapid fire, double, triple, bouncing and piercing shots.',
    'Bir darbeyi emer.': 'Absorbs one hit.', 'Kırılınca kısa süre dokunulmaz olursun.': "When it breaks you're briefly invincible.",
    'İki yanında uçup güdümlü füze atarlar.': 'They fly at your sides and fire homing missiles.', 'Değdikleri güçlendirmeyi de toplarlar.': 'They also pick up power-ups they touch.',
    'Yakındaki altın ve kutuları sana çeker.': 'Pulls nearby gold and boxes to you.', 'Üç kademe; her kademede menzil artar.': 'Three tiers; range grows with each.',
    'Ölene kadar rüzgâr seni itemez.': "Wind can't push you until you die.", 'Kıyıya çarpınca bir kez üstünden süzülürsün.': 'Hit the shore and you glide over it once.',
    'Karada 5 saniyeden fazla kalma!': "Don't stay over land for more than 5 seconds!",
    '4 saniye düşmanlar ve mermiler yavaş.': 'Enemies and bullets are slow for 4 seconds.', 'Sen normal hızdasın.': 'You move at normal speed.',
    '6 saniye kıyılardan geçebilirsin.': 'You can pass through shores for 6 seconds.', '10 saniye tüm puanlar iki kat.': 'All points are doubled for 10 seconds.',
    'YAKIT DOLUMU': 'REFUEL', 'Deposu anında doldurur.': 'Fills the tank instantly.', 'DEVAM ET': 'CONTINUE'
  });

  // ------------------------------------------------------------------ src/game/55-fortress.js, 56-fortress-update.js (Buz Üssü)
  I.add({
    'BUZ ÜSSÜ SAVUNMASI': 'ICE BASE DEFENSE', 'ÜS GÜÇLENDİRMESİ': 'BASE UPGRADES', 'ALTIN DALGA': 'GOLD WAVE', 'ALTIN MERMİ': 'GOLD BULLET',
    'BUZ NEFESİ': 'ICE BREATH', 'BUZ NEFESİ HAZIR': 'ICE BREATH READY', 'Sol alttaki düğmeye bas; buzlar donar ve çatlar.': 'Press the bottom-left button; the ice freezes and cracks.',
    'Kartları daha uzaktan toplar': 'Collects cards from farther away',
    'ODAK': 'FOCUS', 'Aynı buza art arda isabet: her vuruş +%6 hasar (en çok +%60)': 'Repeated hits on the same ice: +6% damage per hit (max +60%)',
    'SİPER': 'BULWARK', 'Üsse çarpan buz %25 az hasar verir · her dalgada +%3 onarım': 'Ice hitting the base deals 25% less damage · +3% repair each wave',
    'NİŞANCI': 'MARKSMAN', 'Kritik vuruş şansı +%8': 'Critical hit chance +8%',
    'LOJİSTİK': 'LOGISTICS', 'İkmal 4 sıra erken gelir · onarım %35 yerine %50': 'Supply arrives 4 rows early · repair 50% instead of 35%',
    'MADENCİ': 'MINER', 'Kırılan buzlardan %25 fazla kristal': '25% more crystals from broken ice',
    'MÜHENDİS': 'ENGINEER', 'Üs taretleri %25 hızlı dolar': 'Base turrets charge 25% faster',
    'DEV AVCISI': 'GIANT HUNTER', 'Gemi atışları bekçi bloklara %40 fazla hasar verir': 'Ship shots deal 40% more damage to guardian blocks',
    'KALE': 'FORTRESS', 'Üs canı +%20 · dronlar %25 sık ateş eder': 'Base HP +20% · drones fire 25% more often',
    'Tek turda # sıra temizle': 'Clear # rows in one run', 'Üs hasar almadan # sıra savun': 'Defend # rows with no base damage',
    'Tek turda # buz kır': 'Break # ice in one run', 'Patlayan buzla # buz kır': 'Break # ice with exploding ice',
    'Tek turda # bekçi blok kır': 'Break # guardian block{s} in one run',
    'GÜNÜN GÖREVİ TAMAM': 'DAILY MISSION DONE',
    'NÖBET TARETİ': 'SENTRY TURRET', 'AĞIR MERMİ': 'HEAVY BULLET', 'her kart kalıcı hasar ekler': 'each card adds permanent damage',
    'KRİTİK YAĞMURU': 'CRITICAL RAIN', '10 sn +%25 şans, ×5': '+25% chance for 10 s, ×5', '10 sn mermi bir bloğu deler': 'bullets pierce one block for 10 s',
    'ÜÇLÜ NAMLU': 'TRIPLE BARREL', 'ilk kart çift, ikinci kart üçlü atış açar': 'first card unlocks double, second triple shot',
    'KANAT DRONU': 'WING DRONE', 'ilk kart sol, ikinci kart sağ dronu açar': 'first card unlocks the left, second the right drone',
    '10 sn %30 sıçrama': '30% splash for 10 s', 'DONDURMA': 'FREEZE', '5 sn bloklar durur': 'blocks stop for 5 s',
    'ATEŞ GÜCÜ': 'FIREPOWER', 'seviye başına silah hasarı': 'weapon damage per level',
    'SERİ ATIŞ': 'QUICK FIRE', 'seviye başına daha sık atış': 'faster fire per level',
    'KRİTİK VURUŞ': 'CRITICAL HIT', 'artan kritik şansı · kritik ×3': 'rising crit chance · crit ×3',
    'DRON ZIRHI': 'DRONE ARMOR', 'açılan dronlara hasar ve atış sıklığı': 'damage and fire rate for unlocked drones',
    'ÜS ZIRHI': 'BASE ARMOR', 'her seviye +15 üs canı': '+15 base HP per level',
    'GEMİYİ SAĞA SOLA SÜRÜKLE': 'DRAG THE SHIP LEFT AND RIGHT', 'Parmağını kaydır; ateş kendiliğinden açılır.': 'Slide your finger; firing starts by itself.',
    'Fareyle sürükle ya da ok tuşlarını kullan; ateş otomatik.': 'Drag with the mouse or use the arrow keys; fire is automatic.',
    'DÜŞEN KARTLARI TOPLA': 'COLLECT FALLING CARDS', 'Kırdığın buzlardan kart düşer; üstüne git, gücün artar.': 'Broken ice drops cards; fly over them to power up.',
    'ÜSSÜ KORU': 'PROTECT THE BASE', 'Buzlar aşağı inerse üs canı azalır. Can biterse tur sona erer.': 'Ice that gets through lowers base HP. At zero the run ends.',
    'HEDEF': 'TARGET', '#. DALGA': 'WAVE #', 'ÜS KALKANI': 'BASE SHIELD', 'ÜS ONARILDI': 'BASE REPAIRED',
    'DALGA': 'WAVE', 'DALGA #–#': 'WAVES #–#', 'BEKÇİ BLOK': 'GUARDIAN BLOCK', 'BÖLÜM SONU BEKÇİSİ': 'FINAL GUARDIAN',
    'KALKAN TUTTU': 'SHIELD HELD', '# KALDI': '# LEFT', 'KALKAN TÜKENDİ': 'SHIELD DEPLETED', 'SAĞ TARET': 'RIGHT TURRET', 'SOL TARET': 'LEFT TURRET',
    'SONSUZ BONUSU': 'ENDLESS BONUS',
    'DAYAN, YETİŞTİM!': "HANG ON, I'M HERE!", 'ARKANI KOLLUYORUM!': "I'VE GOT YOUR BACK!", 'BUZLARI BANA BIRAK!': 'LEAVE THE ICE TO ME!', 'YOLU AÇIYORUM!': 'CLEARING THE WAY!',
    'ÜSSÜ BIRAKMAYIZ!': "WE WON'T LOSE THE BASE!", 'TAM ZAMANINDA!': 'RIGHT ON TIME!', 'KANADINDAYIM!': "I'M ON YOUR WING!", 'SIRA BENDE!': 'MY TURN!',
    'HATTI TUT!': 'HOLD THE LINE!', 'TAKVİYE BURADA!': 'REINFORCEMENTS HERE!', 'SEN ÜSSE BAK!': 'YOU WATCH THE BASE!', 'BERABER KIRARIZ!': "WE'LL BREAK IT TOGETHER!",
    'BİR GEÇİŞ YAPACAĞIM!': "I'M MAKING A PASS!", 'BU DALGA BENDEN!': "THIS WAVE'S ON ME!", 'GÖZÜM HEDEFTE!': 'EYES ON TARGET!', 'BANA BİR KORİDOR AÇ!': 'OPEN ME A LANE!',
    'HATTA GİRİYORUM!': 'JOINING THE LINE!', 'BURAYI TUTARIZ!': "WE'LL HOLD HERE!"
  });

  // ------------------------------------------------------------------ src/game/57-fortress-draw.js
  I.add({
    'SONSUZ': 'ENDLESS', 'REKOR': 'RECORD', 'ÜS': 'BASE', 'İKMAL': 'SUPPLY', 'GÜNÜN GÖREVİ': 'DAILY MISSION', 'YILDIRIM': 'LIGHTNING',
    'DURAKLADI': 'PAUSED', 'TURU BİTİR': 'END RUN', 'Bitirince ulaştığın dalganın altın ödülünü alırsın.': 'Ending now pays the gold reward for the wave you reached.',
    'ATLA': 'SKIP', 'sesi açmak için dokun': 'tap to unmute', 'sesi açmak için tıkla': 'click to unmute', 'Sonraki panel için tıkla veya dokun': 'Click or tap for the next panel',
    'KRİYO-7 · İKMAL ÜSSÜ': 'KRIYO-7 · SUPPLY BASE', 'EN İYİ DALGA': 'BEST WAVE', 'TAMAMLANDI': 'COMPLETE', 'PİLOT': 'PILOT',
    'SIRA': 'ROW', 'SIRA #–#': 'ROWS #–#', '+# SIRA': '+# ROWS', 'Kalıcı üs yükseltmeleri': 'Permanent base upgrades',
    '# atış': '# shots', 'hasar #': 'damage #', 'dron hasarı %# → %#': 'drone damage #% → #%', '# can → #': '# HP → #', '# can': '# HP',
    '# ÇARPMA': '# HIT{S}', 'HASARSIZ GEÇER': 'DEAL NO DAMAGE', 'ONARIM': 'REPAIR', 'ÜS CANI': 'BASE HP',
    '%# HIZLI ATEŞ': '#% FASTER FIRE', 'SONRAKİ İKMALE DEK': 'UNTIL NEXT SUPPLY', 'SAVUNMAYA KATKISI YOK': 'NO DEFENSE BONUS',
    'İKMAL GELDİ': 'SUPPLY ARRIVED', 'BİRİNİ SEÇ': 'PICK ONE',
    'ÜS SAVUNULDU!': 'BASE DEFENDED!', 'BEKÇİ ÜSSE ULAŞTI!': 'GUARDIAN REACHED THE BASE!', 'ÜS DÜŞTÜ!': 'THE BASE FELL!',
    '#. DALGA TAMAMLANDI': 'WAVE # COMPLETE', 'BÖLÜM BAŞARISIZ': 'CHAPTER FAILED', 'SONSUZ REKORU': 'ENDLESS RECORD',
    'BU TUR +# SIRA': 'THIS RUN +# ROWS', 'REKOR +# SIRA': 'RECORD +# ROWS', 'YENİ REKOR!': 'NEW RECORD!',
    'toplam #': 'total #', '# blok': '# blocks', 'SONSUZA DEVAM': 'CONTINUE ENDLESS', 'TEKRAR': 'RETRY', 'MENÜ': 'MENU', 'YÜKSELTME ALINABİLİR': 'UPGRADE AVAILABLE'
  });

  // ------------------------------------------------------------------ src/game/60-intro-codex-ultis.js (kartlar, bekçi özel saldırıları)
  I.add({
    'BUZ MAYINI': 'ICE MINE', 'Suyun üstünde salınan donmuş patlayıcı. Ateşle ya da uzak dur.': 'A frozen explosive bobbing on the water. Shoot it or keep away.',
    'DEVRİYE BOTU': 'PATROL BOAT', 'Kıyıdan kıyıya gider; 5. etaptan sonra aşağı doğru ateş eder.': 'Goes shore to shore; fires downward after stage 5.',
    'SÜZÜLEN DRON': 'GLIDING DRONE', 'Ekranı yanlamasına geçer; 25. etaptan sonra mermi bırakır.': 'Crosses the screen sideways; drops bullets after stage 25.',
    'AVCI': 'HUNTER', 'Hizana kayıp üstüne gelir; 15. etaptan sonra nişan alır.': 'Slides into your lane and comes at you; aims after stage 15.',
    'GÖZCÜ KULESİ': 'WATCHTOWER', 'YAPI': 'STRUCTURE', 'Nehir ortasındaki zırhlı kule; namlusu seni izler, yaylım atar.': 'Armored tower mid-river; its barrel tracks you and fires bursts.',
    'BUZ BARİYERİ': 'ICE BARRIER', 'Geçidi kapatan buz blokları. Ateşle kır, çarparsan dağılırsın.': 'Ice blocks sealing the pass. Shoot through them; crash and you shatter.',
    'IŞIK ÇİTİ': 'LIGHT FENCE', 'Aralıklarla yanan ışın. Söndüğünde geç ya da uçtaki kuleyi vur.': 'A beam that flickers on and off. Pass when it is off or shoot the end tower.',
    'GİRDAP': 'WHIRLPOOL', 'DOĞA': 'NATURE', 'Seni içine çeker. Kenarından güçlü dümenle sıyrıl.': 'Pulls you in. Steer hard to slip past its edge.',
    'BUZ EŞEKARISI': 'ICE WASP', 'Zikzak çizerek iner, üçlü yelpaze atar.': 'Zigzags down and fires a triple fan.',
    'DENİZALTI': 'SUBMARINE', 'Dalınca vurulmaz; yüzeye çıkınca etrafına halka atar.': "Can't be hit while submerged; fires a ring when it surfaces.",
    'KRİSTAL ÇEKİRDEK': 'CRYSTAL CORE', 'Dönen artı ateşi; vurulunca üç parçaya bölünür.': 'Spinning cross fire; splits into three when hit.',
    'KIRIK KRİSTAL': 'CRYSTAL SHARD', 'Çekirdekten kopan parça; kısa süre sonra sana yönelir.': 'A piece broken off the core; soon turns toward you.',
    'HAVAN BOTU': 'MORTAR BOAT', 'Gideceğin yere mermi yağdırır; kırmızı hedef işaretini izle.': "Shells where you're heading; watch the red target marker.",
    'Meteor yağmurunda düşer; gölgesi büyüdükçe yaklaşır. Vurulabilir.': 'Falls during meteor showers; closer as its shadow grows. Can be shot.',
    'ARA BEKÇİ · KARA': 'MINI GUARDIAN · LAND', 'Kıyıdaki kristal kule. Dönen namlular ve uzun kilitlenmeli lazer; sonra karşı kıyıya sıçrar.': 'Crystal tower on the shore. Spinning barrels and a long lock-on laser; then leaps to the other shore.',
    'ARA BEKÇİ · SU': 'MINI GUARDIAN · WATER', 'Nişanlı üçlü ve mürekkep halkası; halkayla birlikte kristal parçaları salar.': 'Aimed triple shot and an ink ring; releases crystal shards with the ring.',
    'ARA BEKÇİ · HAVA': 'MINI GUARDIAN · AIR', 'Hızlı salınır, tüy yaylımı atar ve üstüne dalış yapar.': 'Sways fast, fires feather bursts and dives at you.',
    'Zırhlı gözetleme gemisi. Yelpaze ateşi; özel: Radar Süpürmesi.': 'Armored surveillance ship. Fan fire; special: Radar Sweep.',
    'Kristal karınlı dev örümcek. Çift spiral; özel: Örümcek Atılımı.': 'Giant spider with a crystal belly. Double spiral; special: Spider Lunge.',
    'Beyaz enseli kutup kartalı. Geniş yaylım atar, fırtına yaklaşınca kanat uçları elektriklenir.': 'White-naped polar eagle. Fires wide bursts; its wingtips crackle as the storm nears.',
    'Yüzen taş kale. Yarım halka dalgası; özel: Bombardıman.': 'A floating stone fortress. Half-ring wave; special: Bombardment.',
    'Rün halkalı hükümdar. Önceki desenleri sırayla; özel: Don Dalgası.': 'Rune-ringed monarch. Earlier patterns in turn; special: Frost Wave.',
    'Sudan yükselen deniz yılanı. Dolanan akışlar; özel: Kuyruk Süpürmesi.': 'Sea serpent rising from the water. Coiling streams; special: Tail Sweep.',
    'Kristal halkalı dev göz. Altı kollu sarmal; özel: Ölüm Bakışı.': 'Giant eye with a crystal ring. Six-armed spiral; special: Death Gaze.',
    'Kaya fırlatan buz devi. Parçalanan kaya; özel: Yer Sarsıntısı.': 'Rock-hurling ice giant. Shattering rocks; special: Ground Quake.',
    'Işınlanan gölge kuş. Nişanlı beşli ve halka; özel: Karanlık.': 'Teleporting shadow bird. Aimed five-shot and ring; special: Darkness.',
    'Buzulun efendisi. Bütün desenler sırayla; özel: Yargı.': 'Lord of the glacier. Every pattern in turn; special: Judgment.',
    'Silahı yükseltir. 16. kademede füze yağmuru başlatır.': 'Upgrades your weapon. At tier 16 it starts a missile rain.',
    'İki yardımcı dron güdümlü füze atar. 3 kademe.': 'Two wing drones fire homing missiles. 3 tiers.',
    'Yakındaki altını ve kartları çeker. 3 kademe.': 'Pulls in nearby gold and cards. 3 tiers.',
    'Can kaybedene kadar rüzgârı engeller.': 'Blocks the wind until you lose a life.',
    'Kıyıyı bir kez aşmanı sağlar. Karada süre 5 sn.': 'Lets you cross the shore once. 5 s limit over land.',
    'ZAMAN YAVAŞLATMA': 'TIME SLOW', '4 sn düşmanlar ve mermiler yavaşlar.': 'Enemies and bullets slow down for 4 s.',
    '6 sn kıyılardan geçebilirsin.': 'You can pass through shores for 6 s.', '10 sn tüm puanlar iki kat.': 'All points doubled for 10 s.',
    'Yakıtı anında doldurur.': 'Refills fuel instantly.',
    'Gemi ve drona kart başına en az 1 hasar ekler. Turda en fazla 4 kart.': 'Adds at least 1 damage per card to ship and drones. Max 4 cards per run.',
    'İlk kart çift, ikinci kart üçlü atış açar.': 'First card unlocks double, second triple shot.',
    'İlk kart sol dronu, ikinci kart sağ dronu açar. Üçüncü kart ikisini güçlendirir.': 'First card unlocks the left drone, second the right. A third powers up both.',
    'Taret kurar ve yükseltir. Sol taret 5 olunca sağ açılır.': 'Builds and upgrades a turret. The right one unlocks when the left reaches 5.',
    'TAKVİYE ÇAĞRISI': 'REINFORCEMENT CALL',
    'Rastgele bir pilot gelir ve özel saldırısını bir kez yapar. Her 5. sıradaki kartın takviye olma şansı %0,5.': 'A random pilot arrives and uses their special attack once. Every 5th-row card has a 0.5% chance to be a reinforcement.',
    'Topladığında yakındaki buzları çatlatıp savurur. Bekçinin zayıf noktasını 4 sn açar.': "On pickup it cracks and scatters nearby ice. Exposes the guardian's weak spot for 4 s.",
    'Üstte birikir. Sayaca dokununca geminin hizasında 3 normal buza kadar kırar.': "Stacks at the top. Tap the counter to break up to 3 normal ice in your ship's lane.",
    'BUZ ÜSSÜ’NE ÖZEL': 'ICE BASE ONLY', 'YENİ KART': 'NEW CARD', 'Koleksiyona eklendi': 'Added to collection',
    'RADAR SÜPÜRMESİ': 'RADAR SWEEP', 'ÖRÜMCEK ATILIMI': 'SPIDER LUNGE', 'FIRTINA': 'STORM', 'BOMBARDIMAN': 'BOMBARDMENT', 'DON DALGASI': 'FROST WAVE',
    'KUYRUK SÜPÜRMESİ': 'TAIL SWEEP', 'ÖLÜM BAKIŞI': 'DEATH GAZE', 'YER SARSINTISI': 'GROUND QUAKE', 'KARANLIK': 'DARKNESS', 'YARGI': 'JUDGMENT',
    'IŞINA YAKALANDIN': 'CAUGHT IN THE BEAM', 'DON DALGASINA YAKALANDIN': 'CAUGHT IN THE FROST WAVE', 'KUYRUK SÜPÜRMESİNE ÇARPTIN': 'HIT BY THE TAIL SWEEP',
    'KİLİTLENDİ · KAÇ!': 'LOCKED ON · RUN!', 'GÜVENLİ': 'SAFE', 'BEKÇİ YENİLDİ': 'GUARDIAN DEFEATED', 'ÇİT YOK EDİLDİ': 'FENCE DESTROYED'
  });

  // ------------------------------------------------------------------ src/game/70-update.js … 85-player-hud.js
  I.add({
    'BEKÇİYE ÇARPTIN': 'HIT THE GUARDIAN', 'PİLOT SEVİYESİ': 'PILOT LEVEL',
    'TANK!': 'CLANK!', 'KLANK!': 'CLANG!', 'DANK!': 'DONK!', 'ŞANGIR!': 'CRASH!',
    'SON KİLİT': 'FINAL LOCK', 'ALTIN KASASI': 'GOLD VAULT', 'KİLİTLERİ KIR!': 'BREAK THE LOCKS!', 'ALTINLARI TOPLA!': 'GRAB THE GOLD!',
    'KAÇTI': 'MISSED', 'TÜNEL KOŞUSU': 'TUNNEL RUN', 'BİTTİ': 'COMPLETE', 'HALKA': 'RINGS', 'ZIRH AÇIK': 'ARMOR OPEN',
    'GEMİ GELİŞTİ': 'SHIP UPGRADED', 'KADEME': 'TIER', 'ALTIN KOLU': 'GOLD CHANNEL', 'SAKİN KOL': 'CALM CHANNEL',
    'çok altın': 'lots of gold', 'tehlikeli': 'dangerous', 'düşman yok': 'no enemies', 'az altın': 'little gold',
    'KOMBO': 'COMBO', 'ETAP # TAMAM': 'STAGE # CLEAR', 'isabet %#': 'accuracy #%',
    'YAKIT İSTASYONU BUL!': 'FIND A FUEL STATION!', 'HIZLI AKINTI': 'FAST CURRENT', 'RÜZGÂR': 'WIND',
    'HAREKET HASSASİYETİ': 'MOVE SENSITIVITY', 'BÖLÜM # TAMAMLANDI': 'CHAPTER # COMPLETE', 'SON FENER': 'LAST BEACON',
    'eve son birkaç kulaç kaldı': 'just a few strokes from home', 'artık buradan bedava başlayabilirsin': 'you can now start here for free',
    '#. BÖLÜM': 'CHAPTER #'
  });

  // ------------------------------------------------------------------ src/game/90-title-boot.js (ana menü, oyun sonu, duraklatma)
  I.add({
    'YENİ': 'NEW', 'GEMİ SEÇ': 'PICK SHIP', 'PİLOT SEÇ': 'PICK PILOT', 'en üst seviye': 'max level', 'sonraki seviye # dk uçuşta': 'next level in # min of flight',
    'YENİ OYUN': 'NEW GAME', 'DEVAM · ilk fenerden sonra açılır': 'CONTINUE · unlocks after the first beacon', 'ETAP # SONRASI': 'AFTER STAGE #',
    'NASIL OYNANIR': 'HOW TO PLAY', 'Yakıtın bitmeden buz kanyonunu geç.': 'Cross the ice canyon before your fuel runs out.',
    'Yakıt istasyonlarının üstünden yavaş geçersen': 'Pass slowly over fuel stations', 'daha çok yakıt alırsın. Fenerler kayıt noktasıdır;': 'to get more fuel. Beacons are checkpoints;',
    'altınla kaldığın etaptan devam edebilirsin.': 'gold lets you continue from your stage.',
    'SÜRÜKLE': 'DRAG', 'yön': 'steer', 'YUKARI': 'UP', 'AŞAĞI': 'DOWN', 'hızlan': 'speed up', 'yavaşla': 'slow down', 'otomatik': 'automatic',
    'dokun: at · basılı tut: şarj': 'tap: fire · hold: charge', 'ekrandaki her şeyi siler (60 sn)': 'clears the whole screen (60 s)', 'SAĞ ÜST': 'TOP RIGHT',
    'duraklat': 'pause', 'ses': 'sound', 'BOŞLUK': 'SPACE', 'TIK': 'CLICK', 'ateş': 'fire', 'BASILI TUT': 'HOLD', 'şarj et, bırak: patlama': 'charge, release: blast',
    'SAĞ TIK': 'RIGHT CLICK', 'buz fırtınası (60 sn)': 'ice storm (60 s)', 'FARE': 'MOUSE', 'yön + hız': 'steer + speed', 'hareket hassasiyeti': 'move sensitivity',
    'HAFTA': 'WEEK', 'İNDİRME SÜRESİ': 'TAKEDOWN TIME', 'bekçiyle # sn dövüştün': 'fought the guardian for # s', 'bekçiye ulaşamadın': 'never reached the guardian',
    'BU HAFTANIN REKORU!': "THIS WEEK'S RECORD!", 'BU HAFTANIN EN İYİSİ': "THIS WEEK'S BEST",
    'silah 10 · 1 dron · 3 gemi · herkese aynı bekçi': 'weapon 10 · 1 drone · 3 ships · same guardian for all',
    'YENİDEN DENE': 'TRY AGAIN', 'ANA MENÜ': 'MAIN MENU', 'SONSUZ MOD BİTTİ': 'ENDLESS MODE OVER', 'GÜNÜN ETABI TAMAM': 'DAILY STAGE CLEAR', 'GÜNÜN ETABI BİTTİ': 'DAILY STAGE OVER',
    'ZAFER!': 'VICTORY!', 'EVE ULAŞTIN': 'YOU MADE IT HOME', '# ETAP TAMAM': '# STAGES CLEAR', 'BUGÜNÜN REKORU!': "TODAY'S RECORD!", 'BUGÜNÜN EN İYİSİ': "TODAY'S BEST",
    'KAZANILAN ALTIN': 'GOLD EARNED', 'TOPLAM ALTIN': 'TOTAL GOLD',
    '# MADALYA': '# MEDAL{S}', '# GÖREV': '# MISSION{S}', '# YENİ KART': '# NEW CARD{S}', 'BU TURDA': 'THIS RUN', 'bu yolculukta +#': 'this run +#',
    'SKORU PAYLAŞ': 'SHARE SCORE', 'BAŞTAN BAŞLA': 'START OVER',
    'Devam edince puan sıfırlanır, etabın başından başlarsın.': 'Continuing resets your score and restarts the stage.', 'Devam için # altın daha gerekli.': 'Need # more gold to continue.',
    'SONSUZ MODA DEVAM': 'CONTINUE TO ENDLESS', 'Sonsuz modda kanyon bitmez, her etap biraz daha zorlaşır.': 'In endless mode the canyon never ends; each stage gets a bit harder.',
    'YENİDEN BAŞLA': 'RESTART', 'SOLUCAN DELİĞİ': 'WORMHOLE', 'İLERİDE ALTIN KASASI...': 'GOLD VAULT AHEAD...', 'TÜNEL KOŞUSU BAŞLIYOR...': 'TUNNEL RUN STARTING...',
    'KANYONUN ÖTE YAKASINA...': 'TO THE FAR SIDE OF THE CANYON...', 'OYUNDAN ÇIK': 'QUIT GAME', 'Çıkınca bu etaptan altınla devam edebilirsin.': 'After quitting you can continue this stage with gold.',
    'Hassasiyeti düğmelerle ayarla': 'Adjust sensitivity with the buttons', 'BEKÇİYE ATLANIYOR': 'SKIPPING TO GUARDIAN'
  });

  // ------------------------------------------------------------------ index.html (yan paneller)
  I.add({
    "Kriyo-7 adlı buz gezegenindeki üsler donuyor. Sen yakıt kuryesisin: gemindeki kargoyu 100 etaplık buz kanyonunun sonundaki Ana Üs'e ulaştır.":
      'The bases on the ice planet Kriyo-7 are freezing. You are a fuel courier: deliver your cargo to Main Base at the end of a 100-stage ice canyon.',
    'Geminin kendi yakıtı yolda azalır. Eski ısı istasyonlarının üstünden yavaş geçerek depoyu doldur; fenerler kayıt noktasıdır. Her 10 etapta bir bekçi yolu keser.':
      "Your ship's own fuel drains along the way. Pass slowly over the old heat stations to refill the tank; beacons are checkpoints. A guardian blocks the way every 10 stages.",
    'Altınla mağazadan gemi ve pilot alırsın; her geminin kendi motor izi vardır. Her gün yeni görevler, günlük ödül ve günün etabı ve Buz Üssü Savunması, her hafta da yeni bir bekçi meydan okuması seni bekler.':
      'Gold buys ships and pilots in the store; every ship has its own engine trail. New missions, a daily reward, the daily stage and Ice Base Defense await every day, plus a new guardian challenge every week.',
    'Buzul Geçidi oyun alanı': 'Buzul Geçidi game area', 'Nesneler ve puanlar': 'Objects and points', 'NESNELER VE PUANLAR': 'OBJECTS AND POINTS',
    'Yakıt istasyonu': 'Fuel station', 'yavaş geçersen daha çok yakıt': 'pass slowly for more fuel',
    'Altın': 'Gold', 'devam etmek için biriktir': 'save it up to continue',
    'Güçlendirme': 'Power-up', 'silahı bir kademe güçlendirir': 'raises your weapon one tier',
    'Kalkan': 'Shield', 'rastgele düşer, bir darbeyi emer': 'drops at random, absorbs one hit',
    'Süzülme motoru': 'Glide engine', '%4 şans, kanyon kenarından bir kez süzülerek geçirir; karada 5 sn kalırsan buza saplanırsın': '4% chance, glides you over the canyon edge once; stay 5 s over land and you get stuck in the ice',
    'Rüzgâr kalkanı': 'Wind shield', '%4 şans, ölene kadar rüzgârdan etkilenmezsin': '4% chance, wind has no effect until you die',
    'Mıknatıs': 'Magnet', '%5 şans, yakındaki altın ve güçlendirmeleri kalıcı çeker': '5% chance, permanently pulls in nearby gold and power-ups',
    'Yardımcı dronlar': 'Wing drones', '%5 şans, güdümlü füze atar, 3 kademe': '5% chance, fire homing missiles, 3 tiers',
    'Buz bariyeri': 'Ice barrier', 'ateşle kır': 'shoot to break',
    'Buz mayını': 'Ice mine', '# puan': '# pts', 'Devriye botu': 'Patrol boat', 'Süzülen dron': 'Gliding drone',
    'Avcı': 'Hunter', 'peşine düşer': 'chases you', 'Gözcü kulesi': 'Watchtower',
    'Buz eşekarısı': 'Ice wasp', '51. etaptan, üçlü yelpaze atar, 140 puan': 'from stage 51, fires a triple fan, 140 pts',
    'Denizaltı': 'Submarine', '54. etaptan, dalarken vurulmaz, çıkınca halka atar, 180 puan': "from stage 54, can't be hit while submerged, fires a ring on surfacing, 180 pts",
    'Kristal çekirdek': 'Crystal core', '61. etaptan, vurulunca 3 parçaya bölünür, 160 puan': 'from stage 61, splits into 3 when hit, 160 pts',
    'Havan botu': 'Mortar boat', '66. etaptan, gideceğin yere mermi yağdırır, 200 puan': "from stage 66, shells where you're heading, 200 pts",
    'Işık çiti': 'Light fence', 'sönünce geç': 'pass when it is off', 'Girdap': 'Whirlpool', 'içine çeker': 'pulls you in',
    'Bekçi': 'Guardian', 'her 10. etapta, 10 farklı bekçi; canı silahının gücüne göre artar, her birinin kendine özgü özel saldırısı var, 2500 puan':
      'every 10th stage, 10 different guardians; HP scales with your weapon power, each has its own special attack, 2500 pts',
    'Mağaza': 'Store', '9 gemi, 9 pilot: her geminin kendi patlaması, her pilotun kendi yeteneği var; uçtukça pilot seviyen artar ve yenileri açılır; her pilot kendisiyle uçtuğun süreyle rütbe alır (20 dk: Rütbe 2, 60 dk: Rütbe 3) ve yeteneği güçlenir':
      '9 ships, 9 pilots: every ship has its own blast, every pilot their own ability; your pilot level rises as you fly and unlocks new ones; each pilot ranks up with the time you fly them (20 min: Rank 2, 60 min: Rank 3) and their ability gets stronger',
    'Haftalık bekçi': 'Weekly guardian', 'her hafta herkese aynı bekçi: silah 10, 1 dron, 3 gemiyle en kısa sürede indir (ana menüde W)':
      'the same guardian for everyone each week: take it down as fast as you can with weapon 10, 1 drone, 3 ships (W on the main menu)',
    'Erişilebilirlik': 'Accessibility', 'ayarlarda renk körü modu (tehlikeler desenli ve turuncu-sarı) ve büyük yazı': 'colorblind mode (hazards patterned and orange-yellow) and large text in settings',
    'Görevler ve madalyalar': 'Missions and medals', 'her gün 3 görev, 39 madalya; ödülleri altın': '3 missions every day, 39 medals; rewards are gold',
    'Etap haritası': 'Stage map', 'yıldızlar (1–3) ve istediğin etaptan başlama': 'stars (1–3) and starting from any stage you like',
    'Ara bekçi': 'Mini guardian', '6., 16., 26… etapların ortasında, 800 puan': 'mid-stage in stages 6, 16, 26…, 800 pts',
    'Etap olayları': 'Stage events', 'meteor yağmuru, aurora (çift altın), kar fırtınası': 'meteor shower, aurora (double gold), snowstorm',
    'Yeni güçlendirmeler': 'New power-ups', 'zaman yavaşlatma, hayalet, çift puan, yakıt dolumu': 'time slow, ghost, double score, refuel',
    'İşaret feneri': 'Beacon', 'kayıt noktası': 'checkpoint',
    'KONTROLLER': 'CONTROLS', 'yön (A / D)': 'steer (A / D)', 'hızlan / yavaşla (W / S)': 'speed up / slow down (W / S)',
    'ateş (fareyle: tık)': 'fire (mouse: click)', 'şarj et, bırakınca patlama (10 sn bekler)': 'charge, release to blast (10 s cooldown)',
    'hareket: yön ve hız': 'move: steer and speed', 'hareket hassasiyeti: fare, klavye ve kol (1 en düşük, 9 en yüksek)': 'move sensitivity: mouse, keyboard and gamepad (1 lowest, 9 highest)',
    'X / SAĞ TIK': 'X / RIGHT CLICK', 'buz fırtınası: ekranı temizler (60 sn bekler)': 'ice storm: clears the screen (60 s cooldown)',
    'ses aç / kapat': 'sound on / off', 'OYUN KOLU': 'GAMEPAD',
    'çubuk: yön ve hız · A: ateş · X: buz fırtınası · Y: devam · Start: duraklat': 'stick: steer and speed · A: fire · X: ice storm · Y: continue · Start: pause'
  });

  // ------------------------------------------------------------------ kurallar (içinde ad geçen dinamik metinler)
  // ⚠ <olay> YAKLAŞIYOR
  I.rule(/^⚠ (.+) YAKLAŞIYOR$/, function (m, t) { return '⚠ ' + t(m[1]) + ' INCOMING'; });
  // <pilot> RÜTBE 3!
  I.rule(/^([^·:]+) RÜTBE (\d+)!$/, function (m, t) { return t(m[1]) + ' RANK ' + m[2] + '!'; });
  // <gemi> gemisiyle 3 etap geç   (günlük görev)
  I.rule(/^([^·:]+) gemisiyle (\d+) etap geç$/, function (m, t) { return 'Clear ' + m[2] + ' stage' + (m[2] === '1' ? '' : 's') + ' with the ' + t(m[1]); });
  // <gemi> GEMİSİ   (günlük görev başlığı)
  I.rule(/^([^·:]+) GEMİSİ$/, function (m, t) { return 'THE ' + t(m[1]); });

  if (I.applyDom) I.applyDom();
})();
