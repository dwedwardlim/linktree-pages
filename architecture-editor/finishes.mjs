const finishes = {
  goldOnyx: { name: '황금빛 오닉스', pattern: /황금빛 오닉스|오닉스|onyx/iu, palette: ['#ac713e', '#e9bb79', '#653d28'], style: 'marble', roughness: .37 },
  greenMarble: { name: '녹색 대리석', pattern: /녹색 대리석|초록색 대리석/iu, palette: ['#526353', '#8e9c7e', '#35443b'], style: 'marble', roughness: .39 },
  travertine: { name: '트래버틴', pattern: /트래버틴|트라버틴|석회석|travertine/iu, palette: ['#c5bda6', '#ded6c2', '#a69e88'] },
  basalt: { name: '현무암', pattern: /현무암|basalt/iu, palette: ['#454745', '#686965', '#2c2e2b'] },
  concrete: { name: '콘크리트', pattern: /콘크리트|시멘트|concrete/iu, palette: ['#a6aaa5', '#c4c6c0', '#797d79'] },
  herringboneWood: {
    name: '해링본 목재',
    pattern: /[해헤]링\s*본(?:\s*(?:목재|원목|마루))?|\bherring[-\s]?bone(?:\s+(?:wood|parquet))?\b/iu,
    palette: ['#aa7b50', '#c99d70', '#70482d'],
    roughness: .66,
  },
  wood: { name: '목재', pattern: /목재|나무|원목|오크|참나무|마루|wood|oak/iu, palette: ['#9e7650', '#c39969', '#715233'] },
  marble: { name: '대리석', pattern: /대리석|마블|marble/iu, palette: ['#e4e3dd', '#fbfbf6', '#8b95a0'], roughness: .40 },
  granite: { name: '화강암', pattern: /화강암|granite/iu, palette: ['#858480', '#bcbcba', '#41413f'] },
  brick: { name: '벽돌', pattern: /벽돌|브릭|brick/iu, palette: ['#7c4b3e', '#986153', '#573129'] },
  slate: { name: '슬레이트', pattern: /점판암|슬레이트|slate/iu, palette: ['#535f66', '#7d8d97', '#333d43'] },
  tile: { name: '타일', pattern: /타일|세라믹|도자기|ceramic|tile/iu, palette: ['#cecdbe', '#e1ded2', '#9e9d91'], roughness: .40 },
  terrazzo: { name: '테라조', pattern: /테라조|인조석|terrazzo/iu, palette: ['#c7b9a9', '#eee0ce', '#5e6c63'] },
};

export const materialPatterns = Object.fromEntries(Object.entries(finishes).map(([key, finish]) => [key, finish.pattern]));
const customPrefix = 'custom:';

export function isCustomFinish(value) {
  return value.startsWith(customPrefix);
}

export function materialLabel(value) {
  return isCustomFinish(value) ? value.slice(customPrefix.length) : finishes[value].name;
}

