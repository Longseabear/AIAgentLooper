# AI Agent Looper Extension

초기 looper 스캐폴드가 들어 있는 VS Code extension 디렉터리다.

현재 포함된 것:

- activity bar view container
- custom icon
- webview sidebar UI
- queue folder 선택과 refresh command
- pending job 1건 claim -> agent CLI 실행 -> report 작성 -> done/failed 이동 흐름
- interval 기반 loop 시작/중지 골격
- workspace 기준 실행과 git snapshot 기반 추적

기본 queue 경로:

- `.ai-agent-looper/queue`

기본 queue 구조:

```text
.ai-agent-looper/queue/
  pending/
  running/
  done/
  failed/
  reports/
  prompts/
```

예상 job 형식:

```json
{
  "id": "20260317-001-fix-login",
  "title": "Fix login bug",
  "prompt": "로그인 버그를 재현하고 수정해줘."
}
```

주의:

- 기본 agent CLI는 `codex`로 설정되어 있다
- 실제 `codex run --input <prompt-file>` 형태가 환경과 다르면 설정에서 args template를 조정해야 한다
- auto commit은 기본 꺼져 있다
