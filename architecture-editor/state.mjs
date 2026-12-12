import { inferClause, requestTone } from './intent.mjs';
import { inferClause as legacyClause } from './intent-v1.mjs';
import { finishFromName, isCustomFinish, materialLabel, materialPatterns } from './finishes.mjs';
import { barcelonaStory, churchStory, farnsworthStory, glassHouseStory } from './stories.mjs';

export const original = Object.freeze({
  length: 23.57, width: 8.74, height: 2.90, deckLength: 16.84, deckWidth: 6.90,
  deckMaterial: 'travertine', floorMaterial: 'travertine', columnColor: '#efeee7',
  glassWest: 'clear', glassEast: 'clear', glassNorth: 'clear', glassSouth: 'clear',
  tintWest: '#9ab2a3', tintEast: '#9ab2a3', tintNorth: '#9ab2a3', tintSouth: '#9ab2a3',
  stairX: 0, coreX: 0, coreZ: 0,
});

export const story = farnsworthStory;

export const examples = [
  ['머리 위의 여백', '머리 위로 천장이 아득히 솟아 있다.', true],
  ['발밑의 온기', '발밑에는 따뜻한 나뭇결이 흐른다.', true],
  ['서쪽 창의 풍경', '서쪽 창 너머로 나무의 윤곽만 어렴풋이 비친다.', true],
  ['너른 테라스', '테라스는 마당처럼 넓게 펼쳐져 있다.', true],
  ['테라스의 해링본 목재', '테라스 바닥은 해링본 목재다.'],
  ['본체의 비례', '본체의 길이는 28m다. 실내 높이는 3.5m다.'],
];

export const farnsworthHouse = { id: 'farnsworth', original, story, examples };

export const glassHouse = {
  id: 'glass-house',
  original: Object.freeze({
    length: 16.76, width: 10.06, height: 3.20, floorMaterial: 'brick', columnColor: '#292b27',
    glassWest: 'clear', glassEast: 'clear', glassNorth: 'clear', glassSouth: 'clear',
    tintWest: '#9ab2a3', tintEast: '#9ab2a3', tintNorth: '#9ab2a3', tintSouth: '#9ab2a3',
    coreDiameter: 3.05, coreMaterial: 'brick', coreX: 0, coreZ: 0,
  }),
  story: glassHouseStory,
  examples: [
    ['원통의 금빛', '원통은 오래된 금빛을 은은하게 머금고 있다.', true],
    ['엇갈리는 나뭇결', '바닥에는 나뭇결이 사선으로 엇갈린다.', true],
    ['서쪽 창의 안개', '서쪽 창 너머의 풍경은 안개처럼 흐릿하다.', true],
    ['벽돌 원통의 지름', '원통의 지름은 4m다.'],
    ['해링본 목재', '실내 바닥은 해링본 목재다.'],
  ],
};

export const barcelonaPavilion = {
  id: 'barcelona-pavilion',
  original: Object.freeze({
    length: 57, width: 18.7, height: 3.1, floorMaterial: 'travertine', columnColor: '#c6ccca',
    wallMaterial: 'goldOnyx', screenMaterial: 'greenMarble', poolWidth: 9.9, poolColor: '#75918a',
    glassWest: 'clear', glassEast: 'clear', glassNorth: 'clear', glassSouth: 'clear',
    tintWest: '#b3b8a4', tintEast: '#abb8ad', tintNorth: '#b0b7aa', tintSouth: '#a6b4a8',
  }),
  story: barcelonaStory,
  examples: [
    ['수반에 담긴 바다', '큰 수반에는 지중해의 물빛이 고여 있다.', true],
    ['묵직한 중앙 벽', '중앙의 벽은 검고 묵직한 화산석을 닮았다.', true],
    ['낮은 천장', '천장은 손끝에 닿을 듯 낮다.', true],
    ['수반의 폭', '큰 수반의 폭은 12m다.'],
    ['해링본 목재', '기단 바닥은 해링본 목재다.'],
  ],
};

export const churchOfLight = {
  id:'church-of-light', story:churchStory,
  original:Object.freeze({
    length:17.7, width:5.9, height:5.9, entryAngle:15, slit:.2, rows:7,
    floorMaterial:'custom:검게 물들인 목재', pewMaterial:'custom:짙은 목재', wallMaterial:'concrete',
  }),
  examples:[
    ['실 같은 빛','십자가의 빛이 실처럼 가늘다.',true],
    ['넓은 빛줄기','십자가의 빛이 굵은 띠처럼 번진다.',true],
    ['높은 천장','천장은 까마득히 높다.',true],
    ['밝은 석벽','벽은 흰 대리석이다.'],
    ['해링본 바닥','실내 바닥은 해링본 목재다.'],
    ['월넛 장의자','장의자는 월넛이다.'],
    ['현관의 각도','사선 벽의 각도는 20도다.'],
  ],
};

