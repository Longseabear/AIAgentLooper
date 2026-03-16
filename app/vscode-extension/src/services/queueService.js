"use strict";

const fs = require("fs");
const path = require("path");

const SUBDIRS = ["pending", "running", "done", "failed", "reports", "prompts"];

function createQueueService() {
  function ensureQueueStructure(queueFolder) {
    if (!queueFolder) {
      throw new Error("Queue folder is not configured.");
    }

    for (const name of SUBDIRS) {
      fs.mkdirSync(path.join(queueFolder, name), { recursive: true });
    }
  }

  function getQueueStats(queueFolder) {
    ensureQueueStructure(queueFolder);
    return {
      pending: countJsonFiles(path.join(queueFolder, "pending")),
      running: countJsonFiles(path.join(queueFolder, "running")),
      done: countJsonFiles(path.join(queueFolder, "done")),
      failed: countJsonFiles(path.join(queueFolder, "failed"))
    };
  }

  function listPendingJobs(queueFolder) {
    ensureQueueStructure(queueFolder);
    return fs.readdirSync(path.join(queueFolder, "pending"))
      .filter((name) => name.endsWith(".json"))
      .sort((a, b) => a.localeCompare(b));
  }

  function claimNextJob(queueFolder) {
    ensureQueueStructure(queueFolder);
    const [nextFile] = listPendingJobs(queueFolder);
    if (!nextFile) {
      return null;
    }

    const pendingPath = path.join(queueFolder, "pending", nextFile);
    const runningPath = path.join(queueFolder, "running", nextFile);
    fs.renameSync(pendingPath, runningPath);

    const job = JSON.parse(fs.readFileSync(runningPath, "utf8"));
    return {
      job,
      fileName: nextFile,
      filePath: runningPath
    };
  }

  function completeJob(queueFolder, claimedJob, status, metadata = {}) {
    const targetDir = status === "success" ? "done" : "failed";
    const nextPath = path.join(queueFolder, targetDir, claimedJob.fileName);
    const payload = {
      ...claimedJob.job,
      looper: {
        ...(claimedJob.job.looper || {}),
        lastProcessedAt: new Date().toISOString(),
        status,
        ...metadata
      }
    };

    fs.writeFileSync(claimedJob.filePath, JSON.stringify(payload, null, 2));
    fs.renameSync(claimedJob.filePath, nextPath);
    return nextPath;
  }

  return {
    ensureQueueStructure,
    getQueueStats,
    listPendingJobs,
    claimNextJob,
    completeJob
  };
}

function countJsonFiles(folderPath) {
  if (!fs.existsSync(folderPath)) {
    return 0;
  }
  return fs.readdirSync(folderPath).filter((name) => name.endsWith(".json")).length;
}

module.exports = {
  createQueueService
};
