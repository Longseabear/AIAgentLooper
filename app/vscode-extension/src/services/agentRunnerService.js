"use strict";

const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

function createAgentRunnerService() {
  async function runJob(options) {
    const {
      queueFolder,
      workspaceFolder,
      job,
      cliPath,
      argsTemplate,
      onEvent
    } = options;

    const promptPath = writePromptFile(queueFolder, workspaceFolder, job);
    const args = substituteArgs(argsTemplate, {
      workspaceFolder,
      jobPromptFile: promptPath,
      jobFile: options.jobFilePath,
      jobId: job.id || path.parse(options.jobFileName || "job").name,
      jobTitle: job.title || "Queued job"
    });

    emit(onEvent, "info", `Starting agent CLI: ${cliPath} ${args.join(" ")}`);

    return new Promise((resolve) => {
      const child = spawn(cliPath, args, {
        cwd: workspaceFolder,
        shell: false,
        windowsHide: true,
        env: process.env
      });

      let stdout = "";
      let stderr = "";

      child.stdout.on("data", (chunk) => {
        const text = chunk.toString("utf8");
        stdout += text;
        emit(onEvent, "stdout", text.trimEnd());
      });

      child.stderr.on("data", (chunk) => {
        const text = chunk.toString("utf8");
        stderr += text;
        emit(onEvent, "stderr", text.trimEnd());
      });

      child.on("error", (error) => {
        resolve({
          ok: false,
          exitCode: null,
          stdout,
          stderr,
          promptPath,
          error: error.message
        });
      });

      child.on("close", (code) => {
        resolve({
          ok: code === 0,
          exitCode: code,
          stdout,
          stderr,
          promptPath,
          error: code === 0 ? null : `Agent process exited with code ${code}`
        });
      });
    });
  }

  return {
    runJob
  };
}

function writePromptFile(queueFolder, workspaceFolder, job) {
  const promptDir = path.join(queueFolder, "prompts");
  fs.mkdirSync(promptDir, { recursive: true });
  const jobId = sanitizeFilePart(job.id || job.title || `job-${Date.now()}`);
  const promptPath = path.join(promptDir, `${jobId}.md`);
  const content = [
    "# Queued Work",
    "",
    `- Job ID: ${job.id || jobId}`,
    `- Title: ${job.title || "Untitled job"}`,
    `- Workspace: ${workspaceFolder}`,
    "",
    "## Instructions",
    "",
    job.prompt || "No prompt provided.",
    "",
    "## Constraints",
    "",
    "- Work only inside the current workspace.",
    "- Do not edit queue, prompt, or report folders unless explicitly required for reporting.",
    "- Avoid generating follow-up queue items automatically.",
    "- Leave clear, minimal changes and a concise summary."
  ].join("\n");
  fs.writeFileSync(promptPath, content, "utf8");
  return promptPath;
}

function substituteArgs(argsTemplate, tokens) {
  return (argsTemplate || []).map((part) => String(part).replace(/\$\{([^}]+)\}/g, (_, name) => {
    if (Object.prototype.hasOwnProperty.call(tokens, name)) {
      return tokens[name] || "";
    }
    return "";
  }));
}

function sanitizeFilePart(value) {
  return String(value).replace(/[^a-zA-Z0-9-_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "job";
}

function emit(onEvent, level, text) {
  if (!text || typeof onEvent !== "function") {
    return;
  }
  onEvent({ level, text });
}

module.exports = {
  createAgentRunnerService
};
