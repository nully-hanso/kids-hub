# 우리집 놀이터 — 스타일 가이드 (초안 v1)

`frontend-design` 스킬 절차대로 만들었어요: ① 주제 정하기 → ② 색·글자·레이아웃·원칙 계획 → ③ 흔한 기본값인지 검토하고 고치기 → ④ 그다음에 시안·코드.
Flow 시안을 고르면 이 문서를 시안에 맞춰 v2로 고쳐요.

## 1. 주제

- **무엇**: 6살 아이가 iPad에서 하루 40분 놀이를 고르는 입구. 체스·지구본·미로·아침 방송·극장(나중에 리듬게임)이 들어 있어요.
- **누가**: 아이(글자는 조금 읽음, 몬스터트럭·레고·요리를 좋아함). 엄마 아빠는 열쇠로만 들어와요.
- **할 일**: ① 추천 3개(이어하기·자주·오랜만) 중 하나를 고르게 하기 ② 오늘 남은 시간을 숫자 없이 보이기 ③ 쉬기와 마무리를 싸움 없이 받아들이게 하기.

## 2. 큰 생각: "레고 마을"

입구 화면 전체가 **레고 바닥판 위의 작은 마을**이에요.

- 앱 하나 = **건물 하나**
  - 체스: 기사 깃발이 꽂힌 성
  - 지구본: 둥근 지붕의 천문대
  - 미로: 울타리 미로 정원
  - 아침 방송: 안테나가 달린 방송국
  - 극장: 커튼과 간판이 있는 영화관
  - 리듬게임은 나중에 음악당 하나만 더 세우면 돼요.
- 마을 위쪽을 가로지르는 **길**이 오늘의 시간이에요. 몬스터트럭이 논 만큼 달려가요.
  - 🏁 출발 → **공원**(20분, 쉼터) → **도서관**(40분, 마지막 이야기)
- 추천 3개는 앞줄에 **크게 세운 건물 3채**예요. 나머지 건물은 뒷줄에 작게 서 있어요. 건물마다 그림이 하나뿐이라, 추천이 바뀌면 크기와 자리만 바꿔요.

## 3. 색

체스 앱의 하늘색과 글자색을 이어받아서, 앱을 오가도 같은 집처럼 느껴지게 해요.

| 이름 | 값 | 쓰는 곳 |
|---|---|---|
| 하늘 | `#8FD3F4` | 바탕 (체스 `#85D1F2`와 거의 같음) |
| 바닥판 초록 | `#6CBF4B` | 레고 바닥판, 마을 땅 |
| 아스팔트 | `#4B5260` | 길, 차선은 노랑 |
| 레고 노랑 | `#FFCD3C` | 차선, 간판, 주 버튼 블록 |
| 트럭 빨강 | `#E5483B` | 몬스터트럭, 이어하기 표시 |
| 남색 | `#2F3A53` | 글자 (체스와 같음) |

글자는 흰 바닥이나 노랑 간판 위에만 놓아요. 하늘 위에 글자를 직접 놓지 않아요.

## 4. 글자

- **Jua 한 가지만 써요.** 다른 앱들과 같아서 아이에게 익숙해요.
- 크기 단계는 세 가지예요.
  - 건물 간판: 34px
  - 버튼 블록: 26px
  - 작은 안내: 19px
- 글자는 **간판과 블록 위에만** 놓아요. 한 줄에 열두 글자를 넘기지 않아요.

## 5. 레이아웃 (iPad 가로)

```
┌──────────────────────────────────────────────────────┐
│  하늘                                          🔑(작게) │
│  🏁 ════🚚════════ 🌳공원 ════════════ 📚도서관        │  ← 길 (화면 위 1/4)
│                                                        │
│   [ 큰 건물 ]      [ 큰 건물 ]      [ 큰 건물 ]        │  ← 추천 3채
│   ▶이어하기 간판    ★자주 간판      🌱오랜만 간판      │
│                                                        │
│  ▁▁ 작은 건물  작은 건물 ▁▁ (레고 바닥판 가장자리)      │  ← 다른 놀이
└──────────────────────────────────────────────────────┘
```

- 정렬: 길은 화면 너비 끝까지, 건물은 바닥판 위에 고르게 세워요. 가운데 정렬은 간판 글자에만 써요.
- 세로 화면에서는 길이 위에 그대로 있고, 큰 건물 3채가 2+1로 나뉘어 서요.

## 6. 상태마다 바뀌는 마을

화면에 상자 창을 띄우지 않아요. 마을이 바뀌어요.

| 상태 | 마을 |
|---|---|
| 평소 | 낮 하늘, 건물 문이 열려 있음 |
| 20분 | 트럭이 공원 앞에 서요. 공원 옆 큰 간판에 "잠깐 쉬어 갈까?"가 뜨고, 아래에 레고 블록 버튼 두 개가 놓여요: [바로 쉬기] [마무리하고 쉬기]. 그 밑에 "🔖 하던 건 다음에 이어서 할 수 있어" |
| 쉬는 중 | 건물 문에 셔터가 내려와요. 공원 시계탑이 남은 시간을 보여 줘요 |
| 40분 | 노을 하늘. 트럭이 도서관 앞에 서고, 도서관 창문에 오늘의 이야기 영상 그림이 보여요 |
| 끝 | 밤하늘, 불 켜진 창문, "내일 또 만나" 간판 |

