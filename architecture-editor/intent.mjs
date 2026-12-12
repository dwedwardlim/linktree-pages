import { train } from './classifier.mjs';
import { materialPatterns } from './finishes.mjs';

// Learn the condition being described, never the opposite of a perceived problem.
// Keep the scene's subject separate from sensory cues such as "차갑다".
const classify = train({
  fineLight:'실처럼 가늘다|가느다란 빛줄기|실낱같은 빛|좁은 틈|한 줄의 실처럼 얇다|가는 선처럼 가늘다|바늘처럼 가늘다|희미한 실선|빛의 틈이 좁다',
  broadLight:'십자가가 넓다|십자가가 굵다|굵은 띠처럼 번진다|두툼한 빛줄기|빛의 띠가 넓다|틈이 넓게 벌어진다|넓은 빛줄기|굵고 선명하다|두꺼운 빛|넓은 틈|빛이 굵다',
  higher: '높다|높고|높아|높게|높이 솟아 있다|천장이 솟구친다|솟아오른다|천장이 높다|높은 천장|층고가 높다|위로 탁 트여 있다|천장이 아득하다|머리 위로 한없이 열린다|까마득한 높이|높이 솟은 천장|하늘을 향해 솟아 있다|올려다봐도 끝이 없다|머리 위로 여백이 깊다|위로 시원하게 열려 있다|손이 닿지 않을 만큼 높다|천장이 멀리 떠 있다|머리 위로 공간이 치솟는다|천장이 한없이 멀다|천장이 하늘처럼 멀다|공기가 위로 길게 뻗는다',
  lower: '낮다|낮고|낮아|낮게|낮게 깔려 있다|낮게 드리워져 있다|내려앉고|낮게 내려앉고|나지막하다|손끝에 닿을 듯 낮다|천장이 낮다|낮은 천장|천장이 답답하다|천장이 답답해|천장이 낮게 내려앉았다|층고가 낮다|머리 위로 나지막이 내려앉는다|머리 위를 짓누른다|손끝에 닿을 듯 가깝다|손을 뻗으면 닿을 것 같다|천장이 내려앉아 있다|고개를 숙일 만큼 낮다|천장이 어깨를 누른다|천장이 머리 위에 가깝게 드리워졌다|낮게 깔린 천장|머리 위에 닿을 듯하다|손에 닿을 만큼 낮다',
  wider: '넓다|넓고|넓게|널찍하다|탁 트여 있다|넓은 공간|좌우로 시원하게 펼쳐진다|옆으로 넉넉하다|양옆이 탁 트여 있다|공간이 넓다|활짝 열린 공간|공간이 탁 트인다|벽과 벽 사이가 멀다|널찍한 거실|폭이 넓다|드넓은 테라스|너른 마당처럼 펼쳐진다|좌우로 끝없이 열린다|너비가 넉넉하다|마당처럼 넓게 펼쳐져 있다|옆으로 한없이 퍼져 있다|여럿이 나란히 걸을 만큼 넓다',
  narrower: '좁다|좁고|좁은 폭|비좁다|방이 좁다|공간이 답답하다|거실이 비좁다|폭이 좁다|좁은 테라스|벽이 양쪽에서 조여 온다|두 사람이 겨우 스친다|한 사람이 겨우 지나는 폭|벽과 벽이 바싹 다가선다|몸을 돌리기 어려울 만큼 좁다|폭이 가늘다|벽 사이가 비좁다|비좁은 방|좁다란 통로 같다',
  longer: '길다|길고|길게|건물이 길다|긴 집|기단이 길다|길게 뻗어 있다|수평으로 길게 누웠다|지평선을 따라 길게 이어진다|가로로 길쭉하다|끝이 보이지 않을 만큼 길다|한참을 걸어도 끝이 나지 않는다|한 줄기 띠처럼 뻗는다|수평선처럼 길다|긴 띠처럼 이어진다',
  shorter: '짧다|짧고|집이 짧다|길이가 짧다|짤막한 기단|몇 걸음이면 끝에 닿는다|금세 끝나는 테라스|짧은 건물|두어 걸음이면 끝이다|짧게 끊긴다',
  frost: '바깥을 지운 채 빛만 머금는다|안개처럼 빛을 머금는다|윤곽만 비친다|안개처럼 흐릿하다|유리 너머로 빛만 번진다|윤곽만 어렴풋이 비친다|빛만 통과한다|우윳빛 유리|빛만 스민다|서리가 내린 듯 뿌옇다|형체가 희미하게 번진다|실루엣만 보인다|안개가 낀 듯하다|풍경이 흐릿하다|바깥 풍경이 물에 번진다|형태가 흐려진다|부드럽게 걸러진 빛|빛을 흐리게 거른다|빛이 희뿌옇게 퍼진다|풍경은 지워지고 빛만 남는다|사람의 그림자만 비친다|얇은 한지처럼 빛을 거른다|창 너머 숲이 안개처럼 번진다|밀크빛 안개|사물의 윤곽이 흐려진다',
  opaque: '안이 들여다보이지 않는다|밖이 전혀 보이지 않는다|시선이 막힌다|바깥 풍경을 완전히 가린다|빛조차 통과하지 못한다|풍경이 보이지 않는다|시선을 차단한다|창 너머가 보이지 않는다|안을 감춘다|벽처럼 막혀 있다|아무것도 비치지 않는다|한 줄기 빛도 통과하지 못한다',
  clear: '안개가 걷힌 듯 맑다|안개가 걷혔다|맑은 유리|수정처럼 투명하다|창 너머가 선명하다|바깥이 훤히 보인다|안이 다 보인다|풍경이 또렷하다|나뭇잎 하나까지 보인다|시야가 막힘없이 이어진다|유리가 없는 듯하다|안팎의 경계가 사라진다|창이 수정처럼 맑다|유리 너머가 그대로 보인다|실내가 훤히 들여다보인다',
  warm: '따뜻하다|따스하다|발밑에 온기가 감돈다|온기가 남아 있다|나무의 온기|맨발에 따뜻하다|발밑에 온기가 감돈다|나뭇결이 흐른다|따뜻한 결이 이어진다|발바닥에 온기가 스민다|햇볕에 데운 나무 같다|바닥이 따뜻하다|발끝이 포근하다|맨발에 닿는 따스한 감촉|나무 향이 밴다|숲속 오두막처럼 아늑하다|산장처럼 포근하다|아늑한 산장처럼|나무 향을 머금은 공간|발밑에 따스함이 남는다|따뜻한 나뭇결|나무처럼 따스하다',
  cold: '발끝이 시리다|뼛속까지 시린 돌 같다|얼음장처럼 시리다|차갑다|차갑고|차가운 바닥|냉기가 감돈다|서늘하다|발밑이 차갑다|바닥이 차가워|차가운 돌의 감촉|맨발로 서면 서늘하다|돌의 냉기가 올라온다|매끈하고 서늘하다|발끝에 냉기가 감돈다|발바닥에 서늘한 기운이 돈다|매끄러운 돌처럼 차갑다|찬 기운이 발끝을 타고 오른다',
  parquet: '나뭇결이 사선으로 엇갈린다|사선으로 교차하는 나무|나뭇조각이 지그재그를 그린다|청어의 뼈처럼 엇갈린다|갈매기 모양으로 이어진다|빗살무늬가 이어진다|짧은 널판이 서로 직각으로 맞물린다|나무 조각이 빗살처럼 맞물린다|엇갈린 마루의 결|지그재그로 엇갈리는 무늬|청어뼈를 닮았다',
  pale: '눈처럼 희다|흰 돌처럼 환하다|하얗게 빛나는 돌|백색의 매끄러운 표면|빛을 받아 희게 빛난다|유백색 돌의 결|눈부시게 하얗다|하얀 돌에 옅은 핏줄이 흐른다|우윳빛 돌을 닮았다',
  dark: '검고 묵직한 화산석|짙은 돌처럼 무겁다|먹빛 돌을 닮았다|어둡고 묵직하다|검은 돌의 거친 숨결|검은 돌처럼 빛을 삼킨다|검고 거칠다|숯처럼 검다|제주의 돌처럼 구멍이 숭숭 뚫려 있다|검은 화산의 흔적|먹빛이 감돈다',
  concrete: '차가운 회색의 거친 표면|잿빛에 거푸집 자국이 남아 있다|거칠고 무채색이다|거푸집의 흔적이 드러난다|회색의 거친 질감|가공하지 않은 잿빛|회색빛이 거칠게 감돈다|회색빛 살결이 드러난다|거칠고 차갑다',
  brass: '은은한 금빛이 감돈다|오래된 금빛을 머금고 있다|빛바랜 금속처럼 노랗다|둔탁한 금속의 광택|황금빛 금속의 표면|놋그릇처럼 빛난다|황금빛을 은은하게 머금는다|금빛 금속의 윤기',
  teal: '지중해의 물빛이 고여 있다|바다를 닮은 물빛|옥빛을 머금고 있다|에메랄드빛이 감돈다|깊은 바다의 색|비취처럼 맑다|남쪽 바다처럼 푸르다|푸른 바다가 담겨 있다|옥빛으로 일렁인다|바다 한 조각이 고여 있다',
}, text => text.replace(/(?:천장|층고|거실|공간|테라스|실내|바닥|건물|기단|수반|원통|유리벽|유리|창문|창)(?:이|가|은|는|을|를|에는|에|의)?/gu,''));

