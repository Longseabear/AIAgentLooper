"use strict";

const vscode = require("vscode");

function registerCommands(handlers) {
  return [
    vscode.commands.registerCommand("aiAgentLooper.refresh", handlers.refresh),
    vscode.commands.registerCommand("aiAgentLooper.selectQueueFolder", handlers.selectQueueFolder),
    vscode.commands.registerCommand("aiAgentLooper.startLoop", handlers.startLoop),
    vscode.commands.registerCommand("aiAgentLooper.stopLoop", handlers.stopLoop),
    vscode.commands.registerCommand("aiAgentLooper.runNextJob", handlers.runNextJob)
  ];
}

module.exports = {
  registerCommands
};
