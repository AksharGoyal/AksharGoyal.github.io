const API = "https://webhook-relay-demo.fastapicloud.dev";
const PAYMENTS = 200;
const HELD = 5; // the worker takes up to 5 payments at a time
const POLL = 500;
const FLIGHT = 700;

const sendButton = document.querySelector("#send");
const crashButton = document.querySelector("#crash");
const message = document.querySelector("#message");
const stage = document.querySelector("#stage");
const queue = document.querySelector("#queue");
const slots = document.querySelector("#slots");
const ledger = document.querySelector("#ledger");
const log = document.querySelector("#log");
const savedText = document.querySelector("#saved");
const waitingText = document.querySelector("#waiting");
const repeatsText = document.querySelector("#repeats");
const workerText = document.querySelector("#worker");

let earlierRepeats = 0; // the API counts repeats across runs; the page shows one run
let crashes = 0;
let crashing = false;
let shown = { saved: 0, repeats: 0, worker: "Not started" };
let startedAt = Date.now();

const calm = matchMedia("(prefers-reduced-motion: reduce)");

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
  shown = { saved: 0, repeats: 0, worker: shown.worker };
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

// Show the latest run, and animate what changed since the last look.
function show(status) {
  const started = status.sent > 0;
  const saved = started ? PAYMENTS - status.waiting : 0;
  const repeats = Math.max(0, status.repeats - earlierRepeats);
  const worker = workerState(status);
  const added = Math.max(0, saved - shown.saved);
  const step = added > 0 ? POLL / added : 0;
  const delayOf = (index) =>
    index >= shown.saved && index < saved ? (index - shown.saved) * step : 0;

  // Opening the page partway through a run would launch far too many
  if (added <= 40) {
    for (let index = shown.saved; index < saved; index += 1) {
      const slot = slots.children[index % HELD];
      fly([queue.children[index], slot, ledger.children[index]], {
        delay: delayOf(index),
      });
    }
  }
  fill(queue, (index) => started && index >= saved, delayOf);
  fill(
    ledger,
    (index) => index < saved,
    (index) => (index >= shown.saved ? delayOf(index) + FLIGHT : 0),
  );
  fill(
    slots,
    () => status.worker_running && status.waiting > 0,
    () => 0,
  );

  if (shown.worker === "Running" && worker === "Stopped") {
    crashes += 1;
    note("The worker was killed. RabbitMQ takes back what it was holding.");
    const front = queue.children[Math.min(saved, PAYMENTS - 1)];
    for (const slot of slots.children) fly([slot, front]);
  }
  if (shown.worker === "Stopped" && worker === "Running") {
    note("A new worker started.");
  }
  if (repeats > shown.repeats) {
    const count = repeats - shown.repeats;
    note(
      `${count} ${count === 1 ? "payment" : "payments"} arrived a second time. The ledger already had the IDs, so it skipped them.`,
    );
    const front = queue.children[Math.min(saved, PAYMENTS - 1)];
    for (let n = 0; n < Math.min(count, HELD); n += 1) {
      fly([front, slots.children[n], ledger.children[Math.max(0, saved - 1)]], {
        delay: n * 80,
        repeat: true,
      });
    }
  }

  savedText.textContent = `$${saved}`;
  waitingText.textContent = status.waiting;
  repeatsText.textContent = repeats;
  workerText.textContent = worker;
  stage.classList.toggle("is-stopped", worker === "Stopped");
  stage.classList.toggle("has-repeats", repeats > 0);
  crashButton.disabled =
    crashing || status.waiting === 0 || !status.worker_running;
  shown = { saved, repeats, worker };
}

// Describe how the run ended.
function summary(status) {
  const repeats = Math.max(0, status.repeats - earlierRepeats);
  if (crashes === 0) {
    return "All 200 payments were saved. Send them again, and crash the worker before it finishes.";
  }
  if (repeats === 0) {
    return "The worker crashed, but it wasn't holding any saved payments, so none were delivered twice. The balance grew by exactly $200.";
  }
  const times =
    repeats === 1 ? "1 repeat delivery" : `${repeats} repeat deliveries`;
  return `The crash caused ${times}, and the balance still grew by exactly $200.`;
}

// Update the page until every payment is saved.
async function followRun() {
  let failures = 0;
  let last = { waiting: PAYMENTS, changedAt: Date.now() };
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
      note("Every payment is saved: exactly $200.");
      return summary(final);
    }
    if (status.waiting !== last.waiting) {
      last = { waiting: status.waiting, changedAt: Date.now() };
    } else if (Date.now() - last.changedAt > 60_000) {
      return "This run is taking longer than usual. Reload the page to check on it.";
    }
    await wait(POLL);
  }
}

async function followAndReport() {
  sendButton.disabled = true;
  try {
    message.textContent = await followRun();
  } catch (error) {
    console.error(error);
    message.textContent = "Lost contact with the demo. Reload the page.";
  } finally {
    sendButton.disabled = false;
    crashButton.disabled = true;
  }
}

sendButton.addEventListener("click", async () => {
  sendButton.disabled = true;
  message.textContent = "Sending 200 payments…";
  try {
    const before = await getStatus();
    const response = await request("/runs", "POST");
    if (response.status === 429) {
      message.textContent =
        "This demo has used up its runs for today. Try again tomorrow.";
      return;
    }
    if (!response.ok && response.status !== 409) {
      throw new Error(`Status ${response.status}`);
    }
    earlierRepeats = before.repeats;
    crashes = 0;
    clearRun();
    note("RabbitMQ has 200 payments.");
    message.textContent = response.ok
      ? "The worker is delivering them. Crash it before it finishes."
      : "Someone else has just started a run. You can watch it, or crash it.";
    await followAndReport();
  } catch (error) {
    console.error(error);
    message.textContent = "Can't reach the demo. Try again later.";
  } finally {
    sendButton.disabled = false;
  }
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

// Get the page ready, and join a run that is already going.
async function start() {
  for (const [squares, count] of [
    [queue, PAYMENTS],
    [slots, HELD],
    [ledger, PAYMENTS],
  ]) {
    for (let n = 0; n < count; n += 1) {
      squares.append(document.createElement("span"));
    }
  }
  const waking = setTimeout(() => {
    message.textContent = "Waking up the demo. This can take a few seconds.";
  }, 1000);
  try {
    const status = await getStatus();
    clearTimeout(waking);
    earlierRepeats = status.repeats;
    if (status.waiting > 0) {
      message.textContent =
        "Someone else's run is going. You can watch it, or crash it.";
      clearRun();
      note("You joined partway through a run.");
      await followAndReport();
      return;
    }
    shown.worker = workerState(status);
    workerText.textContent = shown.worker;
    message.textContent = "The demo is ready.";
    sendButton.disabled = false;
  } catch (error) {
    clearTimeout(waking);
    console.error(error);
    message.textContent = "Can't reach the demo. Try again later.";
  }
}

start();
