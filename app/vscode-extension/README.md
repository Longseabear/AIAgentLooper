# VS Code Extension Draft

이 디렉터리는 AIAgentLooper의 VS Code extension 구현 위치다.

초기 목표:

- looper 스타일 sidebar 또는 webview UI
- WorkQueueFolder 설정 및 검증
- 현재 workspace를 기준으로 CLI agent 실행
- queue job 순차 처리
- report + Git 기반 추적
- loop 방지

예정 구조:

```text
app/vscode-extension/
  src/
  media/
```

상세 요구사항과 동작 초안은 [implementation-draft.md](/c:/Users/leap1/Documents/AIAgentLooper/docs/implementation-draft.md)에 정리되어 있다.
