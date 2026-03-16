"use strict";

const { execFile } = require("child_process");

function createGitTrackingService() {
  async function getSnapshot(workspaceFolder) {
    const branch = await runGit(workspaceFolder, ["branch", "--show-current"]);
    const status = await runGit(workspaceFolder, ["status", "--short"]);
    return {
      available: branch.ok || status.ok,
      branch: branch.ok ? branch.stdout.trim() : null,
      statusLines: status.ok
        ? status.stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
        : [],
      errors: [branch, status].filter((item) => !item.ok).map((item) => item.error)
    };
  }

  async function autoCommit(workspaceFolder, jobId) {
    const before = await getSnapshot(workspaceFolder);
    if (!before.available) {
      return {
        ok: false,
        skipped: true,
        reason: "Git is not available in the workspace."
      };
    }
    if (before.statusLines.length > 0) {
      return {
        ok: false,
        skipped: true,
        reason: "Workspace is not clean. Skipping auto-commit."
      };
    }

    const addResult = await runGit(workspaceFolder, ["add", "-A"]);
    if (!addResult.ok) {
      return {
        ok: false,
        skipped: false,
        reason: addResult.error
      };
    }

    const commitResult = await runGit(workspaceFolder, ["commit", "-m", `job: ${jobId}`]);
    if (!commitResult.ok) {
      return {
        ok: false,
        skipped: false,
        reason: commitResult.error
      };
    }

    const sha = await runGit(workspaceFolder, ["rev-parse", "HEAD"]);
    return {
      ok: true,
      skipped: false,
      commit: sha.ok ? sha.stdout.trim() : null
    };
  }

  return {
    getSnapshot,
    autoCommit
  };
}

function runGit(cwd, args) {
  return new Promise((resolve) => {
    execFile("git", args, { cwd, windowsHide: true }, (error, stdout, stderr) => {
      if (error) {
        resolve({
          ok: false,
          stdout: String(stdout || ""),
          stderr: String(stderr || ""),
          error: String(stderr || error.message || "Unknown git error").trim()
        });
        return;
      }
      resolve({
        ok: true,
        stdout: String(stdout || ""),
        stderr: String(stderr || ""),
        error: null
      });
    });
  });
}

module.exports = {
  createGitTrackingService
};
