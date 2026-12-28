# 세부아노어 회화 카드

세부아노어(비사야어) 회화 146장, 단어 210장과 여행 팁을 카드로 보는 앱입니다. 한 번 열면 오프라인에서도 쓸 수 있습니다.

**앱 열기: https://nukuyu21tm-sys.github.io/cebu-phrase-cards/**

## 휴대폰에 설치하기

인터넷이 될 때 한 번만 하면 됩니다.

- 아이폰: Safari로 주소를 열고 공유 → 홈 화면에 추가
- 안드로이드: Chrome으로 주소를 열고 메뉴(⋮) → 홈 화면에 추가

홈 화면 아이콘으로 한 번 연 다음, 비행기 모드에서도 열리는지 확인하세요.

## 내용 고치기

단기선교 사역 표현(소개·인사, 복음·기도, 태권도, 어린이, 아플 때)은 원어민 검수 전 초안입니다. 검수가 끝난 분류는 `src/data.json`에서 `"draft": true`를 지우면 앱의 안내 문구가 사라집니다.

회화와 단어는 `src/data.json`, 화면은 `src/index.html`에 있습니다. 고친 뒤 아래를 실행하면 루트의 `index.html`과 `sw.js`가 다시 만들어집니다.

```
pip install fonttools brotli
python3 build.py
```

글꼴: Do Hyeon, Figtree (SIL Open Font License, `src/fonts/`)
