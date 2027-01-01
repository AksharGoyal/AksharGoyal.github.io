const API = "https://crash-safe-payments.fastapicloud.dev";
const MAX_SQUARES = 200;
const POLL = 500;
const FLIGHT = 1000;
const SWEEP = 600; // how long a comparison takes to fill its new squares

const sendButton = document.querySelector("#send");
const crashButton = document.querySelector("#crash");
const offlineButton = document.querySelector("#offline");
const countInput = document.querySelector("#count");
const countValue = document.querySelector("#count-value");
const estimate = document.querySelector("#estimate");
const scenarioInputs = document.querySelectorAll("[name=scenario]");
const crashPanel = document.querySelector("#crash-panel");
const comparePanel = document.querySelector("#compare-panel");
const lanes = document.querySelector("#lanes");
const laneScale = document.querySelector("#lane-scale");
const raceButton = document.querySelector("#race");
const goalText = document.querySelector("#goal");
const scaleText = document.querySelector("#scale");
const prefetchInput = document.querySelector("#prefetch");
const prefetchValue = document.querySelector("#prefetch-value");
const brokenInput = document.querySelector("#broken");
const message = document.querySelector("#message");
const stage = document.querySelector("#stage");
const queue = document.querySelector("#queue");
const slots = document.querySelector("#slots");
const ledger = document.querySelector("#ledger");
const log = document.querySelector("#log");
const savedText = document.querySelector("#saved");
const waitingText = document.querySelector("#waiting");
const repeatsText = document.querySelector("#repeats");
const retryBox = document.querySelector("#retry");
const retryingText = document.querySelector("#retrying");
const deadBox = document.querySelector("#dead");
const failedText = document.querySelector("#failed");
const offlineNote = document.querySelector("#offline-note");
const workerText = document.querySelector("#worker");

let earlierRepeats = 0; // the API counts repeats across runs; the page shows one run
let crashes = 0;
let crashing = false;
let usedOffline = false;
let following = false;
const nothing = { saved: 0, repeats: 0, retrying: 0, failed: 0, online: true };
let shown = { ...nothing, worker: "Not started" };
let startedAt = Date.now();

const calm = matchMedia("(prefers-reduced-motion: reduce)");

const number = (value) => value.toLocaleString("en-US");

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Call the API. The first call can be slow, because an idle demo has to wake up.
async function request(path, method = "GET") {
  return fetch(API + path, { method, signal: AbortSignal.timeout(60_000) });
}

async function getStatus() {
  const response = await request("/status");
  if (!response.ok) throw new Error(`Status ${response.status}`);
  return response.json();
}

// The number of payments in the latest run.
function countOf(status) {
  return status.count || 200;
}

function workerState({ sent, worker_running }) {
  if (worker_running) return "Running";
  return sent > 0 ? "Stopped" : "Not started";
}

// Add a line to the log, with the time since the run started.
function note(text) {
  const time = document.createElement("time");
  time.textContent = `${((Date.now() - startedAt) / 1000).toFixed(1)} s`;
  const line = document.createElement("li");
  line.append(time, text);
  log.append(line);
}

function clearRun() {
  startedAt = Date.now();
  log.replaceChildren();
  usedOffline = false;
  shown = { ...nothing, worker: shown.worker };
}

// Move a small square through the middle of each element in turn.
function fly(elements, { delay = 0, repeat = false } = {}) {
  if (calm.matches) return;
  const origin = stage.getBoundingClientRect();
  const flyer = document.createElement("span");
  flyer.className = repeat ? "flyer is-repeat" : "flyer";
  stage.append(flyer);
  const half = flyer.offsetWidth / 2;
  const frames = elements.map((element) => {
    const box = element.getBoundingClientRect();
    const x = box.left + box.width / 2 - origin.left - half;
    const y = box.top + box.height / 2 - origin.top - half;
    return { transform: `translate(${x}px, ${y}px)` };
  });
  if (repeat) frames.at(-1).opacity = 0; // the ledger doesn't keep a repeat
  const flight = flyer.animate(frames, {
    delay,
    duration: repeat ? FLIGHT * 2 : FLIGHT,
    easing: "ease-in-out",
    fill: "backwards",
  });
  flight.finished.finally(() => flyer.remove());
}

// Fill the first or last squares, changing the new ones one after another.
function fill(squares, isFull, delayOf) {
  [...squares.children].forEach((square, index) => {
    square.style.setProperty("--delay", `${delayOf(index)}ms`);
    square.classList.toggle("is-full", isFull(index));
  });
}

// Make an element hold this many squares.
function drawSquares(squares, count) {
  while (squares.children.length > count) squares.lastChild.remove();
  while (squares.children.length < count) {
    squares.append(document.createElement("span"));
  }
}

