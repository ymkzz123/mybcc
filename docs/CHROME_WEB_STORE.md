# Chrome 웹스토어 게시 가이드

이 문서는 **게시자**를 위한 절차입니다. 사용자는 게시 후 받은 스토어 링크에서 설치하고 [README](../README.md)에 따라 Discord를 연결하면 됩니다. 기존 보호자·학교·조직의 확장 설치 정책은 그대로 적용됩니다.

## 1. 제출 자료 준비

| 대시보드 항목 | 이 저장소에서 사용할 파일 |
| --- | --- |
| 패키지 | [mybcc-1.0.0.zip](../dist/mybcc-1.0.0.zip) |
| 스토어 아이콘 | [128.png](../chrome-mv3/icon/128.png) |
| 스크린샷 | [settings.png](settings.png) · 1280 × 800 · 예시 채널을 등록한 실제 설정 UI |
| 개인정보처리방침 | [PRIVACY.md](../PRIVACY.md) |

**GitHub에서 패키지 링크를 열고 Download raw file로 ZIP 파일 자체를 받으세요.** 저장소 전체를 내려받는 Code → Download ZIP에는 Firefox 파일, 테스트와 상위 폴더가 들어 있어 업로드에 사용할 수 없습니다.

제출할 파일은 루트에 `manifest.json`이 있으며 실행 파일 13개만 들어 있습니다. 소스가 바뀌었다면 아래 명령으로 패키지를 다시 만들고 결과물을 함께 커밋하세요.

```powershell
node --test tests/core.test.mjs
python scripts/package.py
```

저장소 루트에서 Node.js 22.12 이상과 Python 3.10 이상으로 실행합니다. 빌드에는 외부 패키지가 필요 없습니다. `dist/mybcc-<manifest 버전>.zip`이 생성됩니다. 스크립트는 허용한 파일만 담고 아이콘 크기, ZIP 무결성, manifest 내용을 검사합니다.

선택 사항으로 데스크톱 Chrome과 Playwright를 이용해 모의 테스트를 실행할 수 있습니다. 개발용 의존성은 ZIP에 포함되지 않습니다.

```powershell
npm install --no-save --package-lock=false playwright
node tests/browser.cjs
```

테스트는 임시 페이지에서 Chrome 확장 API, 채점표와 Discord 응답을 대체합니다. 배포 전에는 게시 권한이 있는 테스트 환경에서 실제 확장으로 아래 항목도 확인하세요.

- [ ] 별도 테스트 채널의 웹훅을 등록하고 **테스트**를 눌러 메시지 한 건을 확인합니다.
- [ ] 본인 채점 현황에서 최신 정답을 전송하고 언어·시간·링크가 일치하는지 확인합니다. 팝업을 닫았다 열어 지난 결과를 확인합니다.
- [ ] 재스캔, 오답, 채점 중, 타인만 있는 목록, 잘못된 탭, 비활성 채널에서는 메시지가 오지 않아야 합니다.
- [ ] 난이도 범위를 좁힌 뒤 미확인 난이도를 차단하는지, 수동으로 범위 안의 난이도를 선택하면 전송되는지 확인합니다.
- [ ] 테스트 웹훅을 Discord에서 삭제합니다. ZIP과 스크린샷에 실제 주소·토큰·계정 정보가 없는지 확인합니다.

## 2. 개발자 계정 등록과 업로드

