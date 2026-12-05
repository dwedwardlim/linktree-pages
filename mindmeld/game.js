import { additionalTerms } from './vocabulary.js?v=4da984d429';

const blockedCharacters = /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}\u202A-\u202E\u2066-\u2069]/u;

function koreanText(value, maxLength) {
  if (typeof value !== 'string') return '';
  const text = value.trim().normalize('NFC');
  return text.length <= maxLength && /\p{Script=Hangul}/u.test(text) && !blockedCharacters.test(text)
    ? text : '';
}

export function normalizeWord(entry) {
  if (typeof entry?.word !== 'string' || typeof entry?.language !== 'string') {
    throw new Error('단어와 언어 코드가 필요합니다.');
  }
  const word = entry.word.trim().normalize('NFC');
  const tag = entry.language.trim();
  // Keep spelling and case. A region or script qualifier does not change the language.
  const language = new Intl.Locale(tag).language;
  if (!word || word.length > 120 || !/\p{L}/u.test(word) ||
      blockedCharacters.test(word) ||
      !language || ['und', 'mul', 'zxx', 'mis'].includes(language)) {
    throw new Error('유효한 단어와 개별 언어 코드가 필요합니다.');
  }
  if (language !== 'ko') {
    const wordKo = koreanText(entry.wordKo, 60);
    const meaningKo = koreanText(entry.meaningKo, 100);
    if (meaningKo) return { word, language, ...(wordKo ? { wordKo } : {}), meaningKo };
  }
  return { word, language };
}

export function isMatch(left, right) {
  const a = normalizeWord(left);
  const b = normalizeWord(right);
  return a.language === b.language && a.word === b.word;
}

