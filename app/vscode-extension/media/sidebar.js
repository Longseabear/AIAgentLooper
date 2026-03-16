const vscode = acquireVsCodeApi();
const state = {
  ...(window.__INITIAL_STATE__ || {})
};

window.addEventListener("message", (event) => {
  if (event.data && event.data.type === "state") {
    Object.assign(state, event.data.payload || {});
    render();
  }
});

function invoke(type) {
  vscode.postMessage({ type });
}

function render() {
  const root = document.getElementById("app");
  root.innerHTML = `
    <div class="shell">
      <section class="hero">
        <div>
          <p class="eyebrow">AI Agent Looper</p>
          <h1>Queue Runner</h1>
        </div>
        <div class="badge ${state.loop?.running ? "live" : "idle"}">
          ${state.loop?.running ? "Loop Running" : "Loop Idle"}
        </div>
      </section>
      <section class="card">
        <h2>Queue Source</h2>
        <p><strong>Workspace</strong><br>${escapeHtml(state.workspaceFolder || "No workspace open")}</p>
        <p><strong>WorkQueueFolder</strong><br>${escapeHtml(state.queueFolder || "Not configured")}</p>
        <div class="actions">
          <button data-action="selectQueueFolder">Choose Folder</button>
          <button data-action="refresh">Refresh</button>
        </div>
      </section>
      <section class="card stats">
        <div><span>Pending</span><strong>${state.queueStats?.pending || 0}</strong></div>
        <div><span>Running</span><strong>${state.queueStats?.running || 0}</strong></div>
        <div><span>Done</span><strong>${state.queueStats?.done || 0}</strong></div>
        <div><span>Failed</span><strong>${state.queueStats?.failed || 0}</strong></div>
      </section>
      <section class="card">
        <h2>Agent Runner</h2>
        <p><strong>CLI</strong><br>${escapeHtml(state.agent?.cliPath || "codex")}</p>
        <p><strong>Args Preview</strong><br><code>${escapeHtml(state.agent?.argsPreview || "")}</code></p>
        <div class="actions">
          <button data-action="runNextJob">Run Next Job</button>
          <button data-action="startLoop">Start Loop</button>
          <button data-action="stopLoop">Stop Loop</button>
        </div>
      </section>
      <section class="card">
        <h2>Status</h2>
        <p><strong>Active Job</strong><br>${escapeHtml(state.activeJob?.title || state.activeJob?.id || "None")}</p>
        <p><strong>Next Run</strong><br>${escapeHtml(state.loop?.nextRunAt || "Not scheduled")}</p>
        <p><strong>Last Run</strong><br>${escapeHtml(state.loop?.lastRunAt || "None")}</p>
        ${state.error ? `<p class="error">${escapeHtml(state.error)}</p>` : ""}
      </section>
      <section class="card">
        <h2>Activity Feed</h2>
        <div class="feed">
          ${(state.logs || []).slice().reverse().map((entry) => `
            <article class="entry ${escapeHtml(entry.level)}">
              <div class="meta">${escapeHtml(entry.ts)}</div>
              <div class="text">${escapeHtml(entry.text)}</div>
            </article>
          `).join("") || "<p class='muted'>No activity yet.</p>"}
        </div>
      </section>
    </div>
  `;

  for (const button of root.querySelectorAll("button[data-action]")) {
    button.addEventListener("click", () => invoke(button.dataset.action));
  }
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

render();
