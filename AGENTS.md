# AGENTS.md

## Goal

이 프로젝트의 목표는 **CLI 기반 AI 에이전트를 VS Code Extension 안에서 안정적으로 실행하고 관찰할 수 있는 looper형 확장**을 만드는 것이다.

구현 방향은 `EasyAIBasedTradingProgram/apps/vscode-extension`의 looper 패턴을 참고하되, 이 프로젝트 목적에 맞게 일반화한다.

확인된 참고 경로:

- `https://github.com/Longseabear/EasyAIBasedTradingProgram`
- `apps/vscode-extension`
- CLI 연동 핵심 파일:
  - `src/services/codexCliService.js`
  - `src/services/codexRunnerService.js`
  - `src/extension.js`

위 저장소는 현재 접근 가능하며, `apps/vscode-extension` 경로도 확인했다.

## Product Summary

확장은 다음을 제공해야 한다.

- 사용자가 VS Code 안에서 CLI 기반 에이전트를 실행할 수 있어야 한다.
- 에이전트가 어떤 명령으로 실행되는지 명확히 보여야 한다.
- 에이전트의 실행 상태, 로그, 에러, 완료 여부를 UI에서 확인할 수 있어야 한다.
- 반복 실행(loop) 또는 예약 실행이 가능해야 한다.
- 향후 여러 CLI 에이전트를 바꿔 끼울 수 있는 구조여야 한다.

## Core Principles

- 우선순위는 **동작의 명확성 > 화려한 UI > 추상화**다.
- CLI 에이전트는 블랙박스로 취급하지 말고, 실행 명령, 인자, 작업 디렉터리, 환경 변수를 추적 가능하게 만든다.
- 서버가 정말 필요할 때만 둔다.
- 서버가 필요하면 **Fastify**를 우선 사용한다.
- UI는 검증된 라이브러리가 있으면 사용하고, 없으면 과하게 의존하지 말고 직접 구현한다.
- 기본 VS Code 아이콘이나 흔한 기본 배지에 의존하지 말고, 식별 가능한 커스텀 아이콘을 반드시 둔다.

## Scope

이 프로젝트에서 우선 구현할 범위:

- VS Code extension 엔트리포인트
- sidebar 또는 webview 기반 looper UI
- CLI 에이전트 실행 서비스
- loop 스케줄링 서비스
- 로그/상태 관리
- 커스텀 아이콘 리소스
- 최소 설정값 관리

초기 단계에서 과도하게 확장하지 않을 범위:

- 복잡한 멀티 유저 서버
- 원격 큐 시스템
- 브라우저용 별도 프론트엔드
- 불필요한 DB 도입

## Required User Experience

반드시 가능한 사용자 흐름:

1. 사용자가 VS Code에서 extension view를 연다.
2. 등록된 CLI 에이전트 preset 또는 직접 입력한 명령을 선택한다.
3. 실행 전 최종 커맨드 문자열, 인자 배열, cwd를 확인한다.
4. 실행 버튼으로 에이전트를 시작한다.
5. stdout/stderr/event 로그를 실시간으로 본다.
6. 현재 상태를 확인한다.
   - idle
   - starting
   - running
   - stopping
   - success
   - failed
7. 필요하면 중단한다.
8. loop 모드면 다음 실행 예정 시각을 확인한다.

## CLI Command Intake Rules

이 프로젝트에서 가장 중요하게 다룰 부분은 **CLI 기반 에이전트 명령어를 어떻게 받을지**다.

허용 방식은 아래 순서를 따른다.

1. **Preset 기반 실행**
   - 가장 권장되는 방식
   - extension 설정 파일 또는 JSON preset에서 명령 정의
   - 예:
     - executable
     - args
     - cwd
     - env whitelist
     - displayName

2. **Structured form 입력**
   - 사용자가 `command`, `args`, `cwd`를 각각 나눠서 입력
   - 문자열 하나를 그대로 shell에 던지는 방식보다 안전하다

3. **Raw command 입력**
   - 꼭 필요할 때만 허용
   - shell 파싱 이슈와 quoting 문제를 동반하므로 기본값으로 두지 않는다
   - raw 입력을 받더라도 내부에서는 가능한 한 `executable + args[]`로 정규화한다

기본 원칙:

- 기본 실행 경로는 `spawn/execFile` 스타일의 **비쉘 실행**을 우선한다.
- `shell: true` 기반 실행은 특별한 이유가 있을 때만 허용한다.
- Windows, macOS, Linux quoting 차이를 항상 고려한다.
- 사용자가 입력한 명령은 실행 전에 **미리보기**로 보여준다.
- secret이 섞일 수 있는 env 값은 UI와 로그에 그대로 출력하지 않는다.

## Recommended Command Model

명령은 아래 같은 구조를 기본 모델로 삼는다.

```json
{
  "id": "codex-default",
  "displayName": "Codex Default",
  "executable": "codex",
  "args": ["run", "--json"],
  "cwd": "${workspaceFolder}",
  "env": {
    "OPENAI_API_KEY": "${env:OPENAI_API_KEY}"
  },
  "shell": false
}
```

지켜야 할 규칙:

- command를 단일 문자열보다 구조화된 객체로 저장한다.
- `cwd`는 명시적으로 둔다.
- env는 전체 상속이 아니라 필요한 항목만 merge하는 방식이 바람직하다.
- UI에는 사람이 읽기 좋은 표시용 이름과 실제 실행 값을 분리한다.

## Loop Design

looper는 단순 반복 호출이 아니라 실행 상태를 이해할 수 있어야 한다.

필수 기능:

- 주기 설정
  - second
  - minute
  - hour
