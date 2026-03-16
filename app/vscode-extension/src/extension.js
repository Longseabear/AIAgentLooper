"use strict";

const path = require("path");
const vscode = require("vscode");
const {
  getExtensionConfig,
  getPrimaryWorkspaceFolder,
  resolveQueueFolder,
  updateWorkQueueFolder
} = require("./config/settings");
const { createInitialState, appendLog } = require("./state/dashboardState");
const { createQueueService } = require("./services/queueService");
const { createAgentRunnerService } = require("./services/agentRunnerService");
const { createReportingService } = require("./services/reportingService");
const { createGitTrackingService } = require("./services/gitTrackingService");
const { createLoopService } = require("./services/loopService");
const { LooperSidebarProvider } = require("./views/LooperSidebarProvider");
const { registerCommands } = require("./commands/registerCommands");

const VIEW_ID = "aiAgentLooper.sidebar";

function activate(context) {
  const output = vscode.window.createOutputChannel("AI Agent Looper");
  let state = createInitialState();
  const queueService = createQueueService();
  const agentRunnerService = createAgentRunnerService();
  const reportingService = createReportingService();
  const gitTrackingService = createGitTrackingService();
  let processingJob = false;
  let sidebarProvider;

  const log = (level, text) => {
    state = appendLog(state, { level, text });
    output.appendLine(`[${level}] ${text}`);
    if (sidebarProvider) {
      sidebarProvider.update();
    }
  };

  const syncConfigIntoState = () => {
    const config = getExtensionConfig();
    const workspaceFolder = getPrimaryWorkspaceFolder();
    const queueFolder = resolveQueueFolder(workspaceFolder, config.workQueueFolder);
    state = {
      ...state,
      workspaceFolder,
      queueFolder,
      loop: {
        ...state.loop,
        intervalSeconds: config.loopIntervalSeconds
      },
      agent: {
        cliPath: config.agentCliPath,
        argsPreview: [config.agentCliPath, ...(config.agentArgsTemplate || [])].join(" ")
      },
      error: workspaceFolder ? null : "Open a workspace folder to run queued jobs."
    };
  };

  const refresh = async () => {
    syncConfigIntoState();
    if (state.queueFolder) {
      queueService.ensureQueueStructure(state.queueFolder);
      state = {
        ...state,
        queueStats: queueService.getQueueStats(state.queueFolder)
      };
    }
    if (sidebarProvider) {
      sidebarProvider.update();
    }
  };

  const runNextJob = async () => {
    if (processingJob) {
      log("warn", "A job is already running. Skipping this tick.");
      return;
    }

    syncConfigIntoState();
    if (!state.workspaceFolder) {
      vscode.window.showErrorMessage("Open a workspace folder first.");
      return;
    }

    queueService.ensureQueueStructure(state.queueFolder);
    const claimedJob = queueService.claimNextJob(state.queueFolder);
    state = {
      ...state,
      queueStats: queueService.getQueueStats(state.queueFolder)
    };

    if (!claimedJob) {
      log("info", "No pending jobs found.");
      return;
    }

    processingJob = true;
    state = {
      ...state,
      activeJob: claimedJob.job,
      error: null,
      loop: {
        ...state.loop,
        lastRunAt: new Date().toISOString()
      }
    };
    if (sidebarProvider) {
      sidebarProvider.update();
    }
    log("info", `Claimed job ${claimedJob.job.id || claimedJob.fileName}`);

    try {
      const config = getExtensionConfig();
      const gitBefore = await gitTrackingService.getSnapshot(state.workspaceFolder);
      const result = await agentRunnerService.runJob({
        queueFolder: state.queueFolder,
        workspaceFolder: state.workspaceFolder,
        job: claimedJob.job,
        jobFileName: claimedJob.fileName,
        jobFilePath: claimedJob.filePath,
        cliPath: config.agentCliPath,
        argsTemplate: config.agentArgsTemplate,
        onEvent: ({ level, text }) => log(level, text)
      });
      const gitAfter = await gitTrackingService.getSnapshot(state.workspaceFolder);
      let commitResult = null;
      if (result.ok && config.autoCommitAfterJob) {
        commitResult = await gitTrackingService.autoCommit(state.workspaceFolder, claimedJob.job.id || claimedJob.fileName);
      }

      const reportPath = reportingService.writeJobReport(
        state.queueFolder,
        claimedJob,
        result,
        gitBefore,
        gitAfter,
        commitResult
      );

      queueService.completeJob(state.queueFolder, claimedJob, result.ok ? "success" : "failed", {
        reportPath,
        exitCode: result.exitCode
      });

      state = {
        ...state,
        activeJob: null,
        lastCompletedJob: result.ok ? claimedJob.job : state.lastCompletedJob,
        lastFailedJob: result.ok ? state.lastFailedJob : claimedJob.job,
        queueStats: queueService.getQueueStats(state.queueFolder)
      };

      log(result.ok ? "info" : "error", `Job ${claimedJob.job.id || claimedJob.fileName} finished. Report: ${reportPath}`);
    } catch (error) {
      queueService.completeJob(state.queueFolder, claimedJob, "failed", {
        error: error.message
      });
      state = {
        ...state,
        activeJob: null,
        lastFailedJob: claimedJob.job,
        queueStats: queueService.getQueueStats(state.queueFolder),
        error: error.message
      };
      log("error", `Job failed before completion: ${error.message}`);
    } finally {
      processingJob = false;
      if (sidebarProvider) {
        sidebarProvider.update();
      }
    }
  };

  const loopService = createLoopService({
    onTick: async () => {
      state = {
        ...state,
        loop: {
          ...state.loop,
          nextRunAt: new Date(Date.now() + loopService.getIntervalSeconds() * 1000).toISOString()
        }
      };
      if (sidebarProvider) {
        sidebarProvider.update();
      }
      await runNextJob();
    }
  });

  const startLoop = async () => {
    syncConfigIntoState();
    loopService.start(state.loop.intervalSeconds);
    state = {
      ...state,
      loop: {
        ...state.loop,
        running: true,
        nextRunAt: new Date(Date.now() + state.loop.intervalSeconds * 1000).toISOString()
      }
    };
    log("info", `Loop started. Interval: ${state.loop.intervalSeconds}s`);
  };

  const stopLoop = async () => {
    loopService.stop();
    state = {
      ...state,
      loop: {
        ...state.loop,
        running: false,
        nextRunAt: null
      }
    };
    log("info", "Loop stopped.");
  };

  const selectQueueFolder = async () => {
    const selection = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: "Use Queue Folder"
    });
    if (!selection || selection.length === 0) {
      return;
    }

    const selectedPath = selection[0].fsPath;
    const workspaceFolder = getPrimaryWorkspaceFolder();
    let configPath = selectedPath;

    if (workspaceFolder && selectedPath.startsWith(workspaceFolder)) {
      configPath = path.relative(workspaceFolder, selectedPath) || ".";
    }

    await updateWorkQueueFolder(configPath);
    await refresh();
    log("info", `Queue folder updated to ${configPath}`);
  };

  sidebarProvider = new LooperSidebarProvider({
    extensionUri: context.extensionUri,
    getState: () => state,
    handlers: {
      refresh,
      startLoop,
      stopLoop,
      runNextJob,
      selectQueueFolder
    }
  });

  context.subscriptions.push(
    output,
    vscode.window.registerWebviewViewProvider(VIEW_ID, sidebarProvider),
    ...registerCommands({
      refresh,
      selectQueueFolder,
      startLoop,
      stopLoop,
      runNextJob
    }),
    vscode.workspace.onDidChangeConfiguration(async (event) => {
      if (event.affectsConfiguration("aiAgentLooper")) {
        await refresh();
      }
    }),
    {
      dispose: () => {
        loopService.stop();
      }
    }
  );

  refresh().catch((error) => {
    output.appendLine(`Failed to initialize: ${error.message}`);
  });
}

function deactivate() {}

module.exports = {
  activate,
  deactivate
};
