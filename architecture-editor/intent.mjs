// Domain-specific Korean intent model. Train a small multiclass linear classifier
// from local, labelled examples. No user writing is collected or used for training.
const examples = {
  higher: '천장을 높여줘|천장이 답답해|천장 좀 더 높게|머리 위가 탁 트이게|위로 시원하게 열린 공간|층고에 여유를 줘|천장이 높았으면 좋겠어|천장까지 탁 트인 느낌|상부를 위로 더 올려|머리 위 여유|답답한 천장을 올려|천장이 너무 낮아|천장을 올려 주세요|높은 천장|더 높은 층고',
  lower: '천장을 좀 내려줘|천장을 낮춰줘|아늑하게 층고를 낮추자|천장이 너무 높아|낮은 천장|천장을 아래로 내려|층고를 줄이고 싶어|천장이 낮아졌으면',
  wider: '집을 넓히고 싶어|공간을 좀 넓혀 주세요|넓히면 어때|옆으로 더 늘려줘|테라스를 넓혀줘|폭을 넓혀줘|공간이 너무 좁아|넓고 탁 트인 공간|옆으로 넓혀|양옆을 널찍하게|거실에 여유를 줘|널찍한 거실|집을 넓게|좁은 공간을 넓혀줘|좀 더 넓었으면|폭을 키워|폭을 늘려|테라스가 비좁아|테라스를 확장|야외 공간을 넓혀|더 널찍한 공간|수반을 넓혀',
  narrower: '폭을 줄여줘|양옆을 좁혀|폭이 너무 넓어|더 좁은 공간|폭을 좁게|공간을 좁혀줘|폭을 작게|가로폭을 줄여',
  longer: '집을 더 길게|가로로 길쭉하게 늘려|길이를 늘려줘|옆으로 길게 뻗은|긴 형태로|길이를 키워줘|길이가 짧아|좀 더 길었으면',
  shorter: '집을 더 짧게|길이가 너무 길어|길이를 줄여줘|짧은 집|길이를 줄이면 좋겠어|길이를 짧게 해',
  privacy: '사생활을 보호|안이 들여다보이지 않게|밖에서 실내가 안 보이면|시선을 완전히 차단|외부의 시선이 신경 쓰여|프라이버시를 지켜|길에서 안이 다 보여|내부가 보이지 않도록|이웃의 눈을 피하고 싶어|유리 너머가 안 보이게|안쪽이 훤히 보여서 부담스러워',
  frost: '빛만 통과하는 창|햇살만 들어오게|빛만 들어오게|형체만 어렴풋이|실루엣만 보이게|은은히 빛이 스며드는 유리|뿌옇게 흐린 창|빛은 들이고 시선은 가려|빛만 부드럽게 걸러|시야를 흐리게|안개 낀 창|시선을 부드럽게 차단|빛은 통하지만 모습은 흐리게',
  clear: '밖이 선명하게 보이게|바깥 풍경을 그대로|시야를 탁 트이게|밖을 훤히 보고 싶어|창밖 풍경이 보이도록|정원을 막힘없이 바라보고|밖이 잘 보이게|창이 맑았으면|유리 너머 풍경을 보게|투명하게 비치는 창',
  cozy: '아늑한 산장처럼 바꿔줘|따스하고 편안하게|바닥을 포근하게|나무 느낌으로 꾸며줘|따뜻한 오두막 분위기|포근한 공간|맨발로 걷기 좋은|숲속 산장에 온 듯|따뜻한 나뭇결|발밑이 따뜻하게|바닥이 차가워|온기를 더해줘|바닥에 온기|아늑한 카페 같은 느낌|자연스러운 나무 느낌|포근한 바닥|따스한 집|편안한 원목 느낌|목재의 따뜻함|따뜻하고 아늑한 분위기|따뜻하고 포근하게',
  parquet: '고풍스러운 파리 아파트|지그재그로 엇갈리는 나무 바닥|사선으로 교차하는 마루|엇갈려 짠 목재|갈매기 모양으로 짠 마루|빗살무늬 마루|청어뼈 무늬|헤링본 느낌|해링본으로 깔아줘|지그재그 나뭇결',
  bright: '바닥을 훨씬 더 밝게 해줘|환한 갤러리처럼|빛나는 하얀 돌|밝은 미술관 느낌|밝고 고급스러운 호텔 로비|흰 돌처럼 깨끗한|바닥을 환하고 밝게|대리석처럼 빛나는|환하고 깨끗한 공간|고급스러운 석재 느낌|화사한 바닥',
  dark: '검고 묵직하게|검은 화산석 느낌|제주도 돌처럼|어둡고 차분한 바닥|짙은 돌바닥|어두운 돌 느낌|검은 돌로|검정에 가까운 거친 돌|바닥을 어둡게|어두운 바닥',
  industrial: '인더스트리얼한 분위기|공장을 개조한 느낌|차가운 회색 느낌|노출 콘크리트 느낌|회색빛 도시적인 공간|거친 시멘트 느낌|산업적인 느낌|거칠고 차가운 바닥|무채색 미니멀 공간',
  pool: '물빛을 바다처럼|맑은 에메랄드빛 물|지중해 바다를 닮은 연못|물에 청량감을 줘|바다처럼 푸른 수반|수영장을 청록빛으로|바다색 물빛',
};
function features(text) {
  const value = text.toLowerCase().replace(/테라스|수반|바닥|실내|원통|서쪽|남쪽|동쪽|북쪽/gu,'').replace(/[^가-힣a-z]/gu, '');
  const vector = new Map();
  for (let n=1;n<=4;n++) for(let i=0;i<=value.length-n;i++) {
    vector.set(value.slice(i,i+n), [0,.2,1,1.3,1.45][n]);
  }
  return vector;
}
const labels = Object.keys(examples);
const samples = labels.flatMap((label,i)=>examples[label].split('|').map(s=>[features(s),i]));
const weights = new Map();
for (const [v] of samples) for (const key of v.keys()) weights.set(key, new Float32Array(labels.length));
function predict(v) {
  const scores = new Float32Array(labels.length);
  for(const [feature,value] of v){
    const row = weights.get(feature);
    if (row) for(let k=0;k<row.length;k++) scores[k]+=row[k]*value;
  }
  return scores;
}
// Multinomial logistic regression with softmax cross-entropy.
for(let epoch=0;epoch<24;epoch++) for(const [v,y] of samples) {
  const scores=predict(v);
  const exp=scores.map(x=>Math.exp(x-Math.max(...scores)));
  const sum=exp.reduce((a,b)=>a+b,0);
  for(const [key,value] of v) {
    const row=weights.get(key);
    for(let k=0;k<row.length;k++) row[k]+=.085*value*((k===y?1:0)-exp[k]/sum);
  }
}
export function classify(text) {
  const scores=predict(features(text));
  const ranked=Array.from(scores,(value,i)=>({value,label:labels[i]})).sort((a,b)=>b.value-a.value);
  const [best,second]=ranked;
  return best.value>=1.25 && best.value-second.value>.64 ? best.label : null;
}
const surfaces = {
  cozy:'따뜻한 오크 목재', parquet:'해링본 목재', bright:'흰 대리석', dark:'현무암', industrial:'콘크리트',
};
const glass = {privacy:'불투명',frost:'반투명',clear:'투명'};
export function inferClause(text,id,explicit=false) {
  if (!text || text.length>360 || /(?:(?<!보이)지\s*않|지\s*마|말고|대신|아닌|안\s*바|그대로\s*두|유지하|하지\s*말)/u.test(text)) return;
  const deck = /테라스|야외|데크|바깥\s*바닥/u.test(text);
  const pool = /수반|수영장|연못|물빛/u.test(text);
  const core = /원통|굴뚝/u.test(text);
  const wall = /중앙.*벽|오닉스.*벽|석재\s*벽|녹색.*벽/u.test(text);
  if ((deck && id!=='farnsworth') || (core && id!=='glass-house') || ((pool||wall) && id!=='barcelona-pavilion') || /작은\s*수반|가구|의자|소파|지붕|계단|철거|삭제|없애|추가해/u.test(text)) return;
  if (!explicit && !/느낌|처럼|분위기/u.test(text) && /마감|시공|(?:으?로)\s*(?:바[꾸꾼꿔]|교체|변경)|(?:목재|타일|석재|마루|바닥).*?(?:깐|깔|이다$)/u.test(text)) return;
  const intent=classify(text);
  if (!intent) return;
  const size=text.match(/\d+(?:[.,]\d+)?\s*(?:mm|cm|m|센티미터|미터|%|퍼센트|배)/iu)?.[0];
  if (!explicit && (size || /[한두세네다섯여섯일이삼사오육칠팔구십]\s*배/u.test(text) || /미터|배로|절반|센티|피트|인치|퍼센트|옮기|옮긴|이동|#[0-9a-f]{6}/iu.test(text))) return;
  if (glass[intent]) {
    if (pool || core || wall || /바닥|마루|타일/u.test(text)) return;
    if (!explicit && /반투명|불투명|투명하게/u.test(text)) return;
    const side=text.match(/[동서남북](?:쪽|측|향|편)/u)?.[0] ?? '';
    return (side ? side+' ' : '')+'유리벽을 '+glass[intent]+'하게 만든다.';
  }
  if (intent==='pool' && pool) return '큰 수반의 물빛을 청록색으로 바꾼다.';
  if (surfaces[intent]) {
    if (pool || /기둥|유리|창문|천장|벽지/u.test(text)) return;
    if (!explicit && /목재|벽돌|현무암|대리석|콘크리트|트래버틴|코르크|타일|마감|시공/u.test(text)) return;
    const part=deck?'테라스 바닥':core?'원통':wall?(/녹색|석재/u.test(text)?'녹색 석재 벽':'중앙 벽'):id==='barcelona-pavilion'?'기단 바닥':'실내 바닥';
    return part+'은 '+surfaces[intent]+(intent==='bright'||intent==='dark'?'으로':'로')+' 마감한다.';
  }
  if (wall||core || /바닥|마루/u.test(text)) return;
  const key={higher:'높이',lower:'높이',wider:'폭',narrower:'폭',longer:'길이',shorter:'길이'}[intent];
  if (!key || (pool && key!=='폭') || (deck && key==='높이')) return;
  const part=pool?'큰 수반':deck?'테라스':key==='높이'?'실내':id==='barcelona-pavilion'?'기단':'본체';
  const target=size && /(?:m|미터|%|배)\s*(?:으?로|가 되)/iu.test(text);
  const amount=size || (/훨씬|많이|크게/u.test(text)?'20%':'10%');
  const verb=['lower','narrower','shorter'].includes(intent)?'줄인다':'늘린다';
  return part+' '+key+(key==='폭'?'을 ':'를 ')+amount+(target?'로 바꾼다.':' '+verb+'.');
}

export function suggestions(text,id) {
  return [...new Set(text.split(/[!?。;\n,]+|(?<!\d)\.|(?:해|늘리|높이|만들|넓히|낮추|주|두)고\s+|그리고\s+/u)
    .map(s=>inferClause(s.trim(),id,true)).filter(Boolean))].join(' ');
}
