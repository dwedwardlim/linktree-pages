export function normalizeWord(entry) {
  if (typeof entry?.word !== 'string' || typeof entry?.language !== 'string') {
    throw new Error('단어와 언어 코드가 필요합니다.');
  }
  const word = entry.word.trim().normalize('NFC');
  const tag = entry.language.trim();
  // Keep spelling and case. A region or script qualifier does not change the language.
  const language = new Intl.Locale(tag).language;
  if (!word || word.length > 120 || !/\p{L}/u.test(word) ||
      /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]/u.test(word) ||
      !language || ['und', 'mul', 'zxx', 'mis'].includes(language)) {
    throw new Error('유효한 단어와 개별 언어 코드가 필요합니다.');
  }
  const meaningKo = typeof entry.meaningKo === 'string' ? entry.meaningKo.trim().normalize('NFC') : '';
  if (language !== 'ko' && meaningKo.length <= 100 && /\p{Script=Hangul}/u.test(meaningKo) &&
      !/[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]/u.test(meaningKo)) {
    return { word, language, meaningKo };
  }
  return { word, language };
}

export function isMatch(left, right) {
  const a = normalizeWord(left);
  const b = normalizeWord(right);
  return a.language === b.language && a.word === b.word;
}

const terms = [
  ['달', 'moon', 'luna', '月', 'قمر', 'lune', 'Mond', 'luna', 'lua', 'луна', '月亮', 'चाँद', 'trăng', 'ay', 'bulan', 'space night sky'],
  ['별', 'star', 'estrella', '星', 'نجمة', 'étoile', 'Stern', 'stella', 'estrela', 'звезда', '星星', 'तारा', 'sao', 'yıldız', 'bintang', 'space night sky light'],
  ['밤', 'night', 'noche', '夜', 'ليل', 'nuit', 'Nacht', 'notte', 'noite', 'ночь', '夜晚', 'रात', 'đêm', 'gece', 'malam', 'night sky time dark'],
  ['은하', 'galaxy', 'galaxia', '銀河', 'مجرة', 'galaxie', 'Galaxie', 'galassia', 'galáxia', 'галактика', '星系', 'आकाशगंगा', 'thiên hà', 'galaksi', 'galaksi', 'space night star'],
  ['태양', 'sun', 'sol', '太陽', 'شمس', 'soleil', 'Sonne', 'sole', 'sol', 'солнце', '太阳', 'सूरज', 'mặt trời', 'güneş', 'matahari', 'space sky light heat'],
  ['우주', 'universe', 'universo', '宇宙', 'كون', 'univers', 'Universum', 'universo', 'universo', 'вселенная', '宇宙', 'ब्रह्मांड', 'vũ trụ', 'evren', 'semesta', 'space sky star'],
  ['구름', 'cloud', 'nube', '雲', 'سحابة', 'nuage', 'Wolke', 'nuvola', 'nuvem', 'облако', '云', 'बादल', 'mây', 'bulut', 'awan', 'sky weather water'],
  ['비', 'rain', 'lluvia', '雨', 'مطر', 'pluie', 'Regen', 'pioggia', 'chuva', 'дождь', '雨', 'बारिश', 'mưa', 'yağmur', 'hujan', 'sky weather water'],
  ['눈', 'snow', 'nieve', '雪', 'ثلج', 'neige', 'Schnee', 'neve', 'neve', 'снег', '雪', 'बर्फ़', 'tuyết', 'kar', 'salju', 'sky weather cold water'],
  ['바람', 'wind', 'viento', '風', 'ريح', 'vent', 'Wind', 'vento', 'vento', 'ветер', '风', 'हवा', 'gió', 'rüzgâr', 'angin', 'sky weather movement'],
  ['폭풍', 'storm', 'tormenta', '嵐', 'عاصفة', 'tempête', 'Sturm', 'tempesta', 'tempestade', 'буря', '风暴', 'तूफ़ान', 'bão', 'fırtına', 'badai', 'sky weather water sea movement'],
  ['바다', 'ocean', 'océano', '海', 'محيط', 'océan', 'Ozean', 'oceano', 'oceano', 'океан', '海洋', 'महासागर', 'đại dương', 'okyanus', 'samudra', 'water sea blue tide'],
  ['파도', 'wave', 'ola', '波', 'موجة', 'vague', 'Welle', 'onda', 'onda', 'волна', '海浪', 'लहर', 'sóng', 'dalga', 'ombak', 'water sea movement tide'],
  ['밀물', 'floodtide', 'marea creciente', '上げ潮', 'مدّ', 'marée montante', 'Flut', 'marea montante', 'maré enchente', 'прилив', '涨潮', 'चढ़ता ज्वार', 'triều lên', 'yükselen gelgit', 'pasang naik', 'space moon sea tide water movement'],
  ['조수', 'tide', 'marea', '潮汐', 'مدّ وجزر', 'marée', 'Gezeiten', 'marea', 'maré', 'приливы и отливы', '潮汐', 'ज्वार-भाटा', 'thủy triều', 'gelgit', 'pasang surut', 'space moon water sea movement tide'],
  ['해변', 'beach', 'playa', '浜辺', 'شاطئ', 'plage', 'Strand', 'spiaggia', 'praia', 'пляж', '海滩', 'समुद्रतट', 'bãi biển', 'plaj', 'pantai', 'water sea ground sand tide'],
  ['섬', 'island', 'isla', '島', 'جزيرة', 'île', 'Insel', 'isola', 'ilha', 'остров', '岛', 'द्वीप', 'đảo', 'ada', 'pulau', 'water sea ground travel'],
  ['배', 'boat', 'barco', '船', 'قارب', 'bateau', 'Boot', 'barca', 'barco', 'лодка', '船', 'नाव', 'thuyền', 'tekne', 'perahu', 'water sea travel movement machine'],
  ['등대', 'lighthouse', 'faro', '灯台', 'منارة', 'phare', 'Leuchtturm', 'faro', 'farol', 'маяк', '灯塔', 'प्रकाशस्तंभ', 'hải đăng', 'deniz feneri', 'mercusuar', 'light sea night travel tide'],
  ['항구', 'harbor', 'puerto', '港', 'ميناء', 'port', 'Hafen', 'porto', 'porto', 'порт', '港口', 'बंदरगाह', 'cảng', 'liman', 'pelabuhan', 'water sea travel city'],
  ['물고기', 'fish', 'pez', '魚', 'سمكة', 'poisson', 'Fisch', 'pesce', 'peixe', 'рыба', '鱼', 'मछली', 'cá', 'balık', 'ikan', 'water sea animal food'],
  ['강', 'river', 'río', '川', 'نهر', 'rivière', 'Fluss', 'fiume', 'rio', 'река', '河流', 'नदी', 'sông', 'nehir', 'sungai', 'water ground movement'],
  ['물', 'water', 'agua', '水', 'ماء', 'eau', 'Wasser', 'acqua', 'água', 'вода', '水', 'पानी', 'nước', 'su', 'air', 'water weather sea drink'],
  ['거울', 'mirror', 'espejo', '鏡', 'مرآة', 'miroir', 'Spiegel', 'specchio', 'espelho', 'зеркало', '镜子', 'आईना', 'gương', 'ayna', 'cermin', 'reflection glass light'],
  ['반사', 'reflection', 'reflejo', '反射', 'انعكاس', 'reflet', 'Spiegelung', 'riflesso', 'reflexo', 'отражение', '反射', 'परावर्तन', 'phản xạ', 'yansıma', 'pantulan', 'reflection light sky water night'],
  ['유리', 'glass', 'vidrio', 'ガラス', 'زجاج', 'verre', 'Glas', 'vetro', 'vidro', 'стекло', '玻璃', 'काँच', 'kính', 'cam', 'kaca', 'reflection glass light material'],
  ['빛', 'light', 'luz', '光', 'ضوء', 'lumière', 'Licht', 'luce', 'luz', 'свет', '光', 'प्रकाश', 'ánh sáng', 'ışık', 'cahaya', 'reflection light sky night color'],
  ['그림자', 'shadow', 'sombra', '影', 'ظل', 'ombre', 'Schatten', 'ombra', 'sombra', 'тень', '影子', 'परछाईं', 'bóng', 'gölge', 'bayangan', 'light dark night'],
  ['불', 'fire', 'fuego', '火', 'نار', 'feu', 'Feuer', 'fuoco', 'fogo', 'огонь', '火', 'आग', 'lửa', 'ateş', 'api', 'light heat wood'],
  ['촛불', 'candlelight', 'candela', '灯火', 'شمعة', 'lueur de bougie', 'Kerzenlicht', 'lume di candela', 'luz de vela', 'свет свечи', '烛光', 'मोमबत्ती की रोशनी', 'ánh nến', 'mum ışığı', 'cahaya lilin', 'light night heat home'],
  ['색', 'color', 'color', '色', 'لون', 'couleur', 'Farbe', 'colore', 'cor', 'цвет', '颜色', 'रंग', 'màu', 'renk', 'warna', 'light color art'],
  ['무지개', 'rainbow', 'arcoíris', '虹', 'قوس قزح', 'arc-en-ciel', 'Regenbogen', 'arcobaleno', 'arco-íris', 'радуга', '彩虹', 'इंद्रधनुष', 'cầu vồng', 'gökkuşağı', 'pelangi', 'light color sky weather water'],
  ['숲', 'forest', 'bosque', '森', 'غابة', 'forêt', 'Wald', 'foresta', 'floresta', 'лес', '森林', 'जंगल', 'rừng', 'orman', 'hutan', 'plant wood animal ground travel'],
  ['나무', 'tree', 'árbol', '木', 'شجرة', 'arbre', 'Baum', 'albero', 'árvore', 'дерево', '树', 'पेड़', 'cây', 'ağaç', 'pohon', 'plant wood ground'],
  ['잎', 'leaf', 'hoja', '葉', 'ورقة', 'feuille', 'Blatt', 'foglia', 'folha', 'лист', '叶子', 'पत्ता', 'lá', 'yaprak', 'daun', 'plant wood paper color'],
  ['꽃', 'flower', 'flor', '花', 'زهرة', 'fleur', 'Blume', 'fiore', 'flor', 'цветок', '花', 'फूल', 'hoa', 'çiçek', 'bunga', 'plant ground color garden'],
  ['정원', 'garden', 'jardín', '庭', 'حديقة', 'jardin', 'Garten', 'giardino', 'jardim', 'сад', '花园', 'बगीचा', 'vườn', 'bahçe', 'taman', 'plant ground home garden'],
  ['씨앗', 'seed', 'semilla', '種', 'بذرة', 'graine', 'Samen', 'seme', 'semente', 'семя', '种子', 'बीज', 'hạt giống', 'tohum', 'benih', 'plant ground food garden'],
  ['산', 'mountain', 'montaña', '山', 'جبل', 'montagne', 'Berg', 'montagna', 'montanha', 'гора', '山', 'पहाड़', 'núi', 'dağ', 'gunung', 'ground travel sky cold'],
  ['길', 'road', 'camino', '道', 'طريق', 'chemin', 'Weg', 'strada', 'estrada', 'дорога', '道路', 'रास्ता', 'đường', 'yol', 'jalan', 'ground travel movement city'],
  ['다리', 'bridge', 'puente', '橋', 'جسر', 'pont', 'Brücke', 'ponte', 'ponte', 'мост', '桥', 'पुल', 'cầu', 'köprü', 'jembatan', 'ground travel water city'],
  ['기차', 'train', 'tren', '電車', 'قطار', 'train', 'Zug', 'treno', 'trem', 'поезд', '火车', 'रेलगाड़ी', 'tàu hỏa', 'tren', 'kereta api', 'ground travel machine movement city'],
  ['지도', 'map', 'mapa', '地図', 'خريطة', 'carte', 'Landkarte', 'mappa', 'mapa', 'карта', '地图', 'नक्शा', 'bản đồ', 'harita', 'peta', 'ground travel city paper'],
  ['도시', 'city', 'ciudad', '都市', 'مدينة', 'ville', 'Stadt', 'città', 'cidade', 'город', '城市', 'शहर', 'thành phố', 'şehir', 'kota', 'ground travel city home'],
  ['집', 'house', 'casa', '家', 'بيت', 'maison', 'Haus', 'casa', 'casa', 'дом', '房子', 'घर', 'nhà', 'ev', 'rumah', 'wood city home'],
  ['창문', 'window', 'ventana', '窓', 'نافذة', 'fenêtre', 'Fenster', 'finestra', 'janela', 'окно', '窗户', 'खिड़की', 'cửa sổ', 'pencere', 'jendela', 'glass home light reflection'],
  ['책', 'book', 'libro', '本', 'كتاب', 'livre', 'Buch', 'libro', 'livro', 'книга', '书', 'किताब', 'sách', 'kitap', 'buku', 'paper language art home'],
  ['종이', 'paper', 'papel', '紙', 'ورق', 'papier', 'Papier', 'carta', 'papel', 'бумага', '纸', 'काग़ज़', 'giấy', 'kâğıt', 'kertas', 'paper wood language art'],
  ['편지', 'letter', 'carta', '手紙', 'رسالة', 'lettre', 'Brief', 'lettera', 'carta', 'письмо', '信', 'चिट्ठी', 'thư', 'mektup', 'surat', 'language paper travel'],
  ['시', 'poem', 'poema', '詩', 'قصيدة', 'poème', 'Gedicht', 'poesia', 'poema', 'стихотворение', '诗', 'कविता', 'thơ', 'şiir', 'puisi', 'language paper sound art'],
  ['이야기', 'story', 'cuento', '物語', 'قصة', 'histoire', 'Geschichte', 'racconto', 'história', 'рассказ', '故事', 'कहानी', 'câu chuyện', 'hikâye', 'cerita', 'paper language sound art time'],
  ['말', 'speech', 'habla', '言葉', 'كلام', 'parole', 'Sprache', 'parlato', 'fala', 'речь', '话语', 'वाणी', 'lời nói', 'konuşma', 'tuturan', 'language sound'],
  ['소리', 'sound', 'sonido', '音', 'صوت', 'son', 'Klang', 'suono', 'som', 'звук', '声音', 'आवाज़', 'âm thanh', 'ses', 'bunyi', 'sound music movement'],
  ['노래', 'song', 'canción', '歌', 'أغنية', 'chanson', 'Lied', 'canzone', 'canção', 'песня', '歌曲', 'गीत', 'bài hát', 'şarkı', 'lagu', 'sound language art music'],
  ['음악', 'music', 'música', '音楽', 'موسيقى', 'musique', 'Musik', 'musica', 'música', 'музыка', '音乐', 'संगीत', 'âm nhạc', 'müzik', 'musik', 'sound art music time'],
  ['기타', 'guitar', 'guitarra', 'ギター', 'غيتار', 'guitare', 'Gitarre', 'chitarra', 'guitarra', 'гитара', '吉他', 'गिटार', 'đàn ghi-ta', 'gitar', 'gitar', 'sound art music wood'],
  ['새', 'bird', 'pájaro', '鳥', 'طائر', 'oiseau', 'Vogel', 'uccello', 'pássaro', 'птица', '鸟', 'पक्षी', 'chim', 'kuş', 'burung', 'animal sound sky movement'],
  ['고양이', 'cat', 'gato', '猫', 'قط', 'chat', 'Katze', 'gatto', 'gato', 'кошка', '猫', 'बिल्ली', 'mèo', 'kedi', 'kucing', 'animal home sound'],
  ['빵', 'bread', 'pan', 'パン', 'خبز', 'pain', 'Brot', 'pane', 'pão', 'хлеб', '面包', 'डबलरोटी', 'bánh mì', 'ekmek', 'roti', 'food heat home'],
  ['사과', 'apple', 'manzana', 'りんご', 'تفاحة', 'pomme', 'Apfel', 'mela', 'maçã', 'яблоко', '苹果', 'सेब', 'táo', 'elma', 'apel', 'food plant color garden'],
  ['차', 'tea', 'té', 'お茶', 'شاي', 'thé', 'Tee', 'tè', 'chá', 'чай', '茶', 'चाय', 'trà', 'çay', 'teh', 'drink water heat plant home'],
  ['시계', 'clock', 'reloj', '時計', 'ساعة', 'horloge', 'Uhr', 'orologio', 'relógio', 'часы', '时钟', 'घड़ी', 'đồng hồ', 'saat', 'jam', 'time home machine sound'],
  ['꿈', 'dream', 'sueño', '夢', 'حلم', 'rêve', 'Traum', 'sogno', 'sonho', 'сон', '梦', 'सपना', 'giấc mơ', 'rüya', 'mimpi', 'night time art'],
  ['기억', 'memory', 'memoria', '記憶', 'ذاكرة', 'mémoire', 'Erinnerung', 'ricordo', 'memória', 'память', '记忆', 'याद', 'ký ức', 'anı', 'ingatan', 'time art language'],
  ['사진', 'photo', 'foto', '写真', 'صورة', 'photo', 'Foto', 'foto', 'foto', 'фото', '照片', 'तस्वीर', 'ảnh', 'fotoğraf', 'foto', 'time light color art reflection'],
];

