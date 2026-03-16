"use strict";

function createLoopService({ onTick }) {
  let timer = null;
  let intervalSeconds = 300;

  function start(nextIntervalSeconds) {
    stop();
    intervalSeconds = Math.max(10, Number(nextIntervalSeconds) || 300);
    timer = setInterval(() => {
      Promise.resolve(onTick()).catch(() => undefined);
    }, intervalSeconds * 1000);
  }

  function stop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function isRunning() {
    return Boolean(timer);
  }

  function getIntervalSeconds() {
    return intervalSeconds;
  }

  return {
    start,
    stop,
    isRunning,
    getIntervalSeconds
  };
}

module.exports = {
  createLoopService
};