// Show the controls of one scenario: crashing a worker, or comparing two.
function showScenario(comparing) {
  for (const input of scenarioInputs) {
    input.checked = (input.value === "compare") === comparing;
  }
  crashPanel.hidden = comparing;
  comparePanel.hidden = !comparing;
  stage.hidden = comparing;
  lanes.hidden = !comparing;
}

// Show the chosen settings, and the shortest time a run with them takes.
function showSettings() {
  const count = Number(countInput.value);
  const prefetch = Number(prefetchInput.value);
  countValue.textContent = number(count);
  prefetchValue.textContent = prefetch;
  sendButton.textContent = `Send ${number(count)} payments`;
  raceButton.textContent = `Send ${number(count)} payments to each`;
  // The API adds 0.4 seconds to each delivery, or less to keep long runs short.
  const seconds = Math.ceil(Math.min((count * 0.4) / prefetch, 120)) + 1;
  estimate.textContent = `This run takes at least ${seconds} seconds.`;
}

// Show how far each worker of a comparison is, and what it has measured.
function showComparison(status) {
  const total = countOf(status);
  const each = Math.ceil(total / MAX_SQUARES);
  const size = Math.ceil(total / each);
  const arrived = total - status.arriving;
  laneScale.hidden = each === 1;
  laneScale.textContent = `Each square is ${each} payments.`;
  for (const name of ["pull", "push"]) {
    const lane = status[name];
    const { delivered } = lane;
    const texts = {
      delivered: number(delivered),
      waiting: number(arrived - delivered),
      typical: `${number(lane.typical_wait_ms)} ms`,
      longest: `${number(lane.longest_wait_ms)} ms`,
      empty: number(lane.empty_asks ?? 0),
    };
    for (const [part, text] of Object.entries(texts)) {
      document.querySelector(`#${name}-${part}`).textContent = text;
    }
    const squares = document.querySelector(`#${name}-squares`);
    drawSquares(squares, size);
    const full = delivered === total ? size : Math.floor(delivered / each);
    const held = Math.ceil((arrived - delivered) / each);
    const before = squares.querySelectorAll(".is-full").length;
    const step = SWEEP / Math.max(1, full - before);
    [...squares.children].forEach((square, index) => {
      const isNew = index >= before && index < full;
      square.style.setProperty(
        "--delay",
        `${isNew ? (index - before) * step : 0}ms`,
      );
      square.classList.toggle("is-full", index < full);
      square.classList.toggle("is-held", index >= full && index < full + held);
    });
  }
}

// Lock the settings during a run, and the other buttons outside one.
function updateControls(status) {
  const going = status.waiting > 0;
  for (const control of [
    ...scenarioInputs,
    countInput,
    prefetchInput,
    brokenInput,
    sendButton,
    raceButton,
  ]) {
    control.disabled = following;
  }
  crashButton.disabled = crashing || !going || !status.worker_running;
  offlineButton.disabled = usedOffline || !going;
}

// Send a square along each path, one after another.
function flyAll(count, pathOf, options = {}) {
  if (count > 60) return; // the page was opened or hidden partway through a run
  for (let n = 0; n < count; n += 1) {
    fly(pathOf(n), { ...options, delay: (n * POLL) / count });
  }
}

// Add what changed since the last look to the log.
function noteChanges(now) {
  if (shown.worker === "Running" && now.worker === "Stopped") {
    crashes += 1;
    note("The worker was killed. RabbitMQ takes back what it was holding.");
  }
  if (shown.worker === "Stopped" && now.worker === "Running") {
    note("A new worker started.");
  }
  if (now.repeats > shown.repeats) {
    const count = now.repeats - shown.repeats;
    note(
      `${count} ${count === 1 ? "payment" : "payments"} arrived a second time. The ledger already had ${count === 1 ? "its ID" : "their IDs"}, so it skipped ${count === 1 ? "it" : "them"}.`,
    );
  }
  if (now.failed > shown.failed) {
    note("The ledger can't accept the broken payment, so it is set aside.");
  }
  if (shown.online && !now.online) {
    note("The ledger went offline. RabbitMQ keeps what it refuses for later.");
  }
  if (!shown.online && now.online) note("The ledger is back online.");
  if (shown.retrying > 0 && now.retrying === 0) {
    note("Every refused payment has been delivered.");
  }
}