- 수동 1회 실행
- 자동 반복 실행
- 실행 중복 방지
- 다음 실행 예정 시각 표시
- 현재 실행 취소
- 마지막 성공/실패 시각 기록

권장 규칙:

- 이전 작업이 끝나지 않았으면 다음 tick은 건너뛴다.
- loop는 extension 호스트 메모리에서 시작하되, 나중에 분리 가능하게 서비스 레이어로 감싼다.
- long-running CLI는 시작과 종료를 명확히 추적한다.

## Architecture

권장 구조:

```text
.
  package.json
  media/
  src/
    extension.ts
    commands/
    views/
    panels/
    services/
    state/
    models/
    config/
```

역할 분리:

- `services/cliRunner`
  - child process 실행, 취소, stdout/stderr 수집
- `services/loopRunner`
  - interval 관리, 중복 실행 방지, next run 계산
- `services/agentRegistry`
  - preset 등록, 검증, 해석
- `state/`
  - 실행 상태, 로그, 선택된 에이전트, UI 상태 저장
- `views/` 또는 `panels/`
  - sidebar/webview 렌더링
- `commands/`
  - refresh, run, stop, selectAgent, openLogs 같은 VS Code command 등록

## Server Policy

기본 원칙은 **서버 없이 extension 내부 프로세스로 해결**하는 것이다.

서버가 필요한 경우 예시:

- 외부 프로세스와 장시간 양방향 세션을 유지해야 할 때
- 여러 에이전트 실행을 공통 API로 노출해야 할 때
- extension 외 다른 클라이언트도 같은 실행기를 공유해야 할 때

서버가 필요할 때 규칙:

- Fastify 사용
- REST 또는 SSE 우선
- WebSocket은 실시간 양방향성이 정말 필요할 때만 사용
- 서버는 실행 orchestration만 맡고 UI 렌더링 책임은 갖지 않는다

## UI Policy

UI는 라이브러리가 분명히 이득일 때만 가져다 쓴다.

권장:

- 단순 상태판, 로그뷰, 설정폼 수준이면 직접 구현 우선
- data grid, terminal-like rendering, chart처럼 구현 비용이 큰 경우 라이브러리 검토

금지 또는 주의:

- 라이브러리 도입만을 위한 라이브러리 도입
- 테마 일관성을 해치는 무거운 UI 프레임워크

## Icon Policy

기본 아이콘 사용 금지.

반드시 지킬 것:

- extension 고유 아이콘을 직접 추가한다
- 사이드바 뷰 아이콘과 extension 마켓 아이콘이 구분 가능해야 한다
- CLI/loop/agent 느낌이 드러나는 단순하고 식별성 높은 SVG 또는 PNG를 사용한다
- 기본 VS Code codicon만으로 브랜딩을 대신하지 않는다

## Logging And Observability

반드시 남길 정보:

- 실행 시작 시각
- 실행 종료 시각
- exit code
- signal
- stdout 요약
- stderr 요약
- 현재 loop 상태
- 마지막 에러 메시지

주의할 점:

- secret, token, key는 마스킹한다
- env 전체 dump는 금지
- raw command 표시 시 민감한 인자는 마스킹한다

## Cross-Platform Rules

- Windows 우선 호환을 고려한다.
- shell quoting 차이를 당연한 리스크로 본다.
- 가능하면 `spawn(command, args, { shell: false })` 패턴을 우선한다.
- `.ps1`, `.cmd`, `.sh` 실행 경로 차이를 분리해서 다룬다.
- path separator와 home directory 해석을 OS별로 검증한다.

## Reference Implementation Notes

참고한 looper 패턴에서 가져갈 핵심:

- extension activation 시 서비스들을 조합하는 구조
- CLI 상태 확인용 별도 서비스 분리
- 실행 서비스와 UI 상태를 분리
- 실행 로그를 automation feed 형태로 축적
- cancel 시 프로세스 트리 종료를 고려

이 프로젝트에서 더 강화할 부분:

- agent command schema를 더 명확하게 정의
- preset 기반 실행과 raw 입력 실행을 분리
- loop 실행 정책을 설정 가능한 규칙으로 만들기
- 아이콘과 브랜딩을 초기에 포함하기

## Implementation Order

구현 순서는 아래를 권장한다.

1. extension 스캐폴드와 커스텀 아이콘 추가
2. sidebar/webview 기본 UI 생성
3. agent preset schema 정의
4. CLI runner 서비스 구현
5. run/stop/status command 구현
6. 로그 피드 및 상태 모델 구현
7. loop runner 구현
8. 설정 화면 또는 preset 편집 흐름 추가
9. 필요 시에만 Fastify 서버 분리

## Definition Of Done

아래 조건을 만족하면 초기 목표를 달성한 것이다.

- VS Code에서 커스텀 아이콘이 적용된다
- 사용자가 최소 1개의 CLI 에이전트 preset을 선택할 수 있다
- 명령 미리보기를 확인하고 실행할 수 있다
- stdout/stderr를 UI에서 확인할 수 있다
- 실행 취소가 가능하다
- loop 실행이 가능하다
- 중복 실행 방지가 동작한다
- 실패 상태와 에러 메시지가 보인다
- Windows 환경에서 기본 동작이 검증된다

## Decision Defaults

애매할 때 기본 결정:

- 서버 필요 여부가 애매하면 서버 없이 간다
- 명령 입력 방식이 애매하면 preset + structured input 우선
- UI 라이브러리 필요 여부가 애매하면 직접 구현 우선
- 실행 방식이 애매하면 shell 없이 간다
- 아이콘 선택이 애매하면 새로 만든 커스텀 SVG를 쓴다