const technicalTerms = [
  ['시차', 'parallax', 'paralaje', '視差', 'اختلاف المنظر', 'parallaxe', 'Parallaxe', 'parallasse', 'paralaxe', 'параллакс', '视差', 'लंबन', 'thị sai', 'paralaks', 'paralaks', 'space light distance measurement geometry', '관측 위치가 달라져 물체가 옮겨 보이는 현상'],
  ['적색편이', 'redshift', 'corrimiento al rojo', '赤方偏移', 'انزياح أحمر', 'décalage vers le rouge', 'Rotverschiebung', 'spostamento verso il rosso', 'desvio para o vermelho', 'красное смещение', '红移', 'लाल विस्थापन', 'dịch chuyển đỏ', 'kırmızıya kayma', 'pergeseran merah', 'space light color wave movement', '빛의 파장이 긴 쪽으로 이동하는 현상'],
  ['분광학', 'spectroscopy', 'espectroscopia', '分光学', 'مطيافية', 'spectroscopie', 'Spektroskopie', 'spettroscopia', 'espectroscopia', 'спектроскопия', '光谱学', 'वर्णक्रमिकी', 'quang phổ học', 'spektroskopi', 'spektroskopi', 'space light color wave measurement material', '빛의 스펙트럼으로 물질을 연구하는 학문'],
  ['궤도 공명', 'orbital resonance', 'resonancia orbital', '軌道共鳴', 'رنين مداري', 'résonance orbitale', 'Bahnresonanz', 'risonanza orbitale', 'ressonância orbital', 'орбитальный резонанс', '轨道共振', 'कक्षीय अनुनाद', 'cộng hưởng quỹ đạo', 'yörünge rezonansı', 'resonansi orbit', 'space moon tide movement rhythm wave', '공전 주기가 정수비를 이뤄 중력 효과가 주기적으로 반복되는 현상'],
  ['중력렌즈', 'gravitational lensing', 'efecto de lente gravitacional', '重力レンズ効果', 'تعديس جاذبي', 'effet de lentille gravitationnelle', 'Gravitationslinseneffekt', 'effetto di lente gravitazionale', 'efeito de lente gravitacional', 'гравитационное линзирование', '引力透镜效应', 'गुरुत्वीय लेंसिंग', 'hiệu ứng thấu kính hấp dẫn', 'kütleçekimsel merceklenme', 'pelensaan gravitasi', 'space light geometry image distance measurement', '질량이 시공간을 휘게 해 빛의 경로가 굽는 현상'],
  ['자기권', 'magnetosphere', 'magnetosfera', '磁気圏', 'غلاف مغناطيسي', 'magnétosphère', 'Magnetosphäre', 'magnetosfera', 'magnetosfera', 'магнитосфера', '磁层', 'चुंबकमंडल', 'từ quyển', 'manyetosfer', 'magnetosfer', 'space atmosphere field particle structure', '천체의 자기장이 하전 입자에 영향을 주는 영역'],
  ['섭입', 'subduction', 'subducción', '沈み込み', 'اندساس', 'subduction', 'Subduktion', 'subduzione', 'subducção', 'субдукция', '俯冲', 'प्रविष्टन', 'hút chìm', 'dalma-batma', 'subduksi', 'ground sea material movement layer', '판 하나가 다른 판 아래로 내려가는 과정'],
  ['층서학', 'stratigraphy', 'estratigrafía', '層序学', 'علم الطبقات', 'stratigraphie', 'Stratigraphie', 'stratigrafia', 'estratigrafia', 'стратиграфия', '地层学', 'स्तरक्रमविज्ञान', 'địa tầng học', 'stratigrafi', 'stratigrafi', 'ground layer time material measurement', '지층의 배열과 형성 순서를 연구하는 학문'],
  ['수심 측량', 'bathymetry', 'batimetría', '水深測量', 'قياس الأعماق', 'bathymétrie', 'Bathymetrie', 'batimetria', 'batimetria', 'батиметрия', '水深测量', 'गहराई मापन', 'đo sâu', 'batimetrik ölçüm', 'batimetri', 'water sea ground measurement distance map', '물의 깊이를 재어 수중 지형을 파악하는 일'],
  ['용승', 'upwelling', 'afloramiento', '湧昇', 'صعود مياه الأعماق', 'remontée d’eau profonde', 'Auftrieb von Tiefenwasser', 'risalita delle acque profonde', 'ressurgência', 'апвеллинг', '上升流', 'उत्प्रवाह', 'nước trồi', 'yükselim', 'upwelling', 'water sea movement cold wind layer', '깊은 바닷물이 표층으로 올라오는 현상'],
  ['알베도', 'albedo', 'albedo', 'アルベド', 'بياض', 'albédo', 'Albedo', 'albedo', 'albedo', 'альбедо', '反照率', 'एल्बीडो', 'suất phản chiếu', 'albedo', 'albedo', 'light reflection color ground sky measurement', '표면이 들어온 빛을 반사하는 비율'],
  ['퇴적', 'sedimentation', 'sedimentación', '堆積', 'ترسّب', 'sédimentation', 'Sedimentation', 'sedimentazione', 'sedimentação', 'седиментация', '沉积', 'अवसादन', 'lắng đọng', 'sedimantasyon', 'sedimentasi', 'water ground material particle layer time', '운반된 입자나 물질이 바닥에 쌓이는 현상'],
  ['회절', 'diffraction', 'difracción', '回折', 'حيود', 'diffraction', 'Beugung', 'diffrazione', 'difração', 'дифракция', '衍射', 'विवर्तन', 'nhiễu xạ', 'kırınım', 'difraksi', 'light sound wave geometry movement', '파동이 장애물 가장자리를 돌아 퍼지는 현상'],
  ['복굴절', 'birefringence', 'birrefringencia', '複屈折', 'انكسار مزدوج', 'biréfringence', 'Doppelbrechung', 'birifrangenza', 'birrefringência', 'двойное лучепреломление', '双折射', 'द्विअपवर्तन', 'lưỡng chiết', 'çift kırılma', 'pembiasan ganda', 'light glass wave material geometry', '빛이 한 물질에서 두 갈래로 굴절하는 현상'],
  ['간섭계', 'interferometer', 'interferómetro', '干渉計', 'مقياس التداخل', 'interféromètre', 'Interferometer', 'interferometro', 'interferômetro', 'интерферометр', '干涉仪', 'व्यतिकरणमापी', 'giao thoa kế', 'girişimölçer', 'interferometer', 'light wave measurement machine distance', '파동의 간섭을 이용해 미세한 차이를 재는 장치'],
  ['편광', 'polarization', 'polarización', '偏光', 'استقطاب', 'polarisation', 'Polarisation', 'polarizzazione', 'polarização', 'поляризация', '偏振', 'ध्रुवण', 'sự phân cực', 'polarizasyon', 'polarisasi', 'light wave geometry field reflection', '빛의 전기장이 어느 방향으로 진동하는지 나타내는 성질'],
  ['엔트로피', 'entropy', 'entropía', 'エントロピー', 'إنتروبيا', 'entropie', 'Entropie', 'entropia', 'entropia', 'энтропия', '熵', 'एंट्रॉपी', 'entropy', 'entropi', 'entropi', 'heat probability measurement information system', '계의 미시적 상태가 얼마나 다양할 수 있는지 나타내는 양'],
  ['열역학', 'thermodynamics', 'termodinámica', '熱力学', 'ديناميكا حرارية', 'thermodynamique', 'Thermodynamik', 'termodinamica', 'termodinâmica', 'термодинамика', '热力学', 'ऊष्मागतिकी', 'nhiệt động lực học', 'termodinamik', 'termodinamika', 'heat material system energy measurement', '열과 일과 에너지의 관계를 연구하는 학문'],
  ['상전이', 'phase transition', 'transición de fase', '相転移', 'انتقال طوري', 'transition de phase', 'Phasenübergang', 'transizione di fase', 'transição de fase', 'фазовый переход', '相变', 'प्रावस्था संक्रमण', 'chuyển pha', 'faz geçişi', 'transisi fase', 'heat cold material water energy system', '물질이 한 상에서 다른 상으로 바뀌는 현상'],
  ['모세관 현상', 'capillary action', 'capilaridad', '毛細管現象', 'خاصية شعرية', 'capillarité', 'Kapillarität', 'capillarità', 'capilaridade', 'капиллярность', '毛细现象', 'केशिकत्व', 'mao dẫn', 'kılcallık', 'kapilaritas', 'water plant material force movement', '좁은 틈이나 관을 따라 액체가 오르거나 내려가는 현상'],
  ['재귀', 'recursion', 'recursión', '再帰', 'استدعاء ذاتي', 'récursivité', 'Rekursion', 'ricorsione', 'recursão', 'рекурсия', '递归', 'पुनरावर्तन', 'đệ quy', 'özyineleme', 'rekursi', 'computation structure pattern language time', '함수나 정의가 자기 자신을 다시 참조하는 구조'],
  ['동형사상', 'isomorphism', 'isomorfismo', '同型写像', 'تماثل بنيوي', 'isomorphisme', 'Isomorphismus', 'isomorfismo', 'isomorfismo', 'изоморфизм', '同构', 'समाकृतिकता', 'đẳng cấu', 'izomorfizm', 'isomorfisme', 'math structure geometry map computation', '구조를 보존하면서 서로 되돌릴 수 있는 대응'],
  ['위상수학', 'topology', 'topología', '位相幾何学', 'طوبولوجيا', 'topologie', 'Topologie', 'topologia', 'topologia', 'топология', '拓扑学', 'संस्थितिविज्ञान', 'tô pô học', 'topoloji', 'topologi', 'geometry math structure map space', '연속적으로 변형해도 유지되는 공간의 성질을 연구하는 학문'],
  ['고유값', 'eigenvalue', 'valor propio', '固有値', 'قيمة ذاتية', 'valeur propre', 'Eigenwert', 'autovalore', 'autovalor', 'собственное значение', '特征值', 'अभिलाक्षणिक मान', 'giá trị riêng', 'özdeğer', 'nilai eigen', 'math geometry measurement system computation', '고유벡터에 선형 변환을 적용했을 때 곱해지는 값'],
  ['확률 과정', 'stochastic process', 'proceso estocástico', '確率過程', 'عملية عشوائية', 'processus stochastique', 'stochastischer Prozess', 'processo stocastico', 'processo estocástico', 'случайный процесс', '随机过程', 'प्रसंभाव्य प्रक्रम', 'quá trình ngẫu nhiên', 'stokastik süreç', 'proses stokastik', 'math probability time measurement system', '시간이나 위치에 따라 변하는 확률변수들의 모음'],
  ['점근선', 'asymptote', 'asíntota', '漸近線', 'خط مقارب', 'asymptote', 'Asymptote', 'asintoto', 'assíntota', 'асимптота', '渐近线', 'अनन्तस्पर्शी', 'tiệm cận', 'asimptot', 'asimtot', 'math geometry distance line movement', '곡선이 멀어질수록 가까워지는 직선'],
  ['테셀레이션', 'tessellation', 'teselación', '平面充填', 'تبليط', 'pavage', 'Parkettierung', 'tassellazione', 'ladrilhamento', 'замощение', '镶嵌', 'समतल टाइलन', 'lát mặt phẳng', 'döşeme', 'teselasi', 'geometry math pattern art structure', '도형으로 평면을 빈틈이나 겹침 없이 채우는 배열'],
  ['당김음', 'syncopation', 'síncopa', 'シンコペーション', 'إزاحة النبر الإيقاعي', 'syncope', 'Synkope', 'sincope', 'síncope', 'синкопа', '切分音', 'सिंकोपेशन', 'đảo phách', 'senkop', 'sinkopasi', 'sound music rhythm time movement', '박자에서 약한 자리를 강조해 강세를 옮기는 리듬'],
  ['다성음악', 'polyphony', 'polifonía', 'ポリフォニー', 'تعدد الأصوات', 'polyphonie', 'Polyphonie', 'polifonia', 'polifonia', 'полифония', '复调', 'बहुस्वरता', 'đa âm', 'polifoni', 'polifoni', 'sound music rhythm layer structure art', '독립적인 선율을 여럿 겹쳐 연주하는 음악'],
  ['대위법', 'counterpoint', 'contrapunto', '対位法', 'طباق موسيقي', 'contrepoint', 'Kontrapunkt', 'contrappunto', 'contraponto', 'контрапункт', '对位法', 'काउंटरपॉइंट', 'đối âm', 'kontrpuan', 'kontrapung', 'music sound structure pattern layer art', '서로 독립적인 선율을 조화롭게 결합하는 작곡 기법'],
  ['음색', 'timbre', 'timbre', '音色', 'جرس صوتي', 'timbre', 'Klangfarbe', 'timbro', 'timbre', 'тембр', '音色', 'स्वरगुण', 'âm sắc', 'tını', 'warna bunyi', 'music sound wave color measurement', '높이와 크기가 같아도 소리를 구별하게 하는 성질'],
  ['음소', 'phoneme', 'fonema', '音素', 'فونيم', 'phonème', 'Phonem', 'fonema', 'fonema', 'фонема', '音位', 'स्वनिम', 'âm vị', 'sesbirim', 'fonem', 'language sound speech pattern structure', '언어에서 단어의 뜻을 구별하는 가장 작은 소리 단위'],
  ['이음', 'allophone', 'alófono', '異音', 'ألوفون', 'allophone', 'Allophon', 'allofono', 'alofone', 'аллофон', '音位变体', 'उपस्वन', 'biến thể âm vị', 'alofon', 'alofon', 'language sound speech pattern structure', '한 음소가 환경에 따라 달리 실현되는 발음'],
  ['형태소', 'morpheme', 'morfema', '形態素', 'مورفيم', 'morphème', 'Morphem', 'morfema', 'morfema', 'морфема', '语素', 'रूपिम', 'hình vị', 'biçimbirim', 'morfem', 'language speech structure pattern paper', '뜻이나 문법 기능을 가진 가장 작은 언어 단위'],
  ['운율', 'prosody', 'prosodia', '韻律', 'تنغيم الكلام', 'prosodie', 'Prosodie', 'prosodia', 'prosódia', 'просодия', '韵律', 'छंदविज्ञान', 'ngữ điệu', 'prozodi', 'prosodi', 'language sound speech rhythm time', '말의 강세와 억양과 리듬을 이루는 성질'],
  ['명암법', 'chiaroscuro', 'claroscuro', '明暗法', 'جلاء وقتام', 'clair-obscur', 'Helldunkelmalerei', 'chiaroscuro', 'claro-escuro', 'светотень', '明暗对照法', 'प्रकाश-छाया', 'thủ pháp sáng tối', 'ışık-gölge', 'gelap terang', 'art light dark color image', '빛과 어둠의 대비로 대상의 입체감을 드러내는 기법'],
  ['왜상', 'anamorphosis', 'anamorfosis', 'アナモルフォーシス', 'تشويه منظوري', 'anamorphose', 'Anamorphose', 'anamorfosi', 'anamorfose', 'анаморфоза', '变形透视', 'ऐनामॉर्फोसिस', 'phối cảnh biến dạng', 'anamorfik perspektif', 'anamorfosis', 'art geometry image reflection distance', '정해진 각도나 거울에서만 제대로 보이는 왜곡된 이미지'],
  ['캔틸레버', 'cantilever', 'voladizo', '片持ち梁', 'كابول', 'porte-à-faux', 'Kragträger', 'trave a sbalzo', 'viga em balanço', 'консольная балка', '悬臂梁', 'कैंटिलीवर', 'dầm công xôn', 'konsol kiriş', 'kantilever', 'structure force geometry material bridge', '한쪽 끝만 고정되어 돌출된 구조 부재'],
  ['현수선', 'catenary', 'catenaria', '懸垂線', 'منحنى سلسلي', 'chaînette', 'Kettenlinie', 'catenaria', 'catenária', 'цепная линия', '悬链线', 'शृंखला वक्र', 'đường dây xích', 'zincir eğrisi', 'katenaria', 'math geometry structure force line bridge', '양 끝에서 매단 균일한 줄이 중력에 의해 만드는 곡선'],
  ['지도 투영', 'map projection', 'proyección cartográfica', '地図投影法', 'إسقاط خرائطي', 'projection cartographique', 'Kartenprojektion', 'proiezione cartografica', 'projeção cartográfica', 'картографическая проекция', '地图投影', 'मानचित्र प्रक्षेपण', 'phép chiếu bản đồ', 'harita projeksiyonu', 'proyeksi peta', 'math geometry map ground measurement distance', '곡면인 지구의 위치를 평면 지도 위에 옮기는 방법'],
  ['원근법', 'perspective', 'perspectiva', '遠近法', 'منظور', 'perspective', 'Perspektive', 'prospettiva', 'perspectiva', 'перспектива', '透视法', 'परिप्रेक्ष्य', 'luật phối cảnh', 'perspektif', 'perspektif', 'geometry distance art image line', '거리와 깊이를 평면에 표현하는 방법'],
  ['나이테 연대학', 'dendrochronology', 'dendrocronología', '年輪年代学', 'تأريخ حلقات الأشجار', 'dendrochronologie', 'Dendrochronologie', 'dendrocronologia', 'dendrocronologia', 'дендрохронология', '树轮年代学', 'वृक्षवलय कालक्रम', 'niên đại học vòng cây', 'dendrokronoloji', 'dendrokronologi', 'plant wood time measurement pattern layer', '나이테 무늬를 비교해 시기와 연도를 알아내는 학문'],
  ['공명', 'resonance', 'resonancia', '共鳴', 'رنين', 'résonance', 'Resonanz', 'risonanza', 'ressonância', 'резонанс', '共振', 'अनुनाद', 'cộng hưởng', 'rezonans', 'resonansi', 'wave sound music energy movement rhythm', '외부 진동이 고유 진동수에 가까울 때 진폭이 커지는 현상'],
  ['굴절', 'refraction', 'refracción', '屈折', 'انكسار', 'réfraction', 'Brechung', 'rifrazione', 'refração', 'преломление', '折射', 'अपवर्तन', 'khúc xạ', 'kırılma', 'pembiasan', 'light wave glass material geometry movement', '파동이 다른 매질로 들어가며 진행 방향이 바뀌는 현상'],
  ['암호학', 'cryptography', 'criptografía', '暗号学', 'علم التعمية', 'cryptographie', 'Kryptografie', 'crittografia', 'criptografia', 'криптография', '密码学', 'कूटलेखन', 'mật mã học', 'kriptografi', 'kriptografi', 'math information computation language structure', '정보를 보호하기 위한 암호와 그 원리를 연구하는 학문'],
  ['식현상', 'eclipse', 'eclipse', '食', 'كسوف', 'éclipse', 'Finsternis', 'eclissi', 'eclipse', 'затмение', '食', 'ग्रहण', 'thiên thực', 'tutulma', 'gerhana', 'space moon sky light dark movement', '한 천체가 다른 천체의 빛을 가리는 현상'],
];