// Show the latest run, and animate what changed since the last look.
function show(status) {
  showScenario(status.comparing ?? false);
  if (status.comparing) {
    showComparison(status);
    updateControls(status);
    return;
  }
  const started = status.sent > 0;
  const total = countOf(status);
  const each = Math.ceil(total / MAX_SQUARES); // payments per square
  const size = Math.ceil(total / each);
  const inSquares = (payments) =>
    payments === total ? size : Math.floor(payments / each);
  const now = {
    saved: started ? total - status.waiting : 0,
    repeats: Math.max(0, status.repeats - earlierRepeats),
    retrying: status.retrying ?? 0,
    failed: status.failed ?? 0,
    online: status.ledger_online ?? true,
    worker: workerState(status),
  };
  const queued = started
    ? Math.max(0, status.waiting - now.retrying - (status.arriving ?? 0))
    : 0;
  drawSquares(queue, size);
  drawSquares(ledger, size);
  drawSquares(
    slots,
    started ? (status.prefetch ?? 5) : Number(prefetchInput.value),
  );
  noteChanges(now);

  const queuedSquares = Math.ceil(queued / each);
  const front = queue.children[Math.min(size - queuedSquares, size - 1)];
  const slotOf = (n) => slots.children[n % slots.children.length];
  const saved = inSquares(shown.saved);
  const savedNow = inSquares(now.saved);
  const added = Math.max(0, savedNow - saved);
  const refused = Math.ceil(Math.max(0, now.retrying - shown.retrying) / each);
  const returned = Math.ceil(Math.max(0, shown.retrying - now.retrying) / each);
  flyAll(added, (n) => [
    n < returned ? retryBox : front,
    slotOf(n),
    ledger.children[saved + n],
  ]);
  flyAll(refused, (n) => [front, slotOf(n), retryBox], { repeat: true });
  flyAll(Math.max(0, now.failed - shown.failed), (n) => [
    front,
    slotOf(n),
    deadBox,
  ]);
  flyAll(
    Math.max(0, now.repeats - shown.repeats),
    (n) => [front, slotOf(n), ledger.children[Math.max(0, savedNow - 1)]],
    { repeat: true },
  );
  if (shown.worker === "Running" && now.worker === "Stopped") {
    for (const slot of slots.children) fly([slot, front]);
  }

  const step = added > 0 ? POLL / added : 0;
  fill(
    queue,
    (index) => index >= size - queuedSquares,
    () => 0,
  );
  fill(
    ledger,
    (index) => index < savedNow,
    (index) => (index >= saved ? (index - saved) * step + FLIGHT : 0),
  );
  fill(
    slots,
    (index) => status.worker_running && index < queued,
    () => 0,
  );

  savedText.textContent = `$${number(now.saved)}`;
  goalText.textContent = `$${number(total)}`;
  scaleText.hidden = each === 1;
  scaleText.textContent = `Each square is ${each} payments.`;
  waitingText.textContent = number(queued);
  repeatsText.textContent = now.repeats;
  retryingText.textContent = now.retrying;
  failedText.textContent = now.failed;
  workerText.textContent = now.worker;
  offlineNote.hidden = now.online;
  retryBox.classList.toggle("is-active", now.retrying > 0);
  deadBox.classList.toggle("is-active", now.failed > 0);
  stage.classList.toggle("is-stopped", now.worker === "Stopped");
  stage.classList.toggle("is-offline", !now.online);
  stage.classList.toggle("has-repeats", now.repeats > 0);
  shown = now;
  updateControls(status);
}

// Describe how the run ended.
function summary(status) {
  const repeats = Math.max(0, status.repeats - earlierRepeats);
  const total = `$${number(countOf(status))}`;
  if (status.comparing) {
    return `A payment typically waited ${number(status.pull.typical_wait_ms)} ms with pull, and ${number(status.push.typical_wait_ms)} ms with push.`;
  }
  if (crashes === 0 && usedOffline) {
    return `The ledger was offline for a while, and the balance still grew by exactly ${total}.`;
  }
  if (crashes === 0) {
    return `All ${number(countOf(status))} payments were saved. Send them again, and crash the worker before it finishes.`;
  }
  if (repeats === 0) {
    return `The worker crashed, but it wasn't holding any saved payments, so none were delivered twice. The balance grew by exactly ${total}.`;
  }
  const times =
    repeats === 1 ? "1 repeat delivery" : `${repeats} repeat deliveries`;
  return `The crash caused ${times}, and the balance still grew by exactly ${total}.`;
}

// Update the page until every payment is saved.
async function followRun() {
  let failures = 0;
  let last = { waiting: null, changedAt: Date.now() };
  while (true) {
    let status;
    try {
      status = await getStatus();
      failures = 0;
    } catch (error) {
      failures += 1;
      if (failures === 5) throw error;
      await wait(1000);
      continue;
    }
    if (status.sent === 0) {
      shown.worker = "Not started";
      show(status);
      return "The demo restarted, so its balance is back to $0. Send the payments again.";
    }
    show(status);
    if (status.waiting === 0 && !crashing) {
      await wait(1000); // the last repeats can arrive just after the last save
      const final = await getStatus();
      show(final);
      const saved = countOf(final) * (final.comparing ? 2 : 1);
      note(`Every payment is saved: exactly $${number(saved)}.`);
      return summary(final);
    }
    if (status.waiting !== last.waiting) {
      last = { waiting: status.waiting, changedAt: Date.now() };
    } else if (Date.now() - last.changedAt > 60_000) {
      return "This run is taking longer than usual. Reload the page to check on it.";
    }
    await wait(status.comparing ? POLL / 2 : POLL);
  }
}