const terms = [
  ['달', 'moon', 'luna', '月', 'قمر', 'lune', 'Mond', 'luna', 'lua', 'луна', '月亮', 'चाँद', 'trăng', 'ay', 'bulan', 'space night sky', '지구 주위를 도는 자연 위성'],
  ['별', 'star', 'estrella', '星', 'نجمة', 'étoile', 'Stern', 'stella', 'estrela', 'звезда', '星星', 'तारा', 'sao', 'yıldız', 'bintang', 'space night sky light', '밤하늘에서 빛나는 천체'],
  ['밤', 'night', 'noche', '夜', 'ليل', 'nuit', 'Nacht', 'notte', 'noite', 'ночь', '夜晚', 'रात', 'đêm', 'gece', 'malam', 'night sky time dark', '해가 진 뒤부터 해가 뜨기 전까지의 시간'],
  ['은하', 'galaxy', 'galaxia', '銀河', 'مجرة', 'galaxie', 'Galaxie', 'galassia', 'galáxia', 'галактика', '星系', 'आकाशगंगा', 'thiên hà', 'galaksi', 'galaksi', 'space night star', '수많은 별과 가스, 먼지가 모인 천체 집단'],
  ['태양', 'sun', 'sol', '太陽', 'شمس', 'soleil', 'Sonne', 'sole', 'sol', 'солнце', '太阳', 'सूरज', 'mặt trời', 'güneş', 'matahari', 'space sky light heat', '지구가 주위를 도는 항성'],
  ['우주', 'universe', 'universo', '宇宙', 'كون', 'univers', 'Universum', 'universo', 'universo', 'вселенная', '宇宙', 'ब्रह्मांड', 'vũ trụ', 'evren', 'semesta', 'space sky star', '모든 천체와 그 사이 공간을 아우르는 세계'],
  ['구름', 'cloud', 'nube', '雲', 'سحابة', 'nuage', 'Wolke', 'nuvola', 'nuvem', 'облако', '云', 'बादल', 'mây', 'bulut', 'awan', 'sky weather water', '대기 중에 작은 물방울이나 얼음 알갱이가 모인 것'],
  ['비', 'rain', 'lluvia', '雨', 'مطر', 'pluie', 'Regen', 'pioggia', 'chuva', 'дождь', '雨', 'बारिश', 'mưa', 'yağmur', 'hujan', 'sky weather water', '구름에서 지표로 떨어지는 물방울'],
  ['눈', 'snow', 'nieve', '雪', 'ثلج', 'neige', 'Schnee', 'neve', 'neve', 'снег', '雪', 'बर्फ़', 'tuyết', 'kar', 'salju', 'sky weather cold water', '대기 중에서 얼음 결정으로 자라 떨어지는 강수'],
  ['바람', 'wind', 'viento', '風', 'ريح', 'vent', 'Wind', 'vento', 'vento', 'ветер', '风', 'हवा', 'gió', 'rüzgâr', 'angin', 'sky weather movement', '장소에 따라 움직이는 공기의 흐름'],
  ['폭풍', 'storm', 'tormenta', '嵐', 'عاصفة', 'tempête', 'Sturm', 'tempesta', 'tempestade', 'буря', '风暴', 'तूफ़ान', 'bão', 'fırtına', 'badai', 'sky weather water sea movement', '매우 강한 바람을 동반하는 기상 현상'],
  ['바다', 'ocean', 'océano', '海', 'محيط', 'océan', 'Ozean', 'oceano', 'oceano', 'океан', '海洋', 'महासागर', 'đại dương', 'okyanus', 'samudra', 'water sea blue tide', '지표의 넓은 부분을 덮고 있는 짠물'],
  ['파도', 'wave', 'ola', '波', 'موجة', 'vague', 'Welle', 'onda', 'onda', 'волна', '海浪', 'लहर', 'sóng', 'dalga', 'ombak', 'water sea movement tide', '수면이 위아래로 움직이며 퍼지는 물결'],
  ['밀물', 'floodtide', 'marea creciente', '上げ潮', 'مدّ', 'marée montante', 'Flut', 'marea montante', 'maré enchente', 'прилив', '涨潮', 'चढ़ता ज्वार', 'triều lên', 'yükselen gelgit', 'pasang naik', 'space moon sea tide water movement', '해수면이 높아지면서 바닷물이 해안 쪽으로 밀려드는 현상'],
  ['조수', 'tide', 'marea', '潮汐', 'مدّ وجزر', 'marée', 'Gezeiten', 'marea', 'maré', 'приливы и отливы', '潮汐', 'ज्वार-भाटा', 'thủy triều', 'gelgit', 'pasang surut', 'space moon water sea movement tide', '달과 태양의 인력 등으로 바닷물 높이가 주기적으로 변하는 현상'],
  ['해변', 'beach', 'playa', '浜辺', 'شاطئ', 'plage', 'Strand', 'spiaggia', 'praia', 'пляж', '海滩', 'समुद्रतट', 'bãi biển', 'plaj', 'pantai', 'water sea ground sand tide', '바다와 육지가 맞닿는 물가'],
  ['섬', 'island', 'isla', '島', 'جزيرة', 'île', 'Insel', 'isola', 'ilha', 'остров', '岛', 'द्वीप', 'đảo', 'ada', 'pulau', 'water sea ground travel', '물로 둘러싸인 육지'],
  ['배', 'boat', 'barco', '船', 'قارب', 'bateau', 'Boot', 'barca', 'barco', 'лодка', '船', 'नाव', 'thuyền', 'tekne', 'perahu', 'water sea travel movement machine', '물 위를 다니는 탈것'],
  ['등대', 'lighthouse', 'faro', '灯台', 'منارة', 'phare', 'Leuchtturm', 'faro', 'farol', 'маяк', '灯塔', 'प्रकाशस्तंभ', 'hải đăng', 'deniz feneri', 'mercusuar', 'light sea night travel tide', '바다에서 배의 항로를 빛으로 안내하는 시설'],
  ['항구', 'harbor', 'puerto', '港', 'ميناء', 'port', 'Hafen', 'porto', 'porto', 'порт', '港口', 'बंदरगाह', 'cảng', 'liman', 'pelabuhan', 'water sea travel city', '배가 드나들고 정박하는 곳'],
  ['물고기', 'fish', 'pez', '魚', 'سمكة', 'poisson', 'Fisch', 'pesce', 'peixe', 'рыба', '鱼', 'मछली', 'cá', 'balık', 'ikan', 'water sea animal food', '물에 살며 보통 아가미로 숨 쉬는 척추동물'],
  ['강', 'river', 'río', '川', 'نهر', 'rivière', 'Fluss', 'fiume', 'rio', 'река', '河流', 'नदी', 'sông', 'nehir', 'sungai', 'water ground movement', '육지 위를 한 방향으로 흐르는 큰 물줄기'],
  ['물', 'water', 'agua', '水', 'ماء', 'eau', 'Wasser', 'acqua', 'água', 'вода', '水', 'पानी', 'nước', 'su', 'air', 'water weather sea drink', '수소와 산소로 이루어진 액체'],
  ['거울', 'mirror', 'espejo', '鏡', 'مرآة', 'miroir', 'Spiegel', 'specchio', 'espelho', 'зеркало', '镜子', 'आईना', 'gương', 'ayna', 'cermin', 'reflection glass light', '빛을 반사해 물체의 모습을 보여주는 물건'],
  ['반사', 'reflection', 'reflejo', '反射', 'انعكاس', 'reflet', 'Spiegelung', 'riflesso', 'reflexo', 'отражение', '反射', 'परावर्तन', 'phản xạ', 'yansıma', 'pantulan', 'reflection light sky water night', '빛이나 파동이 표면에 부딪혀 되돌아오는 현상'],
  ['유리', 'glass', 'vidrio', 'ガラス', 'زجاج', 'verre', 'Glas', 'vetro', 'vidro', 'стекло', '玻璃', 'काँच', 'kính', 'cam', 'kaca', 'reflection glass light material', '창문 등에 쓰이는 단단하고 대개 투명한 재료'],
  ['빛', 'light', 'luz', '光', 'ضوء', 'lumière', 'Licht', 'luce', 'luz', 'свет', '光', 'प्रकाश', 'ánh sáng', 'ışık', 'cahaya', 'reflection light sky night color', '눈으로 볼 수 있는 전자기파'],
  ['그림자', 'shadow', 'sombra', '影', 'ظل', 'ombre', 'Schatten', 'ombra', 'sombra', 'тень', '影子', 'परछाईं', 'bóng', 'gölge', 'bayangan', 'light dark night', '물체가 빛을 막아 뒤쪽에 생기는 어두운 부분'],
  ['불', 'fire', 'fuego', '火', 'نار', 'feu', 'Feuer', 'fuoco', 'fogo', 'огонь', '火', 'आग', 'lửa', 'ateş', 'api', 'light heat wood', '물질이 타면서 빛과 열을 내는 현상'],
  ['촛불', 'candlelight', 'candela', '灯火', 'شمعة', 'lueur de bougie', 'Kerzenlicht', 'lume di candela', 'luz de vela', 'свет свечи', '烛光', 'मोमबत्ती की रोशनी', 'ánh nến', 'mum ışığı', 'cahaya lilin', 'light night heat home', '초의 심지가 탈 때 생기는 불빛'],
  ['색', 'color', 'color', '色', 'لون', 'couleur', 'Farbe', 'colore', 'cor', 'цвет', '颜色', 'रंग', 'màu', 'renk', 'warna', 'light color art', '빛이나 물체가 눈에 다르게 보이는 성질'],
  ['무지개', 'rainbow', 'arcoíris', '虹', 'قوس قزح', 'arc-en-ciel', 'Regenbogen', 'arcobaleno', 'arco-íris', 'радуга', '彩虹', 'इंद्रधनुष', 'cầu vồng', 'gökkuşağı', 'pelangi', 'light color sky weather water', '공기 중 물방울을 지난 빛이 여러 색의 띠로 보이는 현상'],
  ['숲', 'forest', 'bosque', '森', 'غابة', 'forêt', 'Wald', 'foresta', 'floresta', 'лес', '森林', 'जंगल', 'rừng', 'orman', 'hutan', 'plant wood animal ground travel', '나무가 많이 모여 자라는 곳'],
  ['나무', 'tree', 'árbol', '木', 'شجرة', 'arbre', 'Baum', 'albero', 'árvore', 'дерево', '树', 'पेड़', 'cây', 'ağaç', 'pohon', 'plant wood ground', '단단한 줄기와 가지가 있는 여러해살이 식물'],
  ['잎', 'leaf', 'hoja', '葉', 'ورقة', 'feuille', 'Blatt', 'foglia', 'folha', 'лист', '叶子', 'पत्ता', 'lá', 'yaprak', 'daun', 'plant wood paper color', '식물에서 주로 빛을 받아 양분을 만드는 기관'],
  ['꽃', 'flower', 'flor', '花', 'زهرة', 'fleur', 'Blume', 'fiore', 'flor', 'цветок', '花', 'फूल', 'hoa', 'çiçek', 'bunga', 'plant ground color garden', '꽃피는 식물에서 번식을 담당하는 기관'],
  ['정원', 'garden', 'jardín', '庭', 'حديقة', 'jardin', 'Garten', 'giardino', 'jardim', 'сад', '花园', 'बगीचा', 'vườn', 'bahçe', 'taman', 'plant ground home garden', '꽃이나 나무를 심어 가꾼 공간'],
  ['씨앗', 'seed', 'semilla', '種', 'بذرة', 'graine', 'Samen', 'seme', 'semente', 'семя', '种子', 'बीज', 'hạt giống', 'tohum', 'benih', 'plant ground food garden', '새 식물로 자라날 수 있는 번식 기관'],
  ['산', 'mountain', 'montaña', '山', 'جبل', 'montagne', 'Berg', 'montagna', 'montanha', 'гора', '山', 'पहाड़', 'núi', 'dağ', 'gunung', 'ground travel sky cold', '주변 땅보다 높이 솟아 있는 지형'],
  ['길', 'road', 'camino', '道', 'طريق', 'chemin', 'Weg', 'strada', 'estrada', 'дорога', '道路', 'रास्ता', 'đường', 'yol', 'jalan', 'ground travel movement city', '사람이나 탈것이 다니는 통로'],
  ['다리', 'bridge', 'puente', '橋', 'جسر', 'pont', 'Brücke', 'ponte', 'ponte', 'мост', '桥', 'पुल', 'cầu', 'köprü', 'jembatan', 'ground travel water city', '강이나 골짜기 양쪽을 건널 수 있게 잇는 구조물'],
  ['기차', 'train', 'tren', '電車', 'قطار', 'train', 'Zug', 'treno', 'trem', 'поезд', '火车', 'रेलगाड़ी', 'tàu hỏa', 'tren', 'kereta api', 'ground travel machine movement city', '여러 차량을 연결해 선로 위를 달리는 교통수단'],
  ['지도', 'map', 'mapa', '地図', 'خريطة', 'carte', 'Landkarte', 'mappa', 'mapa', 'карта', '地图', 'नक्शा', 'bản đồ', 'harita', 'peta', 'ground travel city paper', '지역의 위치와 지형을 일정한 축척으로 나타낸 그림'],
  ['도시', 'city', 'ciudad', '都市', 'مدينة', 'ville', 'Stadt', 'città', 'cidade', 'город', '城市', 'शहर', 'thành phố', 'şehir', 'kota', 'ground travel city home', '사람과 시설이 밀집한 지역'],
  ['집', 'house', 'casa', '家', 'بيت', 'maison', 'Haus', 'casa', 'casa', 'дом', '房子', 'घर', 'nhà', 'ev', 'rumah', 'wood city home', '사람이 사는 건물'],
  ['창문', 'window', 'ventana', '窓', 'نافذة', 'fenêtre', 'Fenster', 'finestra', 'janela', 'окно', '窗户', 'खिड़की', 'cửa sổ', 'pencere', 'jendela', 'glass home light reflection', '빛이나 공기가 드나들도록 벽에 낸 부분'],
  ['책', 'book', 'libro', '本', 'كتاب', 'livre', 'Buch', 'libro', 'livro', 'книга', '书', 'किताब', 'sách', 'kitap', 'buku', 'paper language art home', '글이나 그림을 한 권으로 묶은 것'],
  ['종이', 'paper', 'papel', '紙', 'ورق', 'papier', 'Papier', 'carta', 'papel', 'бумага', '纸', 'काग़ज़', 'giấy', 'kâğıt', 'kertas', 'paper wood language art', '글을 쓰거나 인쇄하는 데 쓰는 얇은 재료'],
  ['편지', 'letter', 'carta', '手紙', 'رسالة', 'lettre', 'Brief', 'lettera', 'carta', 'письмо', '信', 'चिट्ठी', 'thư', 'mektup', 'surat', 'language paper travel', '상대에게 전할 말을 글로 적어 보낸 것'],
  ['시', 'poem', 'poema', '詩', 'قصيدة', 'poème', 'Gedicht', 'poesia', 'poema', 'стихотворение', '诗', 'कविता', 'thơ', 'şiir', 'puisi', 'language paper sound art', '운율과 이미지를 살려 뜻이나 느낌을 표현한 문학 작품'],
  ['이야기', 'story', 'cuento', '物語', 'قصة', 'histoire', 'Geschichte', 'racconto', 'história', 'рассказ', '故事', 'कहानी', 'câu chuyện', 'hikâye', 'cerita', 'paper language sound art time', '사건이나 경험을 말이나 글로 풀어낸 것'],
  ['말', 'speech', 'habla', '言葉', 'كلام', 'parole', 'Sprache', 'parlato', 'fala', 'речь', '话语', 'वाणी', 'lời nói', 'konuşma', 'tuturan', 'language sound', '입으로 소리를 내어 뜻을 전하는 언어 표현'],
  ['소리', 'sound', 'sonido', '音', 'صوت', 'son', 'Klang', 'suono', 'som', 'звук', '声音', 'आवाज़', 'âm thanh', 'ses', 'bunyi', 'sound music movement', '물체의 진동이 귀에 전달되어 들리는 것'],
  ['노래', 'song', 'canción', '歌', 'أغنية', 'chanson', 'Lied', 'canzone', 'canção', 'песня', '歌曲', 'गीत', 'bài hát', 'şarkı', 'lagu', 'sound language art music', '가락에 맞춰 목소리로 부르는 음악'],
  ['음악', 'music', 'música', '音楽', 'موسيقى', 'musique', 'Musik', 'musica', 'música', 'музыка', '音乐', 'संगीत', 'âm nhạc', 'müzik', 'musik', 'sound art music time', '소리와 리듬을 조직하여 표현하는 예술'],
  ['기타', 'guitar', 'guitarra', 'ギター', 'غيتار', 'guitare', 'Gitarre', 'chitarra', 'guitarra', 'гитара', '吉他', 'गिटार', 'đàn ghi-ta', 'gitar', 'gitar', 'sound art music wood', '여러 줄을 손가락이나 피크로 튕겨 연주하는 악기'],
  ['새', 'bird', 'pájaro', '鳥', 'طائر', 'oiseau', 'Vogel', 'uccello', 'pássaro', 'птица', '鸟', 'पक्षी', 'chim', 'kuş', 'burung', 'animal sound sky movement', '깃털과 부리가 있는 척추동물'],
  ['고양이', 'cat', 'gato', '猫', 'قط', 'chat', 'Katze', 'gatto', 'gato', 'кошка', '猫', 'बिल्ली', 'mèo', 'kedi', 'kucing', 'animal home sound', '사람과 함께 사는 경우가 많은 작은 고양잇과 동물'],
  ['빵', 'bread', 'pan', 'パン', 'خبز', 'pain', 'Brot', 'pane', 'pão', 'хлеб', '面包', 'डबलरोटी', 'bánh mì', 'ekmek', 'roti', 'food heat home', '밀가루 따위의 반죽을 굽거나 쪄서 만든 음식'],
  ['사과', 'apple', 'manzana', 'りんご', 'تفاحة', 'pomme', 'Apfel', 'mela', 'maçã', 'яблоко', '苹果', 'सेब', 'táo', 'elma', 'apel', 'food plant color garden', '사과나무에서 열리는 둥근 과일'],
  ['차', 'tea', 'té', 'お茶', 'شاي', 'thé', 'Tee', 'tè', 'chá', 'чай', '茶', 'चाय', 'trà', 'çay', 'teh', 'drink water heat plant home', '찻잎 등을 물에 우려 마시는 음료'],
  ['시계', 'clock', 'reloj', '時計', 'ساعة', 'horloge', 'Uhr', 'orologio', 'relógio', 'часы', '时钟', 'घड़ी', 'đồng hồ', 'saat', 'jam', 'time home machine sound', '시간을 재거나 현재 시각을 보여주는 도구'],
  ['꿈', 'dream', 'sueño', '夢', 'حلم', 'rêve', 'Traum', 'sogno', 'sonho', 'сон', '梦', 'सपना', 'giấc mơ', 'rüya', 'mimpi', 'night time art', '잠자는 동안 경험하는 장면이나 느낌'],
  ['기억', 'memory', 'memoria', '記憶', 'ذاكرة', 'mémoire', 'Erinnerung', 'ricordo', 'memória', 'память', '记忆', 'याद', 'ký ức', 'anı', 'ingatan', 'time art language', '경험이나 정보를 간직했다가 떠올리는 것'],
  ['사진', 'photo', 'foto', '写真', 'صورة', 'photo', 'Foto', 'foto', 'foto', 'фото', '照片', 'तस्वीर', 'ảnh', 'fotoğraf', 'foto', 'time light color art reflection', '카메라에 빛을 담아 기록한 이미지'],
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
const conceptRows = [...terms, ...technicalTerms, ...additionalTerms];
export const demoConceptCount = conceptRows.length;
const demoWords = conceptRows.map(row => {
  const [wordKo] = row;
  const meaningKo = row.at(-1);
  return demoLanguages.map((language, index) => row[index] && ({
    word: row[index], language, ...(language === 'ko' ? {} : { wordKo, meaningKo }),
  }));
});
const wordsByLanguage = demoLanguages.map((_, position) => demoWords.map(row => row[position]).filter(Boolean));
const features = conceptRows.map(row => new Set(row[demoLanguages.length].split(' ')));
const overlap = (first, second) => [...first].filter(tag => second.has(tag)).length;
const random = length => Math.floor(Math.random() * length);
const key = item => JSON.stringify([item.language, item.word]);
const index = new Map(demoWords.flatMap((entries, concept) =>
  entries.filter(Boolean).map(entry => [key(entry), concept])
));

export function pickDemo(history, side) {
  const last = history.at(-1);
  if (!last) {
    const available = wordsByLanguage[random(demoLanguages.length)];
    return available[random(available.length)];
  }

  const concepts = last.map(word => index.get(key(word)));
  const [first, second] = concepts.map(concept => features[concept]);
  const recent = new Set(history.slice(-3).flat().map(key));
  const noise = Math.max(.12, 1.7 - (history.length - 1) * .27);
  const ranked = features.map((feature, concept) => {
    const a = overlap(first, feature);
    const b = overlap(second, feature);
    const score = Math.min(a, b) * 1.8 + (a + b) * 0.45;
    const technicalBonus = concept >= terms.length && concept < terms.length + technicalTerms.length ? .28 : 0;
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
      if (candidate && !recent.has(key(candidate))) return candidate;
    }
  }
}