export const demoLanguages = ['ko', 'en', 'es', 'ja', 'ar', 'fr', 'de', 'it', 'pt', 'ru', 'zh', 'hi', 'vi', 'tr', 'id'];
const specificMeanings = {
  눈: '눈 (하늘에서 내리는 얼음 결정)',
  밀물: '밀물 (바닷물이 해안으로 밀려옴)',
  조수: '조수 (바닷물이 주기적으로 높아지고 낮아짐)',
  배: '배 (물 위를 다니는 탈것)',
  강: '강 (큰 물줄기)',
  반사: '반사 (빛이 표면에 부딪혀 되돌아옴)',
  다리: '다리 (양쪽을 잇는 구조물)',
  시: '시 (운율과 이미지로 표현한 문학 작품)',
  말: '말 (입으로 표현하는 언어)',
  기타: '기타 (줄을 튕겨 연주하는 악기)',
  사과: '사과 (과일)',
  차: '차 (마시는 음료)',
};
const conceptRows = [...terms, ...technicalTerms];
const demoWords = conceptRows.map(row => {
  const [korean] = row;
  const meaningKo = row[demoLanguages.length + 1] ?? specificMeanings[korean] ?? korean;
  return demoLanguages.map((language, index) => ({
    word: row[index], language, ...(language === 'ko' ? {} : { meaningKo }),
  }));
});
const features = conceptRows.map(row => new Set(row[demoLanguages.length].split(' ')));
const overlap = (first, second) => [...first].filter(tag => second.has(tag)).length;
const random = length => Math.floor(Math.random() * length);
const key = item => JSON.stringify([item.language, item.word]);
const index = new Map(demoWords.flatMap((entries, concept) => entries.map(entry => [key(entry), concept])));