async function followAndReport() {
  following = true;
  try {
    message.textContent = await followRun();
  } catch (error) {
    console.error(error);
    message.textContent = "Lost contact with the demo. Reload the page.";
  } finally {
    following = false;
    updateControls({ waiting: 0 });
  }
}

countInput.addEventListener("input", showSettings);

prefetchInput.addEventListener("input", () => {
  showSettings();
  drawSquares(slots, Number(prefetchInput.value));
});

for (const input of scenarioInputs) {
  input.addEventListener("change", () =>
    showScenario(input.value === "compare"),
  );
}

// Start a run, or join the one that is already going, and follow it to the end.
async function startRun(path, startNote, startMessage) {
  following = true;
  updateControls({ waiting: 0 });
  message.textContent = "Starting the run…";
  try {
    const before = await getStatus();
    const response = await request(path, "POST");
    if (response.status === 429) {
      message.textContent =
        "There aren't enough payments left for today. Try fewer, or come back tomorrow.";
      return;
    }
    if (!response.ok && response.status !== 409) {
      throw new Error(`Status ${response.status}`);
    }
    earlierRepeats = before.repeats;
    crashes = 0;
    clearRun();
    note(response.ok ? startNote : "You joined someone else's run.");
    message.textContent = response.ok
      ? startMessage
      : "Someone else has just started a run. You can watch it here.";
    await followAndReport();
  } catch (error) {
    console.error(error);
    message.textContent = "Can't reach the demo. Try again later.";
  } finally {
    following = false;
    updateControls({ waiting: 0 });
  }
}

sendButton.addEventListener("click", () => {
  const settings = new URLSearchParams({
    count: countInput.value,
    prefetch: prefetchInput.value,
    broken: brokenInput.checked,
  });
  startRun(
    `/runs?${settings}`,
    `RabbitMQ has ${number(Number(countInput.value))} payments.`,
    "The worker is delivering them. Crash it before it finishes.",
  );
});

raceButton.addEventListener("click", () => {
  const count = number(Number(countInput.value));
  startRun(
    `/comparisons?count=${countInput.value}`,
    `Each worker will get ${count} payments, once both have started.`,
    "The payments are arriving. The amber ones are waiting for a worker.",
  );
});

crashButton.addEventListener("click", async () => {
  crashing = true;
  crashButton.disabled = true;
  message.textContent =
    "Crashing the worker. A new one starts two seconds later.";
  try {
    const response = await request("/crash", "POST");
    if (response.ok) {
      message.textContent =
        "A new worker is running. RabbitMQ is giving it the unfinished payments.";
    } else {
      message.textContent = "The worker had already stopped.";
    }
  } catch (error) {
    console.error(error);
    message.textContent = "Couldn't crash the worker. Try again.";
  } finally {
    crashing = false;
  }
});

offlineButton.addEventListener("click", async () => {
  usedOffline = true;
  offlineButton.disabled = true;
  try {
    const response = await request("/offline", "POST");
    message.textContent = response.ok
      ? "The ledger is refusing payments for 5 seconds. They are tried again after 10."
      : "The ledger can go offline only once, during a run.";
  } catch (error) {
    console.error(error);
    usedOffline = false;
    message.textContent = "Couldn't take the ledger offline. Try again.";
  }
});

// Get the page ready, and join a run that is already going.
async function start() {
  drawSquares(queue, MAX_SQUARES);
  drawSquares(ledger, MAX_SQUARES);
  drawSquares(document.querySelector("#pull-squares"), MAX_SQUARES);
  drawSquares(document.querySelector("#push-squares"), MAX_SQUARES);
  drawSquares(slots, Number(prefetchInput.value));
  showSettings();
  const waking = setTimeout(() => {
    message.textContent = "Waking up the demo. This can take a few seconds.";
  }, 1000);
  try {
    const status = await getStatus();
    clearTimeout(waking);
    earlierRepeats = status.repeats;
    if (status.waiting > 0) {
      message.textContent =
        "Someone else's run is going. You can watch it here.";
      clearRun();
      note("You joined partway through a run.");
      await followAndReport();
      return;
    }
    shown.worker = workerState(status);
    workerText.textContent = shown.worker;
    message.textContent = "The demo is ready.";
    updateControls({ waiting: 0 });
  } catch (error) {
    clearTimeout(waking);
    console.error(error);
    message.textContent = "Can't reach the demo. Try again later.";
  }
}

start();
