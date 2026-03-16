# Implementation Draft

## Goal

`app/vscode-extension`에 looper 스타일 UI를 구현해서, 사용자가 지정한 WorkQueueFolder의 job들을 일정 시간 간격으로 읽고, CLI 기반 AI agent가 현재 workspace 안에서 하나씩 처리하도록 만든다.

참고 구현:

- `EasyAIBasedTradingProgram/apps/vscode-extension`

## Product Shape

사용자 입장에서 보이는 흐름:

1. VS Code에서 extension view를 연다.
2. WorkQueueFolder를 설정한다.
3. 사용할 agent preset을 선택한다.
4. loop interval을 설정한다.
5. Start를 누른다.
6. looper가 queue 폴더를 스캔한다.
7. 처리 가능한 job 하나를 잡는다.
8. agent CLI를 현재 workspace에서 실행한다.
9. 실행 결과를 리포트와 Git 기록으로 남긴다.
10. job 상태를 `done` 또는 `failed`로 이동한다.

## UI Draft

`app/vscode-extension` UI는 아래 블록을 우선 가진다.

- Queue Source
  - WorkQueueFolder 표시
  - 변경 버튼
  - 현재 workspace 기준 상대경로/절대경로 안내
- Agent Runner
  - agent preset 선택
  - 실제 실행 명령 미리보기
  - current workspace 표시
- Loop Control
  - interval 입력
  - start
  - stop
  - next run at
- Queue Status
  - pending 개수
  - running job
  - last completed job
  - last failed job
- Activity Feed
  - stdout/stderr 요약
  - 리포트 생성 여부
  - Git 저장 여부

## WorkQueueFolder Input Strategy

이 부분은 단순 텍스트 입력보다 안전한 방식으로 설계한다.

우선순위:

1. VS Code setting
   - `aiAgentLooper.workQueueFolder`
   - 기본 권장 방식
   - workspace별로 저장 가능

2. 폴더 선택 UI
   - `showOpenDialog`로 폴더 선택
   - 선택 결과를 setting에 저장

3. 수동 path 입력
   - fallback
   - 입력 후 존재 여부와 접근 가능 여부를 즉시 검증

권장 규칙:

- 기본값은 현재 workspace 내부의 `.ai-agent-looper/queue`
- workspace 밖 경로도 허용할 수 있지만, 처음에는 workspace 내부 경로를 더 권장
- 실제 agent 실행 workspace와 queue 저장 위치는 분리 가능해야 함

## Agent Execution Model

agent는 반드시 **현재 VS Code extension의 workspace**에서 실행한다.

예시 모델:

```json
{
  "displayName": "Codex",
  "executable": "codex",
  "argsTemplate": ["run"],
  "shell": false,
  "cwd": "${workspaceFolder}"
}
```

job 처리 시 실제 실행 흐름:

1. queue에서 다음 job 선택
2. job 내용 읽기
3. agent prompt 구성
4. `cwd = 현재 workspace folder`
5. `spawn` 또는 `execFile`로 agent 실행
6. stdout/stderr 수집
7. 결과 리포트 작성
8. Git 기록
9. job 상태 전이

## Job Format Draft

초기에는 파일 기반 queue를 단순하게 가져간다.

예시:

```text
WorkQueueFolder/
  pending/
    20260317-001_fix-login.json
  running/
  done/
  failed/
  reports/
```

job 예시:

```json
{
  "id": "20260317-001_fix-login",
  "title": "Fix login bug",
  "prompt": "로그인 버그를 재현하고 수정해줘.",
  "createdAt": "2026-03-17T00:00:00Z",
  "targetPaths": ["src/", "package.json"],
  "reportMode": "file-and-git"
}
```

## Loop Prevention Rules

루프 방지는 이 프로젝트의 핵심 요구사항이다.

필수 규칙:

- `pending -> running -> done|failed` 단방향 상태만 허용
- 같은 job id는 두 번 처리하지 않음
- 현재 running 중인 job은 재스캔 대상에서 제외
- agent가 queue 폴더를 다시 수정해서 새 job을 만들지 않도록 기본 prompt와 write scope를 제한
- reports 폴더와 queue 상태 폴더는 agent 작업 대상에서 기본 제외

추가 보호 장치:

- job별 lock file 또는 in-memory active set
- 최근 처리한 job id 캐시
- 같은 prompt 해시 반복 감지
- 최대 연속 실행 횟수 제한

## Tracking And Rollback

추적 가능성과 되돌리기 쉬움은 기본 요구다.

초기 권장안:

1. job 시작 전 작업 브랜치 생성
   - 예: `job/20260317-001-fix-login`

2. job 종료 후 리포트 파일 작성
   - 예: `.ai-agent-looper/reports/20260317-001_fix-login.md`

3. 변경사항이 있으면 commit 생성
   - commit message에 job id 포함

4. 실패 시 사용자가 바로 되돌릴 수 있는 정보 제공
   - branch 이름
   - commit sha
   - changed files

최소 리포트 항목:

- job id
- 입력 prompt 요약
- 실행 시각
- 종료 시각
- 실행 명령
- 변경 파일 목록
- Git branch
- Git commit
- 결과 상태

## Git Safety Model

처음부터 강하게 지킬 규칙:

- job 단위 commit을 우선한다
- auto-push는 기본 비활성화
- 사용자가 명시적으로 허용했을 때만 remote push 고려
- 변경 전 `git status`를 확인해서 오염된 작업 트리면 경고한다
- 사용자가 원래 하던 변경과 충돌 가능성이 크면 job 실행을 막거나 별도 branch를 요구한다

## Initial Architecture

```text
app/vscode-extension/
  src/
    extension.ts
    commands/
    services/
      queueService.ts
      agentRunnerService.ts
      loopService.ts
      gitTrackingService.ts
    state/
    views/
  media/
```

서비스 역할:

- `queueService`
  - queue 폴더 읽기
  - job 상태 전이
  - lock 처리
- `agentRunnerService`
  - CLI 실행
  - stdout/stderr 수집
  - cwd를 workspace로 고정
- `loopService`
  - interval 관리
  - 중복 실행 방지
- `gitTrackingService`
  - branch/commit/report 연결

## Implementation Order

1. `app/vscode-extension` 스캐폴드 생성
2. sidebar/webview looper UI 초안 구현
3. settings 기반 WorkQueueFolder 입력 구현
4. queue 폴더 스캔과 job 상태 전이 구현
5. agent CLI 실행 구현
6. loop 방지 장치 구현
7. report 파일 생성 구현
8. Git branch/commit 추적 구현

## Open Decisions

- queue 폴더를 workspace 내부 기본값으로 강제할지 여부
- job당 branch 생성과 commit만 생성 중 어느 방식을 기본으로 할지
- raw command 입력을 열어둘지 preset만 허용할지
- 실패한 job 자동 재시도 허용 여부