const finishes = {
  warm:'따뜻한 오크 목재다', cold:'대리석이다', parquet:'해링본 목재다',
  pale:'흰 대리석이다', dark:'현무암이다', concrete:'콘크리트다', brass:'무광 황동이다',
};
const glass = {frost:'반투명하다', opaque:'불투명하다', clear:'투명하다'};
const dimensions = {
  higher:['height',1], lower:['height',-1], wider:['width',1], narrower:['width',-1],
  longer:['length',1], shorter:['length',-1],
};
const direct = /\d|미터|센티|피트|인치|퍼센트|배로|절반|마감|시공|교체|변경|바[꾸꾼꿔]|옮기|이동|대신|말고|유지|불투명|반투명|투명한|투명하다/iu;
export const requestTone = /(?:을|를)\s*(?:더\s*)?[^.?!]{1,25}게(?:요)?(?:[.!?]|$)|바랍니다|바라요|좋겠|바랄게|바란다|주세[요여]|주실|주시|주십|주길|주면|부탁|해\s*주|원한다|[했었았]으면|싶(?:다|어|습)|(?:줘|맞춰|바꿔|높여|낮춰|줄여|늘려|넓혀|좁혀|꾸며|만들어|제안해|해라|하자|시키자|할까|되도록|해\s*봐)(?:요|라|서)?(?:\s|$|[.!?])/u;
const dimensionWords = /예배당|천장|층고|머리\s*위|높이|폭|너비|길이|공간|거실|방[은이안]|주택|건물|집[은이의]|기단|파빌리온|테라스|데크|수반|양옆|좌우|수평|위로\s*탁|벽과\s*벽/u;
const footprints = /바닥|마루|발밑|맨발|발끝|발바닥|발아래|나뭇결|산장|오두막|널판|빗살무늬/u;