const directions = {
  West: /서쪽|서측|서면|서향|서편/u, East: /동쪽|동측|동면|동향|동편/u,
  North: /북쪽|북측|북면|북향|북편/u, South: /남쪽|남측|남면|남향|남편/u,
};
const missingFinish = '적용할 재료 이름을 써 주세요. 색이나 질감을 함께 적을 수 있습니다.';
const hasFloor = /바닥|마루|포장/u;
const finishPart = /(?:바닥|마루|포장|원통|코어)(?:의\s*(?:재료|마감))?\s*(?:에도|에는|에|을|를|은|는|이|가|의)/u;
const finishSubject = /(?:바닥|마루|포장|원통|코어|재료|마감)(?:의\s*(?:재료|마감))?\s*(?:에도|에는|에|을|를|은|는)\s*/u;
const finishGoal = /(?:으?로)(?=\s*(?:(?<manner>거칠게|매트하게|매끈하게|반짝이게|무광으로|유광으로)\s+)?(?:$|바[꾸꿔꾼뀌]|변경|교체|마감|만들|시공|입[히힌]|덮|깔|깐|하[고자]|한다|해|된|했))/u;
const finishManners = { 거칠게: '거친', 매트하게: '매트한', 매끈하게: '광택 있는', 반짝이게: '유광', 무광으로: '무광', 유광으로: '유광' };

export function isMaterialWord(text) {
  return Boolean(byPattern(materialPatterns, text));
}
const colors = {
  '#388c84': /청록|옥색|터콰이즈/u,
  '#efeee7': /흰색|흰빛|백색|화이트|하얀|하얗/u, '#292b27': /검정|검은|검게|까맣|블랙|먹색/u,
  '#69716d': /회색|회빛|그레이|은색/u, '#839a72': /초록|녹색|연두|올리브/u,
  '#759dbb': /파랑|파란|파랗|푸른|푸르|청색|하늘색|블루/u, '#966653': /붉은|붉게|빨강|적색|구리/u,
  '#b69a76': /베이지|갈색|황갈색|브론즈|호박색/u, '#9ab2a3': /중립색|원래 색조/u,
};
const koreanNumbers = {
  영: 0, 공: 0, 한: 1, 하나: 1, 일: 1, 두: 2, 둘: 2, 이: 2, 세: 3, 셋: 3, 삼: 3,
  네: 4, 넷: 4, 사: 4, 다섯: 5, 오: 5, 여섯: 6, 육: 6, 일곱: 7, 칠: 7,
  여덟: 8, 팔: 8, 아홉: 9, 구: 9, 열: 10, 십: 10, 스물: 20, 서른: 30, 마흔: 40,
};
const koreanNumber = '다섯|여섯|일곱|여덟|아홉|스물|서른|마흔|하나|[한둘두세셋네넷열](?:한|두|세|네)?|[영공일이삼사오육칠팔구십백점]+';
const unit = '밀리미터|센티미터|킬로미터|미터|센티|피트|인치|퍼센트|mm|cm|km|ft|in|m(?![a-z])|%|배';
const requiredUnit = new RegExp(`(?<value>[+-]?(?:\\d+(?:[.,]\\d+)?|[.,]\\d+)|${koreanNumber})\\s*(?<unit>${unit})`, 'iu');
const wordBoundNumber = new RegExp(`^\\s*(?:약\\s*)?(?<value>[+-]?(?:\\d+(?:[.,]\\d+)?|[.,]\\d+))(?=\\s|[로다이을를]|$)`, 'u');
const dimensions = [
  { key: 'length', deck: 'deckLength', label: '길이', pattern: /길이|길게|짧게|가로/u },
  { key: 'width', deck: 'deckWidth', label: '폭', pattern: /너비|폭|넓이|넓게|좁게|세로/u },
  { key: 'height', label: '높이', pattern: /높이|천장|층고|높게|낮게/u },
];
const ranges = {
  length: [12, 45], width: [5, 22], height: [2.3, 8], deckLength: [8, 35], deckWidth: [2.5, 24],
};
export const maxTextLength = 30000;
const maxClauseLength = 1200;
const paragraphBreak = '␝';

function clauses(text) {
  return text.normalize('NFC')
    .replace(/\r?\n[ \t]*\r?\n+/gu, `\n${paragraphBreak}\n`)
    .replace(/(?:바꾸|늘리|넓히|좁히|높이|낮추|줄이|만들|옮기|이동하|변경하|설정하|마감하|바르|(?<!따뜻|아늑|포근|편안|깔끔|차분|투명|환|선명|고급스럽)하)고(?=\s)/gu, '$&␞')
    .split(/␞|\n|[!?。;]+|(?<!\d)\.(?=\s|$)|,(?!\d)|(?<!\s)\s+(?:그리고|그러고는|한편|또한)\s+/u)
    .map((part) => part.trim()).filter(Boolean);
}