export function pickDemo(history, side) {
  const last = history.at(-1);
  if (!last) {
    const concept = terms.length + random(technicalTerms.length);
    return demoWords[concept][random(demoLanguages.length)];
  }

  const concepts = last.map(word => index.get(key(word)));
  const [first, second] = concepts.map(concept => features[concept]);
  const recent = new Set(history.slice(-3).flat().map(key));
  const noise = Math.max(.12, 1.7 - (history.length - 1) * .27);
  const ranked = features.map((feature, concept) => {
    const a = overlap(first, feature);
    const b = overlap(second, feature);
    const score = Math.min(a, b) * 1.8 + (a + b) * 0.45;
    const technicalBonus = concept >= terms.length ? .28 : 0;
    return { concept, score: score / Math.sqrt(feature.size) + technicalBonus + Math.random() * noise };
  }).filter(({ concept }) => !concepts.includes(concept))
    .sort((a, b) => b.score - a.score);

  const preferred = last[history.length > 1 ? history.length % 2 : side].language;
  const explore = Math.random() < (history.length <= 2 ? .60 : .12);
  const otherLanguages = demoLanguages.filter(language => !last.some(entry => entry.language === language));
  const chosen = explore ? otherLanguages[random(otherLanguages.length)] : preferred;
  const alternatives = [...new Set([chosen, preferred, ...demoLanguages])];
  for (const { concept } of ranked) {
    for (const language of alternatives) {
      const candidate = demoWords[concept][demoLanguages.indexOf(language)];
      if (!recent.has(key(candidate))) return candidate;
    }
  }
}
