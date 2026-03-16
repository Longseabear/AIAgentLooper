"use strict";

const vscode = require("vscode");
const { getSidebarHtml } = require("./getSidebarHtml");

class LooperSidebarProvider {
  constructor(options) {
    this.extensionUri = options.extensionUri;
    this.getState = options.getState;
    this.handlers = options.handlers;
    this.view = null;
  }

  resolveWebviewView(webviewView) {
    this.view = webviewView;
    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, "media")]
    };
    webviewView.webview.html = getSidebarHtml({
      webview: webviewView.webview,
      extensionUri: this.extensionUri,
      state: this.getState()
    });

    webviewView.webview.onDidReceiveMessage(async (message) => {
      const handler = this.handlers[message.type];
      if (typeof handler === "function") {
        await handler(message.payload || {});
      }
    });
  }

  update() {
    if (!this.view) {
      return;
    }
    this.view.webview.postMessage({
      type: "state",
      payload: this.getState()
    });
  }
}

module.exports = {
  LooperSidebarProvider
};