export function inferClause(text, building) {
  if (!text || text.length>360 || direct.test(text) || requestTone.test(text)) return;
  if (/지\s*(?:않|못|마|말)|아니|아닌/u.test(text)) {
    const obscured = /창|유리|풍경|시선|빛/u.test(text) && /(?:보이|통과하|비치)지\s*(?:않|못)/u.test(text);
    if (!obscured && !/(?:닿|끝이 나)지\s*(?:않|못)/u.test(text)) return;
  }
  const base = building.original;
  if (base.slit && /십자|빛의?\s*틈|슬릿/u.test(text)) {
    const light = classify(text,['fineLight','broadLight']);
    if (light) return '십자가의 틈은 '+(light==='fineLight' ? 10 : 32)+'cm다.';
    return;
  }
  if (base.slit && /사선|진입벽|기둥|유리|창문/u.test(text)) return;
  const chapelSurface = base.slit && /(?:벽|장의자|벤치)(?:이|가|은|는|에|의)/u.test(text);
  const deck = /테라스|데크/u.test(text);
  const pool = /수반|연못|물빛|수면/u.test(text);
  const core = /원통/u.test(text);
  const wall = /(?:중앙|오닉스|석재|녹색|초록)[^,]{0,12}벽/u.test(text);
  if ((deck && !base.deckWidth) || (core && !base.coreMaterial) || ((wall || pool) && !base.poolWidth) || /작은\s*수반/u.test(text)) return;

  const window = /유리|창|창호|[동서남북](?:쪽|편|향|측).*빛|안팎의 경계/u.test(text);
  if (window && !pool && !wall && !core && !footprints.test(text)) {
    const mode = classify(text,Object.keys(glass));
    if (!mode) return;
    const side = text.match(/[동서남북](?:쪽|측|향|편)/u)?.[0];
    return (side ? side+' ' : '')+'유리벽은 '+glass[mode]+'.';
  }
  if (pool && !/폭|넓|좁|너비/u.test(text)) {
    if (classify(text,['teal'])==='teal' && !/청록|파란색|검은색|초록색/u.test(text)) return '큰 수반의 물빛은 청록색이다.';
    return;
  }
  if (core || wall || chapelSurface || footprints.test(text) || (deck && /결|온기|냉기|발/u.test(text))) {
    // A named material is more precise than the mood surrounding it.
    if (Object.entries(materialPatterns).some(([key,pattern]) =>
      pattern.test(text) && !(key==='wood' && /마루|나무/u.test(text)) && !(wall && key==='goldOnyx'))) return;
    const surface = classify(text,Object.keys(finishes));
    if (!surface) return;
    const part = chapelSurface ? (/장의자|벤치/u.test(text)?'장의자':'벽') : deck ? '테라스 바닥' : core ? '원통' : wall ? (/녹색|초록|석재/u.test(text)?'녹색 석재 벽':'중앙 벽')
      : base.poolWidth ? '기단 바닥' : '실내 바닥';
    return part+(part==='장의자'?'는 ':'은 ')+finishes[surface]+'.';
  }
  if (!dimensionWords.test(text) || /(?:그림자|햇살|햇빛|나뭇가지|강물|구름)(?:가|이|은|는)\s|기둥|가구|계단|수납장|소파|지름|처마/u.test(text)) return;
  const vertical = /천장|층고|머리\s*위|위로\s*탁|높이|위로\s*길게/u.test(text);
  const kind = classify(text,vertical ? ['higher','lower'] : ['wider','narrower','longer','shorter']);
  if (!kind) return;
  const [key,sign]=dimensions[kind];
  if ((pool && key!=='width') || (deck && vertical)) return;
  const field=pool?'poolWidth':deck?(key==='length'?'deckLength':'deckWidth'):key;
  const part=pool?'큰 수반':deck?'테라스':vertical?'실내':base.poolWidth?'기단':'본체';
  const scale=/한없이|끝없이|까마득|아득히|압도적|유난히|무척|몹시|아주/u.test(text) ? .2 : .1;
  const meters=Number((base[field]*(1+sign*scale)).toFixed(2));
  return part+' '+({height:'높이는',width:'폭은',length:'길이는'})[key]+' '+meters+'m다.';
}
