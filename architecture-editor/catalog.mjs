import { barcelonaPavilion, farnsworthHouse, glassHouse } from './state.mjs';

export const catalog = new Map([
  [farnsworthHouse.id, {
    building: farnsworthHouse,
    title: ['Edith Farnsworth', 'House'],
    name: '에디스 판스워스 하우스', architect: '미스 반 데어 로에',
    location: '미국 일리노이주 플레이노', year: '1951',
    sourceLabel: 'HABS IL-1105 실측 기록',
    description: '평면과 입면은 미국 의회도서관의 실측 기록을 바탕으로 재현했습니다. 지형, 나무, 가구와 일부 마감은 형태를 읽기 쉽도록 단순화했습니다.',
    measurements: [['집의 외곽', '23.57 × 8.74 m'], ['아래 테라스', '16.84 × 6.90 m'], ['실내 높이', '2.90 m (9 ft 6 in)']],
    links: [
      ['미국 의회도서관 HABS IL-1105 실측 도면 8장', 'https://www.loc.gov/resource/hhh.il0323.sheet/?sp=1&st=list'],
      ['HABS 조사 보고서의 치수 및 재료 기록', 'https://tile.loc.gov/storage-services/master/pnp/habshaer/il/il0300/il0323/data/il0323data.pdf#page=7'],
      ['미국 역사보존신탁의 판스워스 하우스 소개', 'https://savingplaces.org/stories/the-past-present-future-of-farnsworth-house'],
    ],
    terms: /16\.84m|6\.90m|23\.57m|8\.74m|2\.90m|트래버틴|흰색|투명한/gu,
  }],
  [glassHouse.id, {
    building: glassHouse,
    title: ['The Glass', 'House'],
    name: '글라스 하우스', architect: '필립 존슨',
    location: '미국 코네티컷주 뉴캐넌', year: '1949',
    sourceLabel: 'The Glass House 공개 도면',
    description: '운영기관의 공개 시공 도면을 참고해 유리 외벽과 네 면의 문, 벽돌 원통을 배치했습니다. 외곽 치수는 운영기관 개요, 실내 높이와 원통 지름은 별도의 건축사 자료를 따랐습니다. 지형과 가구는 단순화했습니다.',
    measurements: [['집의 외곽', '16.76 × 10.06 m (55 × 33 ft)'], ['실내 높이', '3.20 m (10 ft 6 in)'], ['벽돌 원통 지름', '3.05 m (10 ft)']],
    links: [
      ['The Glass House 공개 시공 도면', 'https://theglasshouse.org/learn/architecturaldrawings/'],
      ['운영기관이 공개한 건물 치수와 배치', 'https://theglasshouse.org/explore/the-glass-house/overview/'],
      ['SAH Archipedia의 실내 높이와 원통 설명', 'https://sah-archipedia.org/buildings/CT-01-001-0068'],
      ['1951년 건축 자료의 원통 지름', 'https://www.usmodernist.org/1951americanhousetoday.pdf#page=8'],
      ['브릭 하우스와 잔디 마당', 'https://theglasshouse.org/explore/brick-house/'],
      ['미국 국립공원관리청의 글라스 하우스 건축 기록', 'https://npgallery.nps.gov/GetAsset/1634a249-bec8-44e1-9ddd-ef6747cf6c04/#page=4'],
    ],
    terms: /16\.76m|10\.06m|3\.20m|3\.05m|벽돌|검은색|투명한/gu,
  }],
  [barcelonaPavilion.id, {
    building: barcelonaPavilion,
    title: ['Barcelona', 'Pavilion'],
    name: '바르셀로나 파빌리온', architect: '미스 반 데어 로에 · 릴리 라이히',
    location: '스페인 바르셀로나 몬주이크', year: '1929 · 1986 복원',
    sourceLabel: '미스 반 데어 로에 재단 복원 평면도',
    measureNames: ['기단 길이', '기단 폭', '천장 높이'],
    description: '1986년 복원된 건물을 기준으로 재단의 평면도 4.1에서 기단, 지붕, 벽, 수반의 배치를 읽었습니다. 기단 전체 길이와 큰 수반 폭은 도면 축척에서 읽은 근삿값입니다. 주변 지형과 가구, 조각은 단순화했습니다.',
    measurements: [['기단 전체 길이', '약 57 m'], ['기단 중앙 폭', '18.70 m'], ['주 지붕', '25.30 × 14.30 m'], ['천장 유효 높이', '3.10 m'], ['큰 수반 폭', '약 9.90 m']],
    links: [
      ['미스 반 데어 로에 재단 복원 평면도 4.1', 'https://miesbcn.com/wp-content/uploads/2014/04/planol-planta.pdf'],
      ['재단의 건축과 복원 소개', 'https://miesbcn.com/the-pavilion/'],
      ['기단·지붕 치수와 석재 기록', 'https://www.coam.org/media/Default%20Files/fundacion/biblioteca/tesis-recientes/tesis-recientes/1/tesis-recientes-arquitectura-alejandro-cervilla.pdf#page=288'],
    ],
    terms: /57m|18\.70m|3\.10m|9\.90m|트래버틴|황금빛 오닉스|녹색 대리석/gu,
  }],
]);