## 7. 원칙

1. **상자 금지.** 누를 수 있는 것은 모두 마을 안의 물건이에요: 건물, 간판, 레고 블록, 트럭. 흰 카드, 테두리 상자, 이모지 아이콘은 쓰지 않아요.
2. **용기는 한 곳에만.** 마을과 길이 주인공이에요. 그 밖의 것(간판 글자, 열쇠 버튼)은 조용하게 둬요.
3. **눌리는 느낌.** 레고 블록 버튼은 누르면 턱(아랫면)이 줄며 쏙 들어가요. 건물은 누르면 살짝 눌렸다가 문이 열려요.
4. **움직임은 하나만.** 처음 열 때 트럭이 오늘 온 데까지 달려와요. 그 밖의 장식 움직임은 없어요. 움직임 줄이기 설정을 켜면 그것도 멈춰요.
5. **그림은 모두 Flow에서.** 같은 카툰 레고 스타일로, 굵고 부드러운 외곽선을 써요. 앱 아이콘 그림은 건물 간판이나 깃발에 작게만 넣어요.

## 8. 검토: 흔한 기본값과 비교해서 고친 점

| 처음 생각 | 문제 | 고친 것 |
|---|---|---|
| 흰 둥근 카드 3장 + 같은 그림자 | 스킬이 경고한 "SaaS 카드 묶음" 그대로임 (지난 초안이 이랬음) | 카드 대신 건물. 추천은 크기와 자리로 구별 |
| 이모지 🌳📖💧🔑 | 기본 아이콘이라 어느 앱에나 나옴 | Flow로 그린 공원·도서관·시계탑. 이모지는 0개 |
| 가운데 뜨는 모달 창 | 상자이고 마을을 가림 | 간판과 블록 버튼이 마을 안에 놓임 |
| 진행 막대 | 숫자를 읽어야 이해됨 | 트럭과 하늘색 변화로 보여 줌 |
| 각 앱 색을 그대로 카드 바탕으로 씀 | 다섯 색이 부딪혀 산만함 | 마을 한 가지 팔레트로 칠하고, 앱 개성은 건물 모양으로 살림 |

## 9. Flow 시안 프롬프트

모델은 Nano Banana 3를 쓰고, 가로 4:3으로 받아요. 한글은 이미지 모델이 틀리게 그리므로 간판은 비워 두라고 해요(글자는 앱이 Jua로 넣어요).
참고 이미지는 체스 앱 시안 `chess-trainer/design/iPad_chess_match_game_UI_f4af84ed.png`을 넣어 같은 집안 느낌을 맞춰요.

### 시안 A: 낮, 평소 화면

```
iPad landscape game home screen, 4:3, flat screenshot, no device frame.
A cheerful cartoon toy town built on a green LEGO-style baseplate with visible round studs, under a clear light-blue sky.
Across the upper quarter runs one winding asphalt road with a dashed yellow center line, from a checkered start flag on the left, past a small park with a round tree and a clock tower in the middle, to a cozy little library building on the far right. A small red monster truck with huge black wheels drives on the road about one third of the way along.
In the foreground stand three large toy buildings side by side, evenly spaced, each with a blank yellow hanging sign board under it: a small castle with a flag showing a chess knight, a round observatory with a dome and a telescope, and a hedge maze garden with a little gate.
Along the bottom edge, two smaller buildings stand in a row: a TV broadcasting station with a tall antenna, and a small movie theater with red curtains and a marquee.
Style: chunky rounded cartoon game art, thick soft dark-navy outlines, bright clean colors, glossy plastic toy look, soft shadows, cute and inviting for a 6-year-old boy, no text anywhere, all sign boards left blank.
```

### 시안 B: 20분 쉬는 시간 화면

```
Same toy town iPad landscape screen, same style and layout.
The red monster truck is parked next to the park in the middle of the road. Beside the park stands a big blank yellow billboard sign, and below it lie two large toy building bricks as buttons, one green and one light blue, each with round studs on top and blank faces.
The three foreground buildings have their doors closed with small striped shutters, colors slightly calmer.
No text anywhere, all signs and bricks blank.
```

### 시안 C: 40분, 노을

```
Same toy town iPad landscape screen, same style and layout, at golden sunset.
Warm orange and pink sky, the red monster truck has arrived at the library at the right end of the road, the library windows glow warmly and one big window shows a blank picture frame.
Buildings in the foreground are quiet with doors closed. Cozy, calm, end-of-day mood.
No text anywhere.
```

### 고를 때 볼 점

- 6살 아이 눈에 길과 트럭이 먼저 들어오는가
- 큰 건물 3채가 "눌러 볼 곳"으로 보이고, 뒷줄 작은 건물과 구별되는가
- 간판에 한글 열두 글자가 들어갈 자리가 있는가
- 체스 앱과 한집안처럼 보이는가
