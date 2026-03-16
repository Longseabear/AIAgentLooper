# AIAgentLooper

VS Code extension 아이디어를 정리하는 초기 레포지토리다.

핵심 목표는 현재 열려 있는 VS Code workspace 안에서 CLI 기반 AI 에이전트(e.g. `codex`)를 반복적으로 실행하되, 사람이 넣어둔 작업 큐를 하나씩 안전하게 처리하고, 각 처리 결과를 추적 가능하게 남기는 것이다.

## What We Are Building

초기 구현 방향:

- `app/vscode-extension`에 looper UI를 만든다
- 참고 대상은 `EasyAIBasedTradingProgram/apps/vscode-extension`
- 사용자가 지정한 WorkQueueFolder에서 작업 파일을 읽는다
- looper가 일정 주기로 큐를 확인한다
- 처리 가능한 job을 하나씩 agent CLI에 넘긴다
- agent는 **현재 extension이 열린 workspace**를 기준으로 실행된다
- 처리 결과는 리포트와 Git 기록으로 남긴다
- 같은 작업을 다시 집지 않도록 loop 방지 장치를 둔다

## Core Requirements

- WorkQueueFolder를 사용자가 설정할 수 있어야 한다
- 큐의 job은 순차 처리되어야 한다
- agent는 실제 코드 변경이 가능한 workspace에서 동작해야 한다
- 작업 단위별로 추적과 되돌리기가 쉬워야 한다
- 작업이 다시 큐에 들어가거나 자기 자신을 재유발하는 형태의 루프를 피해야 한다

## Planned Structure

```text
app/
  vscode-extension/
docs/
  implementation-draft.md
AGENTS.md
README.md
```

## Tracking Strategy

작업 단위마다 아래 중 최소 하나는 남긴다.

- job 실행 리포트 파일
- Git commit
- Git branch

권장 기본값은 다음과 같다.

- job마다 `reports/jobs/<job-id>.md` 생성
- job마다 별도 branch 또는 최소 commit 단위 기록
- 실패 시 되돌리기 가능한 지점 명시

## Status

현재는 문서 초안 단계이며, 다음 작업은 `app/vscode-extension` 설계 초안과 queue 처리 모델을 코드 구조로 구체화하는 것이다.