1. [Chrome Web Store 개발자 대시보드](https://chrome.google.com/webstore/devconsole)에 게시자 계정으로 로그인합니다. 최초 등록 시 개발자 약관, 일회성 등록비 결제, 연락 이메일 확인과 계정 정보 입력을 진행합니다. 게시와 업데이트 전 Google 계정의 2단계 인증을 켜야 합니다.
2. PR을 병합하고 공개 저장소의 [개인정보처리방침](https://github.com/ymkzz123/mybcc/blob/main/PRIVACY.md)이 로그인 없이 열리는지 확인하세요. 정책 문구와 실제 데이터 처리가 일치해야 합니다.
3. **새 항목 추가(Add new item) → 파일 선택(Choose file)** 에서 위 패키지를 선택하고 **업로드(Upload)** 합니다. 패키지 탭에서 확장 이름, 버전과 권한을 확인하세요.
4. 업로드 오류가 나면 ZIP을 열어 최상단에 manifest가 있는지, JSON 형식과 파일명이 맞는지 확인하세요. 이름·요약·버전은 소스의 manifest를 수정하고 다시 빌드해야 합니다.

## 3. 스토어 등록정보

- 기본 언어는 한국어로 설정하고, 개발자 도구 등 실제 용도에 맞는 카테고리를 선택합니다.
- 스토어 아이콘과 스크린샷을 위 표에서 각각 받습니다. 스크린샷은 1280 × 800 또는 640 × 400으로 1~5장을 올립니다. 작은 홍보 타일(440 × 280)과 대형 홍보 타일(1400 × 560)은 선택 사항입니다.
- 지원 URL로 `https://github.com/ymkzz123/mybcc/issues`를 사용하려면 이슈 기능이 열려 있는지 먼저 확인하세요. 게시자가 관리하는 지원 이메일을 등록합니다.

### 상세 설명 예시

> 백준 또는 DOJ 채점 현황에서 내 최신 정답을 Discord 스터디 채널에 공유하세요. 별도의 봇 서버 없이 Discord 웹훅을 등록하고, 채점 현황에서 Scan BOJ 또는 Scan DOJ를 누르면 됩니다.
>
> 현재 표에 표시된 내 최신 제출 한 건만 확인합니다. 채널별로 난이도 범위와 활성 상태를 정하고 최근 전송 기록을 기준으로 중복 알림을 줄일 수 있습니다. 난이도 배지가 없으면 팝업에서 직접 지정할 수 있습니다.
>
> 전송 시 제출자 아이디, 문제 정보, 난이도, 제출 링크, 표시된 언어와 실행 통계가 선택한 Discord 채널에 공유됩니다. 코드 본문을 수집하지 않습니다. 웹훅을 직접 생성하거나 관리자로부터 전용 주소를 받아야 합니다. 백준, solved.ac, Discord의 공식 제품이 아닙니다.

## 4. 개인정보 보호 탭

**단일 목적** 입력 예시

> 사용자가 채점 현황에서 직접 요청한 본인의 최신 정답 기록을 지정한 Discord 웹훅으로 전달합니다.

| 권한 | 권한 사용 이유 입력 예시 |
| --- | --- |
| `activeTab` | 사용자가 확장 아이콘을 누른 현재 탭에서 지원하는 채점 현황인지 확인하고 일시적으로 접근합니다. |
| `scripting` | 스캔 버튼을 눌렀을 때만 패키지 안의 판독 함수를 실행해 표에서 제출자와 최신 제출의 결과 및 성능을 읽습니다. |
| `storage` | 사용자가 등록한 웹훅, 아이디, 필터, 최근 성공 전송 100건 및 마지막 결과를 Chrome 프로필에 로컬 저장합니다. |
| `https://discord.com/*` | 설정한 Discord 웹훅에 테스트 메시지와 정답 알림을 HTTPS로 보냅니다. 코드에서 webhook 실행 경로만 허용합니다. |

- **원격 코드**는 사용하지 않습니다. 실행 스크립트가 모두 패키지에 들어 있고 Discord 응답은 실행하지 않습니다.
- **데이터 사용**에서 웹훅 인증 정보(URL 안의 토큰), 개인 식별 정보(아이디·표시 이름), 웹사이트 콘텐츠(채점표)와 웹 탐색 정보(활성 탭 URL 확인 및 문제·제출 링크)를 현재 양식의 정의에 맞게 신고하세요. 로컬 처리도 포함합니다. Discord로 정보를 전송하므로 수집·사용이 전혀 없다고 표시하면 안 됩니다.
- **개인정보처리방침 URL**에 병합 후 공개 주소 `https://github.com/ymkzz123/mybcc/blob/main/PRIVACY.md`를 입력합니다. 제한적 사용, 판매 및 제3자 제공 관련 확인 항목은 실제 동작과 일치하는지 검토 후 인증하세요.

## 5. 배포 범위와 심사

**배포(Distribution)** 에서 실제 배포할 지역과 공개 범위를 선택합니다. 검색 가능한 공개 배포는 Public, 링크를 가진 사용자에게 먼저 제공하려면 Unlisted를 검토하세요. 미등록 공개도 심사 및 계정별 설치 정책을 따릅니다.

**테스트 안내(Test instructions)** 예시

> Open the extension settings. Create a disposable Discord incoming webhook in a private text channel you control. Enter a label and the webhook URL, keep the default range and Unrated enabled, save, and select 테스트 to send a single test message. Enter your own BOJ handle under 내 제출 설정 and save. Open https://www.acmicpc.net/status and filter by that handle. With an accepted submission as the newest visible submission for the account, click Scan BOJ in the popup. Verify one embed in Discord. Repeat the scan to verify duplicate suppression. Non-accepted latest submissions must not trigger a post. No solved.ac credentials are needed. Delete the test webhook afterwards.

심사자가 기능을 확인하기 위한 별도 접근 정보가 필요하면 심사 전용 테스트 환경을 제공하세요. 개인 계정 비밀번호, 운영 웹훅이나 토큰을 공개 설명·이슈·ZIP에 적지 마세요.

1. 각 탭을 저장하고 누락 항목을 해결한 뒤 **심사 제출(Submit for Review)** 을 누릅니다.
2. 승인 직후 자동 게시 또는 승인 후 직접 게시 중 하나를 선택합니다. 직접 게시를 선택했다면 승인 후 대시보드에서 게시를 완료합니다.
3. 공개된 상세 페이지의 실제 URL을 README 상단과 설치 단계에 넣습니다. 사용자 계정에서 설치와 테스트를 다시 확인합니다.
4. 업데이트할 때는 `chrome-mv3/manifest.json` 버전과 `package.json` 버전을 올리고 빌드·테스트한 뒤 기존 항목의 패키지 탭에서 새 ZIP을 업로드합니다. 버전이 바뀌면 문서의 파일 링크도 수정하세요.

## 공식 문서

[개발자 등록](https://developer.chrome.com/docs/webstore/register) · [2단계 인증](https://developer.chrome.com/docs/webstore/program-policies/two-step-verification) · [패키지 준비](https://developer.chrome.com/docs/webstore/prepare) · [게시 절차](https://developer.chrome.com/docs/webstore/publish) · [등록정보](https://developer.chrome.com/docs/webstore/cws-dashboard-listing) · [이미지 규격](https://developer.chrome.com/docs/webstore/images) · [개인정보 입력](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) · [사용자 데이터 FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) · [Discord 웹훅 API](https://docs.discord.com/developers/resources/webhook)
