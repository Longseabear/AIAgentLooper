"use strict";

const fs = require("fs");
const path = require("path");

function createReportingService() {
  function writeJobReport(queueFolder, claimedJob, result, gitBefore, gitAfter, commitResult) {
    const reportsDir = path.join(queueFolder, "reports");
    fs.mkdirSync(reportsDir, { recursive: true });

    const baseName = path.parse(claimedJob.fileName).name;
    const reportPath = path.join(reportsDir, `${baseName}.md`);
    const lines = [
      `# Job Report: ${claimedJob.job.title || claimedJob.job.id || baseName}`,
      "",
      `- Job ID: ${claimedJob.job.id || baseName}`,
      `- Result: ${result.ok ? "success" : "failed"}`,
      `- Exit Code: ${result.exitCode === null ? "n/a" : result.exitCode}`,
      `- Prompt File: ${result.promptPath || "n/a"}`,
      "",
      "## Git Before",
      "",
      formatGitSnapshot(gitBefore),
      "",
      "## Git After",
      "",
      formatGitSnapshot(gitAfter),
      "",
      "## Auto Commit",
      "",
      formatCommit(commitResult),
      "",
      "## Stdout",
      "",
      "```text",
      (result.stdout || "").trim() || "(empty)",
      "```",
      "",
      "## Stderr",
      "",
      "```text",
      (result.stderr || "").trim() || "(empty)",
      "```"
    ];

    fs.writeFileSync(reportPath, lines.join("\n"), "utf8");
    return reportPath;
  }

  return {
    writeJobReport
  };
}

function formatGitSnapshot(snapshot) {
  if (!snapshot || !snapshot.available) {
    return "- Git unavailable";
  }
  const lines = [
    `- Branch: ${snapshot.branch || "(detached or unknown)"}`
  ];
  if (snapshot.statusLines.length === 0) {
    lines.push("- Status: clean");
  } else {
    lines.push("- Status:");
    for (const entry of snapshot.statusLines) {
      lines.push(`  - ${entry}`);
    }
  }
  return lines.join("\n");
}

function formatCommit(commitResult) {
  if (!commitResult) {
    return "- Auto commit disabled";
  }
  if (commitResult.ok) {
    return `- Commit created: ${commitResult.commit || "(sha unavailable)"}`;
  }
  if (commitResult.skipped) {
    return `- Skipped: ${commitResult.reason}`;
  }
  return `- Failed: ${commitResult.reason}`;
}

module.exports = {
  createReportingService
};
