"use strict";

function getSidebarHtml({ webview, extensionUri, state }) {
  const vscode = require("vscode");
  const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "media", "sidebar.js"));
  const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(extensionUri, "media", "sidebar.css"));
  const nonce = String(Date.now());
  const safeState = JSON.stringify(state).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="stylesheet" href="${styleUri}" />
    <title>AI Agent Looper</title>
  </head>
  <body>
    <div id="app"></div>
    <script nonce="${nonce}">window.__INITIAL_STATE__ = ${safeState};</script>
    <script nonce="${nonce}" src="${scriptUri}"></script>
  </body>
</html>`;
}

module.exports = {
  getSidebarHtml
};
