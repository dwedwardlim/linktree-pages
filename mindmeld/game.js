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
const demoWords = terms.map(([korean, ...row]) => demoLanguages.map((language, index) => {
  if (language === 'ko') return { word: korean, language };
  return { word: row[index - 1], language, meaningKo: specificMeanings[korean] ?? korean };
}));
const features = terms.map(row => new Set(row.at(-1).split(' ')));
const overlap = (first, second) => [...first].filter(tag => second.has(tag)).length;
const random = length => Math.floor(Math.random() * length);
const key = item => JSON.stringify([item.language, item.word]);
const index = new Map(demoWords.flatMap((entries, concept) => entries.map(entry => [key(entry), concept])));

export const demoOpening = [demoWords[0][0], demoWords[11][1]];

export function pickDemo(history, side) {
  const last = history.at(-1);
  if (!last) {
    const concept = random(demoWords.length);
    return demoWords[concept][random(demoLanguages.length)];
  }

  const concepts = last.map(word => index.get(key(word)));
  const [first, second] = concepts.map(concept => features[concept]);
  const recent = new Set(history.slice(-3).flat().map(key));
  const noise = Math.max(0.35, 1.9 / history.length);
  const ranked = features.map((feature, concept) => {
    const a = overlap(first, feature);
    const b = overlap(second, feature);
    const score = Math.min(a, b) * 1.8 + (a + b) * 0.45;
    return { concept, score: score / Math.sqrt(feature.size) + Math.random() * noise };
  }).filter(({ concept }) => !concepts.includes(concept))
    .sort((a, b) => b.score - a.score);

  const suggestions = [last[0].language, last[1].language, 'ko', 'en'];
  const preferred = history.length > 1 ? suggestions[0] : suggestions[side];
  const firstBridge = history.length === 1;
  const explore = Math.random() < (firstBridge ? .55 : .12);
  const otherLanguages = demoLanguages.filter(language => !last.some(entry => entry.language === language));
  const chosen = explore ? otherLanguages[random(otherLanguages.length)] : preferred;
  const alternatives = [...new Set([chosen, preferred, ...suggestions, ...demoLanguages])];
  for (const { concept } of ranked) {
    for (const language of alternatives) {
      const candidate = demoWords[concept][demoLanguages.indexOf(language)];
      if (!recent.has(key(candidate))) return candidate;
    }
  }
}
