"use strict";

function createInitialState() {
  return {
    workspaceFolder: null,
    queueFolder: null,
    queueStats: {
      pending: 0,
      running: 0,
      done: 0,
      failed: 0
    },
    loop: {
      running: false,
      intervalSeconds: 300,
      nextRunAt: null,
      lastRunAt: null
    },
    agent: {
      cliPath: "codex",
      argsPreview: "codex run --input ${jobPromptFile}"
    },
    activeJob: null,
    lastCompletedJob: null,
    lastFailedJob: null,
    logs: [],
    error: null
  };
}

function appendLog(state, entry) {
  const nextEntry = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    ts: new Date().toISOString(),
    level: entry.level || "info",
    text: entry.text || ""
  };

  return {
    ...state,
    logs: [...state.logs, nextEntry].slice(-200)
  };
}

module.exports = {
  createInitialState,
  appendLog
};