function fromKorean(value) {
  if (Object.hasOwn(koreanNumbers, value)) return koreanNumbers[value];
  const [whole, fraction] = value.split('점');
  let number = 0;
  let digit = 0;
  for (const part of whole) {
    if (part === '십' || part === '백') {
      number += (digit || 1) * (part === '십' ? 10 : 100);
      digit = 0;
    } else {
      if (!Object.hasOwn(koreanNumbers, part)) return NaN;
      digit = koreanNumbers[part];
    }
  }
  return number + digit + (fraction ? Number(`0.${Array.from(fraction, (part) => koreanNumbers[part]).join('')}`) : 0);
}

function getQuantity(text, implicit = false) {
  const match = requiredUnit.exec(text) ?? (implicit ? wordBoundNumber.exec(text) : null);
  if (!match) return null;
  const raw = match.groups.value.replace(',', '.');
  const number = /\d/.test(raw) ? Number(raw) : fromKorean(raw);
  const name = match.groups.unit?.toLowerCase() ?? 'm';
  const factors = { mm: .001, 밀리미터: .001, cm: .01, 센티: .01, 센티미터: .01, km: 1000, 킬로미터: 1000, ft: .3048, 피트: .3048, in: .0254, 인치: .0254 };
  if (!Number.isFinite(number)) return null;
  return { number: number * (factors[name] ?? 1), name, end: match.index + match[0].length };
}

function round(number) {
  return Math.round(number * 10000) / 10000;
}

function measurement(text, base, implicit) {
  const from = new RegExp(`(?:${unit})\\s*에서`, 'iu').exec(text);
  if (from) text = text.slice(from.index + from[0].length);
  if (/절반|반으로|반만/u.test(text)) return base / 2;
  const quantity = getQuantity(text, implicit);
  if (!quantity) return undefined;
  const { number, name } = quantity;
  if (name === '배') return base * number;
  const shrink = /줄[이여인]|좁[히혀힌게]|짧게|낮[추춰춘게]|감소/u.test(text);
  const target = /^\s*(?:정도\s*)?(?:으?로|에|가|다|의)/u.test(text.slice(quantity.end));
  if (name === '%' || name === '퍼센트') {
    return target ? base * number / 100 : base * (1 + number / 100 * (shrink ? -1 : 1));
  }
  const relative = !target && (shrink || /만큼|더|추가|늘[리려린]|넓[히혀힌]|높[이여인]|확장|증가/u.test(text.slice(quantity.end)));
  return relative ? base + number * (shrink ? -1 : 1) : number;
}

function byPattern(table, text) {
  return Object.entries(table).find(([, pattern]) => pattern.test(text))?.[0];
}

