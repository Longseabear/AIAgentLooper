"use strict";

const path = require("path");
const vscode = require("vscode");

const SECTION = "aiAgentLooper";

function getExtensionConfig() {
  const config = vscode.workspace.getConfiguration(SECTION);
  return {
    workQueueFolder: config.get("workQueueFolder", ".ai-agent-looper/queue"),
    agentCliPath: config.get("agentCliPath", "codex"),
    agentArgsTemplate: config.get("agentArgsTemplate", ["run", "--input", "${jobPromptFile}"]),
    loopIntervalSeconds: Math.max(10, Number(config.get("loopIntervalSeconds", 300)) || 300),
    autoCommitAfterJob: Boolean(config.get("autoCommitAfterJob", false))
  };
}

function getPrimaryWorkspaceFolder() {
  const [folder] = vscode.workspace.workspaceFolders || [];
  return folder ? folder.uri.fsPath : null;
}

function resolveQueueFolder(workspaceFolder, configuredPath) {
  if (!configuredPath) {
    return workspaceFolder ? path.join(workspaceFolder, ".ai-agent-looper", "queue") : null;
  }
  if (path.isAbsolute(configuredPath)) {
    return configuredPath;
  }
  return workspaceFolder ? path.resolve(workspaceFolder, configuredPath) : null;
}

async function updateWorkQueueFolder(nextPath, target = vscode.ConfigurationTarget.Workspace) {
  const config = vscode.workspace.getConfiguration(SECTION);
  await config.update("workQueueFolder", nextPath, target);
}

module.exports = {
  SECTION,
  getExtensionConfig,
  getPrimaryWorkspaceFolder,
  resolveQueueFolder,
  updateWorkQueueFolder
};
