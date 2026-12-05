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
  return { word, language };
}

export function isMatch(left, right) {
  const a = normalizeWord(left);
  const b = normalizeWord(right);
  return a.language === b.language && a.word === b.word;
}

const terms = [
  ['달', 'moon', 'luna', '月', 'قمر', 'space night sky'],
  ['별', 'star', 'estrella', '星', 'نجمة', 'space night sky light'],
  ['밤', 'night', 'noche', '夜', 'ليل', 'night sky time dark'],
  ['은하', 'galaxy', 'galaxia', '銀河', 'مجرة', 'space night star'],
  ['태양', 'sun', 'sol', '太陽', 'شمس', 'space sky light heat'],
  ['우주', 'universe', 'universo', '宇宙', 'كون', 'space sky star'],
  ['구름', 'cloud', 'nube', '雲', 'سحابة', 'sky weather water'],
  ['비', 'rain', 'lluvia', '雨', 'مطر', 'sky weather water'],
  ['눈', 'snow', 'nieve', '雪', 'ثلج', 'sky weather cold water'],
  ['바람', 'wind', 'viento', '風', 'ريح', 'sky weather movement'],
  ['폭풍', 'storm', 'tormenta', '嵐', 'عاصفة', 'sky weather water sea movement'],
  ['바다', 'ocean', 'océano', '海', 'محيط', 'water sea blue tide'],
  ['파도', 'wave', 'ola', '波', 'موجة', 'water sea movement tide'],
  ['밀물', 'floodtide', 'pleamar', '満潮', 'فيضان', 'space moon sea tide water movement'],
  ['조수', 'tide', 'marea', '潮汐', 'مدّ', 'space moon water sea movement tide'],
  ['해변', 'beach', 'playa', '浜辺', 'شاطئ', 'water sea ground sand tide'],
  ['섬', 'island', 'isla', '島', 'جزيرة', 'water sea ground travel'],
  ['배', 'boat', 'barco', '船', 'قارب', 'water sea travel movement machine'],
  ['등대', 'lighthouse', 'faro', '灯台', 'منارة', 'light sea night travel tide'],
  ['항구', 'harbor', 'puerto', '港', 'ميناء', 'water sea travel city'],
  ['물고기', 'fish', 'pez', '魚', 'سمكة', 'water sea animal food'],
  ['강', 'river', 'río', '川', 'نهر', 'water ground movement'],
  ['물', 'water', 'agua', '水', 'ماء', 'water weather sea drink'],
  ['거울', 'mirror', 'espejo', '鏡', 'مرآة', 'reflection glass light'],
  ['반사', 'reflection', 'reflejo', '反射', 'انعكاس', 'reflection light sky water night'],
  ['유리', 'glass', 'vidrio', 'ガラス', 'زجاج', 'reflection glass light material'],
  ['빛', 'light', 'luz', '光', 'ضوء', 'reflection light sky night color'],
  ['그림자', 'shadow', 'sombra', '影', 'ظل', 'light dark night'],
  ['불', 'fire', 'fuego', '火', 'نار', 'light heat wood'],
  ['촛불', 'candlelight', 'candela', '灯火', 'شمعة', 'light night heat home'],
  ['색', 'color', 'color', '色', 'لون', 'light color art'],
  ['무지개', 'rainbow', 'arcoíris', '虹', 'قوس قزح', 'light color sky weather water'],
  ['숲', 'forest', 'bosque', '森', 'غابة', 'plant wood animal ground travel'],
  ['나무', 'tree', 'árbol', '木', 'شجرة', 'plant wood ground'],
  ['잎', 'leaf', 'hoja', '葉', 'ورقة', 'plant wood paper color'],
  ['꽃', 'flower', 'flor', '花', 'زهرة', 'plant ground color garden'],
  ['정원', 'garden', 'jardín', '庭', 'حديقة', 'plant ground home garden'],
  ['씨앗', 'seed', 'semilla', '種', 'بذرة', 'plant ground food garden'],
  ['산', 'mountain', 'montaña', '山', 'جبل', 'ground travel sky cold'],
  ['길', 'road', 'camino', '道', 'طريق', 'ground travel movement city'],
  ['다리', 'bridge', 'puente', '橋', 'جسر', 'ground travel water city'],
  ['기차', 'train', 'tren', '電車', 'قطار', 'ground travel machine movement city'],
  ['지도', 'map', 'mapa', '地図', 'خريطة', 'ground travel city paper'],
  ['도시', 'city', 'ciudad', '都市', 'مدينة', 'ground travel city home'],
  ['집', 'house', 'casa', '家', 'بيت', 'wood city home'],
  ['창문', 'window', 'ventana', '窓', 'نافذة', 'glass home light reflection'],
  ['책', 'book', 'libro', '本', 'كتاب', 'paper language art home'],
  ['종이', 'paper', 'papel', '紙', 'ورق', 'paper wood language art'],
  ['편지', 'letter', 'carta', '手紙', 'رسالة', 'language paper travel'],
  ['시', 'poem', 'poema', '詩', 'قصيدة', 'language paper sound art'],
  ['이야기', 'story', 'cuento', '物語', 'قصة', 'paper language sound art time'],
  ['말', 'speech', 'habla', '言葉', 'كلام', 'language sound'],
  ['소리', 'sound', 'sonido', '音', 'صوت', 'sound music movement'],
  ['노래', 'song', 'canción', '歌', 'أغنية', 'sound language art music'],
  ['음악', 'music', 'música', '音楽', 'موسيقى', 'sound art music time'],
  ['기타', 'guitar', 'guitarra', 'ギター', 'غيتار', 'sound art music wood'],
  ['새', 'bird', 'pájaro', '鳥', 'طائر', 'animal sound sky movement'],
  ['고양이', 'cat', 'gato', '猫', 'قط', 'animal home sound'],
  ['빵', 'bread', 'pan', 'パン', 'خبز', 'food heat home'],
  ['사과', 'apple', 'manzana', 'りんご', 'تفاحة', 'food plant color garden'],
  ['차', 'tea', 'té', 'お茶', 'شاي', 'drink water heat plant home'],
  ['시계', 'clock', 'reloj', '時計', 'ساعة', 'time home machine sound'],
  ['꿈', 'dream', 'sueño', '夢', 'حلم', 'night time art'],
  ['기억', 'memory', 'memoria', '記憶', 'ذاكرة', 'time art language'],
  ['사진', 'photo', 'foto', '写真', 'صورة', 'time light color art reflection'],
];

const languages = ['ko', 'en', 'es', 'ja', 'ar'];
const demoWords = terms.map(row => row.slice(0, languages.length).map((word, index) => ({
  word, language: languages[index],
})));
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
    return demoWords[concept][random(languages.length)];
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
  const alternatives = [preferred, ...suggestions, ...languages];
  for (const { concept } of ranked) {
    for (const language of alternatives) {
      const candidate = demoWords[concept][languages.indexOf(language)];
      if (!recent.has(key(candidate))) return candidate;
    }
  }
}