function readColor(text) {
  return text.match(/#[0-9a-f]{6}\b/i)?.[0] ?? byPattern(colors, text);
}

function namedReplacement(text, currentValues) {
  const customSources = [...new Set(currentValues)].filter(isCustomFinish).sort((a, b) => b.length - a.length);
  const matches = [
    ...customSources.map((key) => [key, materialLabel(key), text.indexOf(materialLabel(key))]),
    ...Object.entries(materialPatterns).flatMap(([key, pattern]) => {
      const match = pattern.exec(text);
      return match ? [[key, match[0], match.index]] : [];
    }),
  ];
  for (const [material, name, index] of matches) {
    if (index < 0) continue;
    const end = index + name.length;
    const rest = text.slice(end);
    const particle = /^\s*(?:에서|을|를|대신에?|→|->)\s*/u.exec(rest);
    if (!particle) continue;
    const target = rest.slice(particle[0].length);
    if (finishGoal.test(target) || byPattern(materialPatterns, target) || /대신|→|->/u.test(particle[0])) return { material, target, end };
  }
}

function declaredFinish(phrase, directWallEdit = false) {
  const declaration = /(?:이다|입니다|이에요|예요)$/u.exec(phrase);
  if (declaration) return phrase.slice(0, declaration.index);
  if (phrase.endsWith('다') && phrase.length > 1 && !/(?:하다|된다|보인다|느껴진다|같다|않다|스럽다|있다|없다|진다|린다|는다|흐른다)$/u.test(phrase)) {
    const ending = phrase.charCodeAt(phrase.length - 2) - 0xac00;
    if (directWallEdit || (ending >= 0 && ending < 11172 && ending % 28 === 0)) return phrase.slice(0, -1);
  }
}

function finishValue(text, seedValue, named, directWallEdit = false) {
  if (seedValue !== undefined) return finishFromName(seedValue);
  const subject = finishSubject.exec(text);
  const phrase = (subject ? text.slice(subject.index + subject[0].length) : text).trim();
  const goal = finishGoal.exec(phrase);
  if (goal) {
    const name = phrase.slice(0, goal.index).trim();
    const manner = finishManners[goal.groups.manner];
    return finishFromName(name && manner ? `${manner} ${name}` : name);
  }
  const laid = /(?:을|를)\s*(?:깔|깐|입[히힌]|바[르른]|붙[이인]|덮|시공|사용|쓴|쓰)/u.exec(phrase);
  if (subject && laid) return finishFromName(phrase.slice(0, laid.index));
  if (subject || named) {
    const name = declaredFinish(phrase, directWallEdit);
    if (name !== undefined) return finishFromName(name);
  }
  if (named) return finishFromName(phrase);
  return byPattern(materialPatterns, phrase);
}

function materialTemplates(source) {
  return source.flatMap((text) => {
    const field = /원통의 지름/u.test(text) ? 'coreMaterial'
      : hasFloor.test(text) ? /테라스/u.test(text) ? 'deckMaterial' : 'floorMaterial' : null;
    if (!field) return [];
    const material = byPattern(materialPatterns, text);
    if (!material) return [];
    const match = materialPatterns[material].exec(text);
    return [{ field, prefix: text.slice(0, match.index), suffix: text.slice(match.index + match[0].length) }];
  });
}

function glassMode(text) {
  if (/반\s*투명|뿌옇|서리|흐리|흐릿|안개|무광/u.test(text)) return 'frosted';
  if (/불\s*투명|가려|안\s*보이게|보이지\s*않게/u.test(text)) return 'opaque';
  if (/투명|맑게|맑은|선명/u.test(text)) return 'clear';
}

const sourceByBuilding = new Map([farnsworthHouse, glassHouse, barcelonaPavilion, churchOfLight].map((building) => {
  const source = clauses(building.story);
  return [building, { sourceClauses: new Set(source), templates: materialTemplates(source) }];
}));

export function stairPlacement({ length, deckLength, stairX }) {
  const deckX = -length * .07 - deckLength / 2;
  const width = Math.min(3.66, length * .235, deckLength * .55);
  const min = Math.max(-length / 2, deckX - deckLength / 2) + width / 2;
  const max = Math.min(length / 2, deckX + deckLength / 2) - width / 2;
  const anchor = Math.max(min, Math.min(max, deckX + deckLength * .20));
  return { x: anchor + stairX, width, min, max, deckX };
}

export function corePlacement({ length, width, coreX, coreZ }) {
  const sizeX = Math.min(7.46, length * .44);
  const sizeZ = Math.min(3.66, width * .48);
  const x = length * .18 + coreX;
  const z = -width * .065 + coreZ;
  const fitsX = x - sizeX / 2 >= -length * .214 + .18 && x + sizeX / 2 <= length / 2 - .20;
  const fitsZ = Math.abs(z) + sizeZ / 2 <= width / 2 - .20;
  return { x, z, sizeX, sizeZ, fitsX, fitsZ };
}

export function cylinderPlacement({ length, width, coreDiameter, coreX, coreZ }) {
  const x = -length * .195 + coreX;
  const z = -width * .17 + coreZ;
  const clearance = coreDiameter / 2 + .23;
  return { x, z, fitsX: Math.abs(x) + clearance <= length / 2, fitsZ: Math.abs(z) + clearance <= width / 2 };
}

export function interpret(input, previous, building = farnsworthHouse, ai = true) {
  const base = building.original;
  previous ??= base;
  const tooLong = (message, text) => ({ state: { ...previous }, issues: [{ message, text: text.slice(0, 72) }] });
  if (input.length > maxTextLength) return tooLong('본문을 30,000자 이내로 줄여 주세요. 이전 모델을 유지합니다.', input);
  const legacy = ai === 'v1';
  const parts = clauses(input);
  const oversized = parts.find((part) => part.length > maxClauseLength);
  if (oversized) return tooLong('긴 문장을 나눠 주세요. 한 문장은 1,200자까지 해석합니다.', oversized);
  const { sourceClauses, templates } = sourceByBuilding.get(building);
  const terrace = Object.hasOwn(base, 'deckWidth');
  const pavilion = building === barcelonaPavilion;
  const chapel = building === churchOfLight;
  const hasCylinder = building === glassHouse;
  const availableFloors = terrace ? ['deckMaterial', 'floorMaterial'] : ['floorMaterial'];
  const issues = [];
  const changes = new Map();
  const blocked = new Set();
  const next = { ...base };
  let context = null;
  const problem = (keys, message, text) => {
    keys.forEach((key) => blocked.add(key));
    if (issues.length < 10 && !issues.some((issue) => issue.message === message && issue.text === text)) issues.push({ message, text });
  };
  let inference;
  const record = (key, value, text, replaces) => {
    const prior = changes.get(key);
    if (!legacy && inference && prior && !prior.inference) return;
    if (!legacy && !inference && prior?.inference) changes.delete(key);
    if (typeof value === 'number') value = round(value);
    if (changes.has(key) && changes.get(key).value !== value && changes.get(key).value !== replaces) {
      problem([key], '같은 부위에 두 가지 값이 있습니다. 적용할 표현 하나를 남겨 주세요.', text);
    }
    changes.set(key, { value, text, inference });
  };

  const inferred = [];
  // Split coordinated descriptions only at a new subject, leaving adjectives together.
  const descriptions = ai && !legacy ? parts.flatMap(part => sourceClauses.has(part) ? [part] :
    part.split(/(?<=[고며데만])\s+(?=(?:그\s+)?(?:발밑|발끝|[동서남북]쪽|유리|창|바닥|실내|테라스|거실|기단|원통|중앙|큰\s*수반|천장|머리\s*위|집은))/u)) : parts;
  for (const raw of descriptions) {
    if (raw === paragraphBreak || sourceClauses.has(raw)) {
      context = null;
      continue;
    }
    const seedClause = templates.some(({ prefix, suffix }) => raw.startsWith(prefix) && raw.endsWith(suffix));
    // Korean can put the finish before the target, including names ending in 마루.
    const fronted = /^(.{1,72}?)(?:을|를)\s+((?:테라스|실내|기단|거실|데크)\s*바닥)(?:에|에는)\s*(?:깔|깐|시공|입히|붙이)(?!지\s*(?:마|않))/u.exec(raw);
    // An underlined material may be replaced without updating the following copula.
    const editedNoun = chapel && /^(?:장의자는|벽은|바닥은)\s+(.+?)다$/u.exec(raw)?.[1];
    const noun = editedNoun && /(?:목재|나무|대리석|월넛|석재|벽돌|콘크리트|타일|철판|황동|현무암|마루|코르크|테라조|합판|화강암|오닉스|슬레이트|트래버틴)$/u.test(editedNoun)
      ? finishFromName(editedNoun) : undefined;
    if (noun) {
      inference=undefined;
      record(raw.startsWith('벽')?'wallMaterial':raw.startsWith('장의자')?'pewMaterial':'floorMaterial',noun,raw);
      continue;
    }
    const materialStatement = !legacy && /(?:바닥|마루|원통|석재 벽|중앙의? 벽|장의자|벽)(?:은|는)\s*/u.test(raw) && declaredFinish(raw);
    const suggestion = ai && !seedClause && !fronted && !materialStatement && (legacy ? legacyClause(raw,building.id) : inferClause(raw,building));
    const text = fronted && !/지\s*(?:마|않|말)/u.test(raw)
      ? fronted[2]+'은 '+fronted[1]+'로 마감한다'
      : suggestion ? suggestion.replace(/\.$/u,'') : raw;
    inference = suggestion ? { raw, suggestion } : undefined;
    if (inference) inferred.push(inference);
    const replacement = /대신에?|하지\s*말고|이?\s*아닌|말고/u.exec(text);
    const valueText = replacement ? text.slice(replacement.index + replacement[0].length) : text;
    if (/(?:하|바꾸|되|옮기|넓히|좁히|만들|높이|줄이|늘리|낮추|덮|깔)지\s*(?:않|마|말)/u.test(valueText)) continue;
    if (chapel) {
      const cross = /십자|빛의?\s*틈|슬릿/u.test(text);
      const angle = /(?:사선|비스듬|진입|입구|대각|경사).*벽|벽.*각도/u.test(text);
      const pew = /장의자|좌석|벤치|의자/u.test(text);
      if (cross || angle || (pew && /열|줄/u.test(text))) {
        const key = cross ? 'slit' : angle ? 'entryAngle' : 'rows';
        const detail = cross ? measurement(text,base.slit,false)
          : Number(text.match(angle ? /([+-]?\d+(?:\.\d+)?)\s*(?:도|°)/u : /([+-]?\d+(?:\.\d+)?)\s*(?:열|줄)/u)?.[1]);
        const [min,max,message] = cross ? [.05,.65,'십자가의 틈은 5~65cm로 표현할 수 있습니다.']
          : angle ? [8,23,'사선 벽은 8~23도 안에서 회전합니다.'] : [3,9,'장의자는 3~9열 사이의 정수로 적어 주세요.'];
        if (detail>=min && detail<=max && (!pew || Number.isInteger(detail))) record(key,detail,text);
        else if (/\d/u.test(text)) problem([key],message,text);
        continue;
      }
      const surface = /(?:벽|장의자|벤치|의자)(?:의\s*(?:마감|재료))?\s*(?:은|는|을|를|에)\s*(.+)/u.exec(text);
      if (surface && !/높이|길이|너비|폭|바닥/u.test(text)) {
        const key = pew ? 'pewMaterial' : 'wallMaterial';
        const value = finishValue('마감은 '+surface[1], undefined, false);
        if (value) record(key, value, text);
        else if (/마감|교체|재료/u.test(text)) problem([key],missingFinish,text);
        continue;
      }
      if (/기둥|코어|원통|테라스|유리벽|계단|창문|수반|프레임|철골|데크|주방\s*블록/u.test(text)) {
        if (/\d|바꿔|교체|마감/u.test(text)) problem([], '예배당의 치수, 벽과 바닥, 장의자, 사선 벽의 각도와 십자가 틈을 편집할 수 있습니다.',text);
        continue;
      }
    }
    if (pavilion) {
      const pool = /(?:작은\s*|큰\s*|대형\s*)?(?:수반|연못)/u.exec(text);
      const wall = /벽(?:의\s*(?:재료|마감))?\s*(?:은|는|을|를)\s*/u.exec(text);
      if (pool) {
        const detail = text.slice(pool.index + pool[0].length);
        const widthWord = /폭|너비|넓히|넓혀/u.exec(detail);
        if (/작은/u.test(pool[0])) {
          problem([], '수반 편집은 바깥의 큰 수반에 적용할 수 있습니다.', text);
        } else if (widthWord) {
          const value = measurement(replacement ? valueText : detail, base.poolWidth, false);
          if (value >= 3 && value <= 22) record('poolWidth', value, text);
          else problem(['poolWidth'], '큰 수반의 폭은 3~22m 사이에서 바꿀 수 있습니다.', text);
        } else if (/물빛|물색|수면|색/u.test(detail)) {
          const color = readColor(replacement ? valueText : detail);
          if (color) record('poolColor', color, text);
          else problem(['poolColor'], '큰 수반의 물빛에 적용할 색을 적어 주세요.', text);
        }
        continue;
      }
      if (wall) {
        const subject = text.slice(0, wall.index);
        const field = /녹색|초록|바깥|외부|대리석/u.test(subject) ? 'screenMaterial'
          : /중앙|오닉스|실내/u.test(subject) ? 'wallMaterial' : null;
        if (field) {
          const finish = replacement ? valueText : text.slice(wall.index + wall[0].length);
          // Replacing just the underlined onyx can leave 다 after a final consonant.
          const material = finishValue('마감은 ' + finish, undefined, false, text.startsWith('중앙의 벽은 '));
          if (material) record(field, material, text);
          else problem([field], missingFinish, text);
          continue;
        }
      }
    }
    const materialChange = namedReplacement(text, availableFloors.map((key) => changes.get(key)?.value ?? base[key]));
    const part = finishPart.exec(text);
    const subject = part ? text.slice(0, part.index + part[0].length) : materialChange ? text.slice(0, materialChange.end) : text;
    const isDeck = /테라스|데크|현관\s*앞\s*발판/u.test(subject);
    const isMain = /예배당|거실|주방\s*바닥|본체|집(?:은|의|을|\s)|건물|주택|실내|지붕|천장|기단|파빌리온/u.test(subject);
    const isStair = !part && /계단/u.test(subject);
    const isCore = /코어|주방\s*블록|원통/u.test(part?.[0] ?? subject);
    const isGlass = !chapel && !part && /유리|창(?:문|호|을|의|은)|외벽/u.test(subject);
    const isColumn = !chapel && !part && /기둥|철골|프레임/u.test(subject);
    const isFloor = hasFloor.test(part?.[0] ?? subject);
    const isMove = /옮|이동|밀어|밀고|당기|당겨|이격/u.test(text);
    const hasRevision = /바[꾸꿔꾼뀌]|늘려|늘리|줄여|줄이|높여|높이|낮춰|낮추|넓혀|넓히|좁혀|좁히|만들|변경|교체|마감|시공|칠하|칠한|깔|덮|추가|철거|없애|제거/u.test(text);
    const where = isDeck ? 'deck' : isMain ? 'main' : context;
    if (!terrace && (isDeck || isStair || (pavilion && isCore))) {
      const message = pavilion ? '파빌리온에서는 기단, 석재 벽, 유리, 큰 수반을 편집할 수 있습니다.'
        : '글라스 하우스에서 바꿀 수 있는 부위는 본체, 유리, 프레임, 바닥, 실내 원통입니다. 테라스와 계단은 판스워스 하우스에서 편집할 수 있습니다.';
      problem([], message, text);
      continue;
    }
    let handled = false;
    const template = templates.find(({ prefix, suffix }) => text.startsWith(prefix) && text.endsWith(suffix));
    const seedValue = template && text.slice(template.prefix.length, text.length - template.suffix.length);
    const targetFinish = () => finishValue(materialChange?.target ?? valueText, seedValue, Boolean(materialChange));

    if ((isCore || isStair) && isMove) {
      const direction = byPattern(directions, text);
      const quantity = getQuantity(valueText);
      const keys = isStair ? ['stairX'] : ['coreX', 'coreZ'];
      if (!direction || !quantity || ['%', '퍼센트', '배'].includes(quantity.name)) {
        problem(keys, '옮길 방향과 거리를 함께 써 주세요. 예를 들어 동쪽으로 1m입니다.', text);
      } else if (isStair && (direction === 'North' || direction === 'South')) {
        problem(keys, '계단의 양끝을 발판에 연결하려면 동쪽이나 서쪽으로 옮겨 주세요.', text);
      } else {
        const alongX = terrace ? direction === 'East' || direction === 'West' : direction === 'North' || direction === 'South';
        const sign = direction === 'South' || direction === (terrace ? 'East' : 'West') ? 1 : -1;
        record(isStair ? 'stairX' : alongX ? 'coreX' : 'coreZ', sign * quantity.number, text);
      }
      handled = true;
    }

    if (isCore && hasCylinder && !isMove) {
      const size = /지름|직경/u.exec(text);
      const cylinderName = /^(.{1,72}?)\s+원통의 지름은\s*[\d.,]+\s*m다$/iu.exec(text)?.[1];
      if (template?.field === 'coreMaterial' || (cylinderName && cylinderName !== '벽돌' && !/^(?:실내|중앙|집 안의|이|그)$/u.test(cylinderName))) {
        const material = template ? targetFinish() : finishFromName(cylinderName);
        if (material) record('coreMaterial', material, text);
        else problem(['coreMaterial'], missingFinish, text);
        handled = true;
      }
      if (size) {
        const value = measurement(text.slice(size.index + size[0].length).replace(/^\s*(?:은|는|이|가|을|를)?\s*/u, ''), base.coreDiameter, true);
        if (value >= 1.5 && value <= 6) record('coreDiameter', value, text);
        else problem(['coreDiameter'], '원통의 지름은 1.5~6m 사이에서 바꿀 수 있습니다.', text);
        handled = true;
      } else {
        const material = targetFinish();
        if (material) record('coreMaterial', material, text);
        else if (materialChange || /마감|재료|으?로\s*(?:바|만들|하)/u.test(text)) problem(['coreMaterial'], missingFinish, text);
        handled ||= Boolean(material || materialChange || /마감|재료/u.test(text));
      }
    }

    if (isGlass) {
      const sides = Object.keys(directions).filter((side) => directions[side].test(text));
      const relevant = sides.length ? sides : Object.keys(directions);
      const ambiguous = requestTone.test(raw) || /(?:뿌옇|흐리|흐릿하|맑|선명하)지\s*않/u.test(raw);
      const mode = !legacy && ambiguous && !/투명/u.test(raw) ? undefined : glassMode(valueText);
      const tint = readColor(valueText);
      relevant.forEach((side) => {
        if (mode) record(`glass${side}`, mode, text);
        if (tint) record(`tint${side}`, tint, text);
      });
      handled ||= Boolean(mode || tint);
    }

    if (isColumn) {
      const color = readColor(valueText);
      if (color) {
        record('columnColor', color, text);
        handled = true;
      }
    }

    const seededFloorEdit = template && template.field !== 'coreMaterial';
    const dimensionEdit = dimensions.some(({ pattern }) => pattern.test(text)) && !seededFloorEdit && !materialChange;
    if (!dimensionEdit && (isFloor || isDeck || /실내/u.test(subject) || materialChange) && !isCore && !isGlass && !isColumn) {
      const keys = seededFloorEdit ? [template.field] : where ? [where === 'deck' ? 'deckMaterial' : 'floorMaterial']
        : materialChange ? availableFloors.filter((key) => (changes.get(key)?.value ?? base[key]) === materialChange.material) : terrace ? [] : availableFloors;
      const material = targetFinish();
      if (material && (isFloor || hasRevision || materialChange || /마감|재료/u.test(text))) {
        if (keys.length) keys.forEach((key) => record(key, material, text, materialChange?.material));
        else problem(availableFloors, terrace ? '실내 바닥과 테라스 바닥 중 어느 쪽을 바꿀까요?' : '실내 바닥을 바꾸려면 바닥과 적용할 재료를 적어 주세요.', text);
        handled = true;
      } else if ((seededFloorEdit || materialChange || (isFloor && hasRevision))) {
        problem(keys.length ? keys : availableFloors, missingFinish, text);
        handled = true;
      }
    }

    if (!isGlass && !isStair && !isCore && !isColumn) {
      const found = dimensions.flatMap((dimension) => {
        const match = dimension.pattern.exec(text);
        return match ? [{ ...dimension, match }] : [];
      }).sort((first, second) => first.match.index - second.match.index);
      if (isDeck && found.length === 0 && /넓혀|넓히|좁혀|좁히/u.test(text)) {
        found.push({ ...dimensions[1], match: { index: 0, 0: '' } });
      }
      found.forEach((item, index) => {
        const nextIndex = found[index + 1]?.match.index ?? text.length;
        const offset = item.match.index + item.match[0].length;
        const fragment = text.slice(offset, nextIndex).replace(/^\s*(?:은|는|을|를|이|가)?\s*/u, '');
        const fromBefore = index === 0 ? text.slice(0, item.match.index) : '';
        const target = where === 'deck' ? item.deck : item.key;
        if (!target) return;
        const pending = /\d[.,]\s*$/u.test(fragment);
        const value = pending ? undefined : measurement(fragment, base[target], true) ?? measurement(fromBefore, base[target], false);
        if (value !== undefined) {
          const pavilionRanges = { length: [40, 72], width: [14, 30], height: [2.3, 6] };
          const chapelRanges = { length:[14,26], width:[4.5,9], height:[4,9] };
          const range = chapel ? chapelRanges[target] : pavilion ? pavilionRanges[target] : !terrace && target === 'width' ? [6, ranges.width[1]] : ranges[target];
          if (!where && item.deck && terrace) {
            problem([item.key, item.deck], `본체와 테라스 중 어느 쪽의 ${item.label}${item.key === 'width' ? '을' : '를'} 바꿀까요?`, text);
          } else if (value < range[0] || value > range[1]) {
            problem([target], `${item.label}${item.key === 'width' ? '은' : '는'} ${range[0]}~${range[1]}m 사이에서 바꿀 수 있습니다.`, text);
          } else {
            record(target, value, text);
          }
          handled = true;
        } else if ((where || item.key === 'height') && (pending || hasRevision || /\d/u.test(fragment))) {
          blocked.add(target);
          handled = pending || handled;
        }
      });
    }

    if (!handled && (hasRevision || isMove) && (isMain || isDeck || isGlass || isStair || isCore || isColumn || isFloor || /벽|공간|방을/u.test(text))) {
      problem([], '이 문장에서 적용할 값을 찾지 못했습니다. 부위와 새 치수, 재료 또는 색을 적어 주세요.', text);
    }
    if (isDeck || isMain) context = where;
  }

  for (const [key, change] of changes) next[key] = change.value;
  for (const key of blocked) next[key] = previous[key] ?? base[key];

  if (terrace) {
    const placement = stairPlacement(next);
    if (placement.x < placement.min || placement.x > placement.max) {
      const former = stairPlacement({ ...next, stairX: previous.stairX });
      const previousFits = former.x >= former.min && former.x <= former.max;
      const affected = previousFits ? ['stairX'] : ['stairX', 'deckLength', 'length'];
      problem(affected, '계단이 테라스와 만나는 위치로 거리를 줄여 주세요.', changes.get('stairX')?.text ?? changes.get('deckLength')?.text ?? '계단');
      for (const key of affected) next[key] = previous[key];
    }
  }
  if (terrace) {
    const core = corePlacement(next);
    for (const [axis, key] of [['fitsX', 'coreX'], ['fitsZ', 'coreZ']]) {
      if (core[axis]) continue;
      problem([key], '목재 코어가 유리 안쪽에 들어오도록 이동 거리를 줄여 주세요.', changes.get(key)?.text ?? '목재 코어');
      next[key] = corePlacement({ ...next, [key]: previous[key] })[axis] ? previous[key] : base[key];
    }
  } else if (hasCylinder) {
    // Restoring the shared diameter on the second axis may invalidate the first.
    const alongLength = ['fitsX', 'coreX', 'length'];
    const alongWidth = ['fitsZ', 'coreZ', 'width'];
    for (const [axis, shift, dimension] of [alongLength, alongWidth, alongLength]) {
      if (cylinderPlacement(next)[axis]) continue;
      const candidates = [shift, 'coreDiameter', dimension];
      const single = candidates.find((key) => next[key] !== previous[key] && cylinderPlacement({ ...next, [key]: previous[key] })[axis]);
      const affected = single ? [single] : candidates;
      const clause = affected.map((key) => changes.get(key)?.text).find(Boolean) ?? '벽돌 원통';
      problem(affected, '원통이 유리 안쪽에 들어오도록 지름이나 이동 거리를 조정해 주세요.', clause);
      affected.forEach((key) => { next[key] = previous[key]; });
    }
  }
  if (pavilion && next.poolWidth > next.width * .72) {
    const keys = previous.poolWidth <= next.width * .72 ? ['poolWidth'] : ['poolWidth', 'width'];
    problem(keys, '큰 수반이 기단 안에 들어오도록 폭을 줄여 주세요.', changes.get('poolWidth')?.text ?? changes.get('width')?.text ?? '큰 수반');
    for (const key of keys) next[key] = previous[key];
  }

  for (const issue of issues) {
    const match = inferred.find(entry => entry.suggestion === issue.text + '.');
    if (match) issue.text = match.raw;
  }
  const active = new Set([...changes].filter(([key,change])=>change.inference && !blocked.has(key) && next[key]===change.value)
    .map(([,change])=>change.inference));
  const applied = legacy ? inferred : inferred.filter(item=>active.has(item));
  return applied.length ? { state:next, issues, inferred:applied } : { state:next, issues };
}
