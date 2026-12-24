# 냉장고 파먹기 · AI 레시피 추천과 식재료 관리

FastAPI 서버가 HTML, CSS, JavaScript 화면과 API를 함께 제공합니다. Supabase에 재료, 레시피, 대화를 저장합니다. 별도의 프론트엔드 설치 과정은 없습니다.

## 내 컴퓨터에서 실행하기

이미 설치와 `.env` 설정을 마쳤다면 **3단계**부터 시작하세요.

### 1. Python 환경 준비

Python 3.12를 설치한 뒤 VS Code에서 이 프로젝트 폴더를 엽니다. PowerShell 터미널에서 `README.md`와 `requirements.txt`가 보이는 위치에서 실행하세요. 이미 `.venv` 폴더가 있다면 첫 줄은 건너뜁니다.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

### 2. 연결 설정

아래 명령은 기존 `.env`가 없을 때만 [설정 양식](.env.example)을 복사합니다.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

프로젝트 최상위의 `.env`를 열고 필요한 값을 입력합니다.

| 변수 | 입력할 값 | 사용하는 기능 |
| --- | --- | --- |
| `SUPABASE_URL` | 사용할 Supabase 프로젝트 URL | 식재료, 레시피, 대화 기록 |
| `SUPABASE_KEY` | 같은 프로젝트의 서버용 API 키 | 데이터베이스 읽기와 쓰기 |
| `GEMINI_API_KEY` | Gemini API 키 | AI 답변 생성 |
| `GEMINI_MODEL` | 해당 키로 사용할 수 있는 Gemini 모델 ID | AI 모델 선택 |

실제 키는 서버의 `.env`에만 보관하세요. README, 브라우저 코드, 화면 캡처에 키를 넣지 마세요. 설정을 바꾼 뒤에는 서버를 다시 시작합니다.

### 3. 서버 시작

```powershell
.\.venv\Scripts\python.exe -m uvicorn src.app.main:app --reload --host 127.0.0.1 --port 8000
```

터미널을 켜 둔 채 [냉장고 홈](http://127.0.0.1:8000/)을 엽니다. 서버를 종료하려면 터미널에서 **Ctrl+C**를 누릅니다.

## 터미널에서 레시피 추천받기

1~2단계를 마쳤다면 웹 서버를 켜지 않고 프로젝트 폴더에서 실행할 수 있습니다.

```powershell
.\.venv\Scripts\python.exe -m src.test.app
```

1. 재료에 `달걀 2개, 밥 1공기`를 입력하고 Enter를 누릅니다.
2. 요청 사항에 `10분 안에`를 입력하거나 Enter로 건너뜁니다.
3. 추천을 읽고 `y`를 입력하면 웹 보관함과 같은 Supabase `recipes` 테이블에 저장합니다. Enter만 누르면 저장하지 않습니다.
4. 다른 재료를 입력해 다시 추천받거나 재료 입력란에 `0`을 입력해 종료합니다.

추천에는 인터넷과 AI 설정이 필요합니다. 터미널에서는 직접 입력한 재료와 요청만 AI에 보내며 냉장고 목록이나 대화 기록은 변경하지 않습니다.

## 웹 앱 사용 순서

1. [식재료 관리](http://127.0.0.1:8000/ui/items)에서 재료명과 수량, 유통기한을 입력합니다. 수량은 `2개`, `반 팩`처럼 입력하세요. 재료명만 필수입니다.
2. 한국 날짜 기준 1~3일 남으면 주황색 임박, 당일은 빨간색 D-Day, 지난 날짜는 빨간색 만료로 표시됩니다. 날짜가 없으면 배지가 없습니다.
3. **장보기 리스트 생성**을 누르면 Gemini가 현재 재료 전체를 참고해 부족한 재료와 구입 목록을 제안합니다.
4. [AI 셰프](http://127.0.0.1:8000/ui/chat)에서 “달걀 2개로 무엇을 만들까요?”처럼 질문합니다. 답변 아래 **레시피로 저장**을 눌러 제목과 재료, 조리법을 편집할 수 있습니다.
5. [레시피 보관함](http://127.0.0.1:8000/ui/board)에서 제목을 누르면 상세 내용과 수정·삭제 버튼이 표시됩니다.

기본 AI는 Gemini입니다. 셰프 대화만 OpenAI로 전환하려면 `.env`에 `CHEF_PROVIDER=openai`, `OPENAI_API_KEY`, `OPENAI_MODEL`을 설정하고 재시작합니다. 장보기에는 항상 Gemini 설정이 필요합니다.

## Supabase 및 API 테스트

[서버 상태](http://127.0.0.1:8000/health)는 FastAPI의 실행 여부만 보여 줍니다. [Swagger](http://127.0.0.1:8000/docs)에서 아래 GET 요청을 펼치고 **Try it out → Execute**를 눌러 각 테이블의 연결을 확인하세요.

| 테이블 | 목록 조회 및 등록 | 단건 조회·수정·삭제 |
| --- | --- | --- |
| `ingredients` | GET, POST `/item/` | GET, PUT, DELETE `/item/{item_id}` |
| `recipes` | GET, POST `/board/` | GET, PUT, DELETE `/board/{recipe_id}` |
| `recipe_chat` | GET, POST `/aichat/` | 대화는 질문과 답변을 한 번에 저장 |

식재료 목록은 `today`와 `items`를 반환합니다. 빈 목록도 HTTP 200이면 조회에 성공한 것입니다. POST로 생성한 항목의 `id`를 단건 요청에 사용하세요. PUT은 전체 필드를 교체합니다. POST `/item/shopping`은 본문 없이 호출합니다.

- 현재 프로젝트는 이미 생성한 세 테이블을 사용합니다. 기존 `sql/schema.sql`은 이전 쇼핑몰용입니다.
- 403이면 Supabase 접근 권한을, 503이면 서버 설정과 테이블·컬럼 이름을 확인하세요.
- AI 요청은 외부 모델을 호출하며 비용이 발생할 수 있습니다. 셰프에게는 재료 전체와 최근 대화 최대 12건, 현재 질문을 보냅니다.
- 개인용 로컬 앱입니다. 로그인과 사용자별 분리가 없어 같은 서버의 모든 사용자가 대화와 데이터를 공유합니다. 외부에 공개하기 전에 접근 제어를 추가하세요.

### 선택 사항 · 카카오맵
식재료 관리에서 장볼 곳 찾기를 열고 동네와 매장 종류를 선택하면 키 없이 카카오맵 검색 링크를 사용할 수 있습니다.
앱 안에서 지도를 보려면 카카오 개발자 콘솔에서 카카오맵을 활성화하고 JavaScript 키의 웹 도메인에 실제 접속 주소(예시 http://127.0.0.1:8000)를 등록하세요.
프로젝트 .env에 KAKAO_MAP_JS_KEY 값으로 브라우저 공개용 JavaScript 키만 지정하고 서버를 재시작하세요.
종류와 보관 장소는 현재 브라우저와 접속 주소별로 저장됩니다. 차트는 등록 건수를 기준으로 합니다.
