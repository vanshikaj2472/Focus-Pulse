const taskInput = document.getElementById("taskInput");
const timeInput = document.getElementById("timeInput");
const idleInput = document.getElementById("idleInput");

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");

const timerDisplay = document.getElementById("timer");
const statusDisplay = document.getElementById("status");
const distractionsDisplay = document.getElementById("distractions");
const idleTimeDisplay = document.getElementById("idleTime");
const historyList = document.getElementById("historyList");
const resetBtn = document.getElementById("resetBtn");

const ring = document.getElementById("progressRing");
const CIRCUMFERENCE = 628;

let session = null;
let timerInterval = null;
let idleTimeout = null;
let chart = null;

function loadHistory() {
  const sessions = JSON.parse(localStorage.getItem("sessions") || "[]");
  historyList.innerHTML = "";

  const labels = [];
  const scores = [];

  sessions.forEach((s, i) => {
    const div = document.createElement("div");
    div.className = "session";
    div.textContent = `${s.task} | Focused: ${Math.floor(s.elapsedMs / 60000)} min | Score: ${s.focusScore}`;
    historyList.appendChild(div);

    labels.push(i + 1);
    scores.push(s.focusScore);
  });

  renderChart(labels, scores);
}

function renderChart(labels, data) {
  const ctx = document.getElementById("focusChart").getContext("2d");

  if (chart) chart.destroy();

  chart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: "Focus Score",
        data,
        borderColor: "#6366f1",
        backgroundColor: "rgba(99,102,241,0.2)",
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      scales: {
        y: {
          min: 0,
          max: 100
        }
      }
    }
  });
}

function saveSession(s) {
  const sessions = JSON.parse(localStorage.getItem("sessions") || "[]");
  sessions.push(s);
  localStorage.setItem("sessions", JSON.stringify(sessions));
  loadHistory();
}

function formatTime(ms) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const m = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const s = String(totalSeconds % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function updateRing(progress) {
  const offset = CIRCUMFERENCE - (progress * CIRCUMFERENCE);
  ring.style.strokeDashoffset = offset;
}

function updateIdle() {
  if (!session) return;
  clearTimeout(idleTimeout);

  if (session.isIdle) {
    session.isIdle = false;
    statusDisplay.textContent = "Focused";
  }

  idleTimeout = setTimeout(() => {
    session.isIdle = true;
    statusDisplay.textContent = "Idle";
    session.idleStart = Date.now();
  }, session.idleThreshold * 1000);
}

function handleVisibility() {
  if (!session) return;

  if (document.visibilityState === "hidden") {
    session.distractionCount++;
    distractionsDisplay.textContent = session.distractionCount;
    statusDisplay.textContent = "Tab Switched";
  } else {
    statusDisplay.textContent = session.isIdle ? "Idle" : "Focused";
  }
}

function startSession() {
  const task = taskInput.value.trim();
  const minutes = parseInt(timeInput.value);
  const idleThreshold = parseInt(idleInput.value);

  if (!task || !minutes || !idleThreshold) {
    alert("Fill all fields before starting session.");
    return;
  }

  const plannedMs = minutes * 60 * 1000;

  session = {
    id: Date.now(),
    task,
    plannedDurationMs: plannedMs,
    startTime: Date.now(),
    endTime: null,
    elapsedMs: 0,
    distractionCount: 0,
    idleMs: 0,
    idleThreshold,
    isIdle: false,
    focusScore: 0
  };

  startBtn.disabled = true;
  stopBtn.disabled = false;

  statusDisplay.textContent = "Focused";
  distractionsDisplay.textContent = "0";
  idleTimeDisplay.textContent = "0";
  updateRing(0);

  document.addEventListener("mousemove", updateIdle);
  document.addEventListener("keydown", updateIdle);
  document.addEventListener("visibilitychange", handleVisibility);

  updateIdle();

  timerInterval = setInterval(() => {
    const now = Date.now();
    session.elapsedMs = now - session.startTime;
    const remaining = session.plannedDurationMs - session.elapsedMs;
    const progress = session.elapsedMs / session.plannedDurationMs;

    if (session.isIdle && session.idleStart) {
      session.idleMs += now - session.idleStart;
      session.idleStart = now;
      idleTimeDisplay.textContent = Math.floor(session.idleMs / 1000);
    }

    timerDisplay.textContent = formatTime(remaining);
    updateRing(progress);

    if (remaining <= 0) {
      stopSession();
    }
  }, 1000);
}

function stopSession() {
  if (!session) return;

  clearInterval(timerInterval);
  clearTimeout(idleTimeout);

  document.removeEventListener("mousemove", updateIdle);
  document.removeEventListener("keydown", updateIdle);
  document.removeEventListener("visibilitychange", handleVisibility);

  session.endTime = Date.now();

  const focusedMs = Math.max(0, session.elapsedMs - session.idleMs);

  let score = Math.floor((focusedMs / session.plannedDurationMs) * 100);
  score -= session.distractionCount * 5;
  score = Math.max(0, Math.min(100, score));

  session.focusScore = score;
  saveSession(session);

  session = null;
  startBtn.disabled = false;
  stopBtn.disabled = true;
  statusDisplay.textContent = "Idle";
  timerDisplay.textContent = "00:00";
  updateRing(0);
}

resetBtn.addEventListener("click", () => {
  if (confirm("Clear all session logs?")) {
    localStorage.removeItem("sessions");
    loadHistory();
  }
});

startBtn.addEventListener("click", startSession);
stopBtn.addEventListener("click", stopSession);

loadHistory();
