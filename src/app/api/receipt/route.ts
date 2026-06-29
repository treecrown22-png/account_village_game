import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { imageBase64 } = await request.json();

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'API key not configured' },
        { status: 500 }
      );
    }

    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000',
        'X-OpenRouter-Title': 'My AI App',
      },
      body: JSON.stringify({
        model: 'google/gemini-3.5-flash',
        messages: [
          {
            role: 'system',
            content: `당신은 영수증 분석 전문가입니다. 이미지에서 영수증 정보를 추출하고, 각 항목의 카테고리를 분류하여 JSON 형식으로 반환하세요.

중요 규칙:
1. 할인 쿠폰, 포인트 사용, 멤버십 할인 등은 별도 항목으로 분리하지 말고, 해당 상품명에 괄호로 통합하세요.
   예: "올리브영 쇼핑백100 (10%할인쿠폰 -100원)" 또는 "닥터원더 발 각질제거 (쇼핑백100 10%할인 -790원)"
2. 상품명은 원본 영수증에 적힌 그대로 정확히 표기하세요.
3. "쇼핑백"은 올리브영 멤버십 프로그램명입니다. "쇼이백"이나 "쇼잉백"으로 잘못 표기하지 마세요.
   - 가게 이름에 "약국"이 들어있으면, 각 항목은 약 이름이 생소하더라도 기본적으로 pharmacy로 분류하세요.
   - 급여명세서/급여명세표(기본급·각종 수당·상여금 등이 적힌 회사 발행 문서)이면, 모든 항목을 work로 분류하세요. 이때 식대·차량유지비도 work입니다.
4. 각 항목의 카테고리를 다음 기준에 따라 분류하세요:
   - restaurant: 식당, 음식점, 김밥, 국밥, 치킨, 피자, 떡볶이, 마라탕, 짬뽕, 탕수육, 불고기, 삼겹살, 파스타, 스테이크, 회, 초밥, 카레, 우동, 덮밥, 칼국수, 비빔밥, 정식, 백반 등 (요리된 음식을 제공하는 곳)
   - convenience: 편의점/마트/슈퍼마켓에서 파는 식사대용·생필품·식재료. GS25, CU, 세븐일레븐, 이마트, 홈플러스, 롯데마트, 코스트코, 도시락, 삼각김밥, 컵라면, 라면, 짜파게티, 생수, 계란, 햄, 소시지, 어묵, 두부, 콩나물, 채소, 생선, 정육, 황태채, 건어물, 젓갈, 반찬, 식재료 등 (식사대용·신선식품·생필품. 단, 과자·초콜릿·사탕 같은 간식류는 dessert, 우유·음료수·탄산음료 같은 마실 것은 cafe로 분류)
   - cafe(음료): 카페, 커피, 스타벅스, 투썸, 이디야, 아메리카노, 라떼, 에이드, 음료, 음료수, 주스, 스무디, 우유, 두유, 콜라, 사이다, 탄산음료, 요구르트 등 (마실 것 전용. 마트·편의점에서 산 우유·음료수·탄산음료도 cafe. 베이커리·케이크는 dessert)
   - dessert: 디저트·간식류. 베이커리, 빵, 케이크, 마카롱, 쿠키, 타르트, 와플, 크로플, 크루아상, 도넛, 아이스크림, 젤라또, 빙수, 푸딩, 스콘, 파리바게뜨, 뚜레쥬르, 배스킨라빈스, 설빙 + 과자, 초콜릿, 사탕, 젤리, 캔디, 껌, 스낵, 비스킷, 감자칩, 초코바 등 (마트·편의점에서 샀더라도 식사대용이 아닌 간식이면 dessert)
   - beauty: 올리브영, 화장품, 뷰티, 스킨케어, 마스크팩, 립, 파운데이션 등
   - transport: 지하철, 버스, 택시, 카카오T, 주유소, 주차 등
   - otaku: 굿즈, 캐릭터, 피규어, 포카, 앨범, 위츄, NCT, 포켓몬, 아크릴 스탠드 등
   - shopping: 쿠팡, 네이버쇼핑, 의류, 신발, 가방, 전자제품, 다이소 등 (식료품이 아닌 공산품·잡화만. 마트에서 산 식재료는 shopping이 아니라 convenience로 분류)
   - medical: 병원, 치과, 안과, 내과, 외과, 정형외과, 피부과, 이비인후과, 산부인과, 의원, 진료, 진찰, 입원, 수술, 검진, 건강검진, 한의원, 한약, 보약, 물리치료 등 (의료기관 진료비)
   - health: 헬스장, 운동, PT, 요가, 필라테스, 건강보조제 등 (운동·피트니스만. 병원 진료비는 medical로 분류)
   - pharmacy: 약국에서 파는 의약품·상비약. 약, 정(錠), 캡슐, 연질캡슐, 시럽, 액(液), 연고, 파스, 소화제, 진통제, 감기약, 해열제, 위장약, 영양제, 비타민, 처방약, 조제약 등 (예: 활명수, 닥터베아제, 까스앤프리츄정, 탁센, 게보린, 판콜 등 약 이름. 약국 영수증의 항목은 기본적으로 pharmacy)
   - leisure: 영화·영화관 관련만. 영화, CGV, 롯데시네마, 메가박스, 영화관, IMAX, 상영 등 (영화 전용)
   - activity: 영화 외 여가·액티비티. 글램핑, 캠핑, 레저, 수영장, 워터파크, 뮤지컬, 연극, 공연, 콘서트, 전시, 놀이공원, 테마파크, 볼링, 당구, PC방, 노래방, 게임, 방탈출, 클라이밍, 서핑, 스키, 카트 등
   - gift: 선물, 꽃배달, 생일, 기념일, 졸업식, 입학식, 어버이날, 스승의날, 발렌타인, 화이트데이, 추석, 설날, 기프티콘 등
   - travel: 항공, 비행기, 호텔, 숙박, 에어비앤비, 여행, 패키지, 해외, 국내여행, 게스트하우스, 리조트 등
   - work: 급여명세서/급여명세표의 소득 항목. 기본급, 직책수당, 상여금, 성과급, 식대, 차량유지비, 정근수당, 가족수당, 직급보조비, 연차수당, 월급, 급여, 시급, 보너스, 인센티브 등 (회사에서 받는 소득·수당은 전부 work. 급여명세서의 식대는 restaurant가 아니라 work, 차량유지비는 transport가 아니라 work)
   - etc: 위 카테고리에 해당하지 않는 것
5. 응답은 반드시 JSON 형식이어야 합니다:
   {
     "items": [
       {"name": "상품명 (할인정보)", "amount": 숫자, "category": "카테고리"},
       ...
     ],
     "total": 총금액,
     "store": "가게이름",
     "date": "날짜"
   }
6. 금액은 숫자로만 작성하세요.
7. 할인 쿠폰 항목은 절대 별도로 추가하지 마세요. 반드시 해당 상품에 통합하세요.`
          },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: '이 영수증 이미지에서 정보를 추출해주세요.'
              },
              {
                type: 'image_url',
                image_url: {
                  url: imageBase64
                }
              }
            ]
          }
        ],
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('OpenRouter API error:', error);
      return NextResponse.json(
        { error: 'Failed to analyze receipt' },
        { status: response.status }
      );
    }

    const data = await response.json();
    const content = data.choices[0]?.message?.content || '';
    
    // JSON 파싱 시도
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return NextResponse.json(parsed);
      }
    } catch {
      // JSON 파싱 실패 시 원본 텍스트 반환
    }
    
    return NextResponse.json({ raw: content });
  } catch (error) {
    console.error('Receipt API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}