export function finishFromName(value) {
  const name = value?.normalize('NFC').trim().replace(/^["'“‘「]+|["'”’」]+$/gu, '').trim().replace(/\s+/gu, ' ');
  if (!name || name.length > 72 || !/^[\p{L}\p{N}#][\p{L}\p{N}\p{M} #+&().·\-/]*$/u.test(name) || !/\p{L}|#[0-9a-f]{6}/iu.test(name)) return;
  if (/^어두운 현무암$/u.test(name)) return 'basalt';
  const known = Object.entries(materialPatterns).find(([, pattern]) => {
    const match = pattern.exec(name);
    return match?.[0] === name;
  });
  return known?.[0] ?? `${customPrefix}${name}`;
}

const families = [
  [/코르크|콜크|\bcork\b/iu, 'cork', ['#a67548', '#d8ac6e', '#65442d'], .93, 0],
  [/황동|황금|금박|\bbrass\b|\bgold\b/iu, 'metal', ['#af8741', '#d7b76e', '#6b5026'], .33, .52],
  [/산화구리|녹슨 구리|\bpatina\b/iu, 'metal', ['#4d897b', '#8cb3a1', '#475a45'], .61, .26],
  [/구리|동판|\bcopper\b/iu, 'metal', ['#b17d60', '#daab8e', '#664839'], .36, .52],
  [/알루미늄|스테인리스|스틸|철판|금속|아연|은박|\bmetal\b|\bsteel\b|\balumini?um\b/iu, 'metal', ['#a5a9a6', '#d4d8d3', '#737d7e'], .40, .48],
  [/자개|나전|\bnacre\b|mother.of.pearl/iu, 'marble', ['#d5c9bb', '#f1e8d8', '#a694ab'], .23, .13],
  [/대나무|라탄|등나무|편백|삼나무|합판|\bbamboo\b|\brattan\b/iu, 'wood', ['#c8a56d', '#e6c787', '#8e6b44'], .64, 0],
  [/호두나무|월넛|\bwalnut\b/iu, 'wood', ['#775644', '#a48162', '#463127'], .70, 0],
  [/아크릴|플라스틱|수지|레진|에폭시|유리|폴리카보네이트|\bacrylic\b|\bplastic\b|\bresin\b|\bglass\b/iu, 'resin', ['#91aeb0', '#bed3cd', '#618587'], .26, 0],
  [/펠트|직물|카[펫페]트|천연섬유|린넨|삼베|섬유|가죽|고무|\bfelt\b|\blinen\b|\bcarpet\b|\brubber\b/iu, 'textile', ['#a1947f', '#c6b9a2', '#6e5c48'], .92, 0],
  [/점토|흙|황토|테라코타|\bclay\b|\bterracotta\b/iu, 'mineral', ['#af7455', '#c9946f', '#825740'], .88, 0],
  [/자갈|모래|석재|사암|석판|돌|\bsandstone\b|\bstone\b|\bgravel\b/iu, 'mineral', ['#aca393', '#d3c7b0', '#797469'], .83, 0],
];

const colorHints = [
  [/청록|터콰이즈|\bteal\b|\bturquoise\b/iu, '#388c84'], [/옥색|민트|\bmint\b/iu, '#8cbdab'],
  [/분홍|핑크|장밋빛|\bpink\b/iu, '#c88898'], [/보라|자주|라벤더|\bpurple\b|\bviolet\b/iu, '#8f71a4'],
  [/붉|빨강|빨간|적색|주홍|\bred\b/iu, '#a45249'], [/주황|오렌지|\borange\b/iu, '#c07b46'],
  [/노란|노랑|개나리|황색|\byellow\b/iu, '#d2af52'], [/초록|녹색|연두|올리브|\bgreen\b/iu, '#778762'],
  [/파랑|파란|푸른|청색|하늘색|\bblue\b/iu, '#608db7'], [/남색|네이비|\bnavy\b/iu, '#3a4f6f'],
  [/아이보리|상아색|크림색|베이지|\bivory\b|\bbeige\b/iu, '#d4c9ad'], [/흰|백색|하얀|\bwhite\b/iu, '#ede8de'],
  [/검|먹색|칠흑|\bblack\b/iu, '#343534'], [/회색|은빛|은색|\bgr[ae]y\b|\bsilver\b/iu, '#969a98'],
  [/갈색|적갈색|고동색|\bbrown\b/iu, '#8b6850'],
];

function tint(hex, target, weight) {
  const value = Number.parseInt(hex.slice(1), 16);
  const channels = [16, 8, 0].map((shift) => Math.round(((value >> shift) & 255) * (1 - weight) + target * weight));
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

export function finishAppearance(value) {
  if (!isCustomFinish(value)) {
    const exact = finishes[value];
    return { style: exact.style ?? value, palette: exact.palette, roughness: exact.roughness ?? .88, metalness: 0, opacity: 1, neutral: false };
  }

  const name = materialLabel(value);
  const family = families.find(([pattern]) => pattern.test(name));
  const known = Object.keys(materialPatterns).find((key) => materialPatterns[key].test(name));
  const tone = name.match(/#[0-9a-f]{6}(?![0-9a-f])/iu)?.[0] ?? colorHints.find(([pattern]) => pattern.test(name))?.[1];
  const neutralTone = 145 + Array.from(name).reduce((hash, part) => (hash * 31 + part.codePointAt(0)) % 38, 0);
  const fallback = `#${[neutralTone + 3, neutralTone + 1, neutralTone - 3].map((channel) => channel.toString(16)).join('')}`;
  let palette = family?.[2] ?? finishes[known]?.palette ?? [fallback, tint(fallback, 255, .22), tint(fallback, 0, .19)];
  if (tone) palette = [tone, tint(tone, 255, .26), tint(tone, 0, .27)];
  const matte = /무광|매트|거친|까슬|\bmatte?\b|\brough\b/iu.test(name);
  const gloss = /유광|광택|광이 나는|반짝|\bgloss(?:y)?\b|\bpolished\b/iu.test(name);
  const translucent = /반\s*투명|\btranslucent\b/iu.test(name);
  const glasslike = translucent || /(?:^|\s)투명(?:한|\s|$)|\btransparent\b/iu.test(name);
  let style = family?.[1] ?? finishes[known]?.style ?? known ?? 'mineral';
  if (style === 'resin' && known === 'tile') style = 'tile';
  if (/나뭇결|목재결|\bwoodgrain\b/iu.test(name)) style = 'wood';
  if (known === 'herringboneWood') style = known;
  return {
    style, palette,
    roughness: matte ? .90 : gloss ? .20 : family?.[3] ?? finishes[known]?.roughness ?? .78,
    metalness: family?.[4] ?? 0,
    opacity: translucent ? .77 : glasslike ? .54 : 1,
    neutral: !family && !known && !tone && !matte && !gloss && !glasslike && style === 'mineral',
  };
}
