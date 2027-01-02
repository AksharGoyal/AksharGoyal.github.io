// Draws the page from spikes.json, which the wiki-spikes pipeline publishes every day.

import {
  barWidth,
  dayToX,
  isOutdated,
  linePath,
  readable,
  roundUp,
  shortNumber,
  topSpikes,
  viewsText,
  viewsToY,
  wholeNumber,
} from "./wiki-spikes-logic.js";

/** @typedef {import("./wiki-spikes-logic.js").Spike} Spike */

/**
 * One way to order the spikes.
 * @typedef {object} Ranking
 * @property {"rank" | "extra_rank"} rank - the field with each spike's place
 * @property {"ratio" | "extra_views"} value - the field the bars show
 * @property {(value: number) => string} label - writes a bar's value
 * @property {string} help - what the values mean
 */

const DATA_URL = "https://akshargoyal.github.io/wiki-spikes/spikes.json";
const SUMMARY_URL = "https://en.wikipedia.org/api/rest_v1/page/summary/";
const HEIGHT = 240;
const MARGIN = { top: 24, right: 16, bottom: 24, left: 48 };

/** @type {Record<string, Ranking>} */
const RANKINGS = {
  ratio: {
    rank: "rank",
    value: "ratio",
    label: (value) => `${wholeNumber(value)}×`,
    help: "100× means 100 times the article's normal daily views.",
  },
  extra: {
    rank: "extra_rank",
    value: "extra_views",
    label: (value) => `+${shortNumber(value)}`,
    help: "+100K means 100,000 more views than on a normal day.",
  },
};

/**
 * Return the page's element with this id.
 *
 * @param {string} id
 * @returns {any}
 */
function byId(id) {
  return document.getElementById(id);
}

/**
 * Return the contents of spikes.json.
 *
 * @returns {Promise<{days: string[], spikes: Spike[]}>}
 * @throws {Error} if the file can't be loaded
 */
async function loadChart() {
  const response = await fetch(DATA_URL);
  if (!response.ok) {
    throw new Error(`spikes.json returned ${response.status}`);
  }
  return response.json();
}

/**
 * Return a new HTML element with its text and class.
 *
 * @param {string} tag
 * @param {string} [text]
 * @param {string} [className]
 * @returns {HTMLElement}
 */
function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text; // never innerHTML: titles come from outside
  node.className = className;
  return node;
}

/**
 * Add an SVG shape to parent, and return it.
 *
 * @param {Element} parent
 * @param {string} tag
 * @param {Record<string, string | number>} attributes
 * @param {string} [text]
 * @returns {SVGElement}
 */
function shape(parent, tag, attributes, text = "") {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [name, value] of Object.entries(attributes)) {
    node.setAttribute(name, value);
  }
  node.textContent = text;
  parent.append(node);
  return node;
}

/**
 * Replace the bars with one per spike. Choosing a bar calls onSelect with its spike.
 *
 * Preconditions:
 * - spikes is not empty, and is in the ranking's order
 *
 * @param {Spike[]} spikes
 * @param {Ranking} ranking
 * @param {(spike: Spike) => void} onSelect
 */
function drawBars(spikes, ranking, onSelect) {
  const biggest = spikes[0][ranking.value];
  byId("bars").replaceChildren();
  for (const spike of spikes) {
    const value = spike[ranking.value];
    const button = element("button");
    const track = element("span", "", "track");
    const bar = element("span", "", "bar");
    bar.style.width = `${barWidth(value, biggest)}%`;
    track.append(bar, element("span", ranking.label(value), "value"));
    button.append(element("span", readable(spike.title), "title"), track);
    button.title = `${wholeNumber(spike.views)} views, normally ${wholeNumber(spike.baseline)}`;

    button.addEventListener("click", () => {
      for (const other of byId("bars").querySelectorAll("button")) {
        other.setAttribute("aria-pressed", other === button);
      }
      onSelect(spike);
    });

    const item = element("li");
    item.append(button);
    byId("bars").append(item);
  }
}

/**
 * Draw one article's daily views as a line, with a tooltip for the nearest day.
 *
 * Preconditions:
 * - days and history have the same length
 * - at least one day in history is not null
 *
 * @param {string[]} days
 * @param {(number | null)[]} history
 */
function drawLine(days, history) {
  const chart = byId("line-chart");
  const plotWidth = chart.clientWidth - MARGIN.left - MARGIN.right;
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const axisMax = roundUp(Math.max(...history));
  const points = history.map((views, index) => ({
    day: days[index],
    views,
    x: dayToX(index, days.length, plotWidth),
    y: viewsToY(views ?? 0, axisMax, plotHeight),
  }));

  chart.replaceChildren();
  const svg = shape(chart, "svg", {
    role: "img",
    "aria-labelledby": "line-title",
  });
  const plot = shape(svg, "g", {
    transform: `translate(${MARGIN.left},${MARGIN.top})`,
  });
  for (const value of [0, axisMax / 2, axisMax]) {
    const y = viewsToY(value, axisMax, plotHeight);
    shape(plot, "line", { class: "grid", x2: plotWidth, y1: y, y2: y });
    shape(
      plot,
      "text",
      { x: -8, y: y + 4, "text-anchor": "end" },
      shortNumber(value),
    );
  }
  shape(plot, "text", { y: plotHeight + 20 }, days[0]);
  shape(
    plot,
    "text",
    { x: plotWidth, y: plotHeight + 20, "text-anchor": "end" },
    days.at(-1),
  );

  const guide = shape(plot, "line", {
    class: "grid",
    y2: plotHeight,
    visibility: "hidden",
  });
  shape(plot, "path", { class: "line", d: linePath(points) });
  // A day with a gap on both sides has no line, so it needs a dot to be seen
  points.forEach((point, index) => {
    const alone =
      (points[index - 1]?.views ?? null) === null &&
      (points[index + 1]?.views ?? null) === null;
    const last = index === points.length - 1;
    if (point.views !== null && (alone || last)) {
      shape(plot, "circle", { class: "dot", cx: point.x, cy: point.y, r: 5 });
    }
  });

  const tooltip = element("div", "", "tooltip");
  tooltip.hidden = true;
  chart.append(tooltip);
  chart.onpointermove = (event) => {
    const across =
      event.clientX - chart.getBoundingClientRect().left - MARGIN.left;
    const nearest = Math.round((across / plotWidth) * (days.length - 1));
    const point = points[Math.min(Math.max(nearest, 0), days.length - 1)];
    guide.setAttribute("x1", point.x);
    guide.setAttribute("x2", point.x);
    guide.setAttribute("visibility", "visible");
    tooltip.replaceChildren(
      element("strong", viewsText(point.views)),
      point.day,
    );
    tooltip.hidden = false;
    const left = MARGIN.left + point.x;
    const fits = left + 8 + tooltip.offsetWidth <= chart.clientWidth;
    tooltip.style.left = `${fits ? left + 8 : left - 8 - tooltip.offsetWidth}px`;
  };
  chart.onpointerleave = () => {
    tooltip.hidden = true;
    guide.setAttribute("visibility", "hidden");
  };
}

/**
 * Return the opening sentences of a Wikipedia article.
 *
 * @param {string} title
 * @returns {Promise<string>}
 * @throws {Error} if Wikipedia doesn't answer with the article
 *
 * @example
 * await loadSummary("Tugan_Sokhiev"); // "Tugan Taymurazovich Sokhiev is a Russian conductor."
 */
async function loadSummary(title) {
  const response = await fetch(SUMMARY_URL + encodeURIComponent(title));
  if (!response.ok) {
    throw new Error(`The summary of ${title} returned ${response.status}`);
  }
  const { extract } = await response.json();
  return extract;
}

/**
 * Show the article's opening sentences, or nothing if they can't be loaded.
 *
 * @param {string} title
 */
async function showSummary(title) {
  const summary = byId("summary");
  summary.textContent = "";
  summary.dataset.title = title;
  try {
    const text = await loadSummary(title);
    // A slow answer for an earlier choice must not replace the newest one
    if (summary.dataset.title === title) summary.textContent = text;
  } catch (error) {
    console.error(error); // the charts still work without it
  }
}

/**
 * Show one article's heading, line and table.
 *
 * @param {string[]} days
 * @param {Spike} spike
 */
function showArticle(days, spike) {
  byId("line-title").textContent = `Daily views: ${readable(spike.title)}`;
  byId("line-summary").textContent =
    `${viewsText(spike.views)} on ${days.at(-1)}, ${wholeNumber(spike.ratio)}× the normal ${wholeNumber(spike.baseline)}.`;
  byId("article-link").href =
    `https://en.wikipedia.org/wiki/${encodeURIComponent(spike.title)}`;
  showSummary(spike.title);
  drawLine(days, spike.history);

  const rows = days.map((day, index) => {
    const views = spike.history[index];
    const row = element("tr");
    row.append(
      element("td", day),
      element("td", views === null ? "Under 100" : wholeNumber(views)),
    );
    return row;
  });
  byId("line-table").replaceChildren(...rows.reverse());
}

/** Load the data, draw the bars, and show the first article. */
async function main() {
  const { days, spikes } = await loadChart();
  byId("newest-day").textContent = days.at(-1);
  byId("outdated").hidden = !isOutdated(days.at(-1), new Date());

  let selected;
  const showRanking = (name) => {
    const ranking = RANKINGS[name];
    const top = topSpikes(spikes, ranking.rank);
    byId("ranking-help").textContent = ranking.help;
    drawBars(top, ranking, (spike) => {
      selected = spike;
      showArticle(days, spike);
    });
    // Keep the chosen article if it is in this ranking too
    const index = Math.max(top.indexOf(selected), 0);
    byId("bars").querySelectorAll("button")[index].click();
  };
  byId("rankings").addEventListener("change", (event) => {
    showRanking(event.target.value);
  });
  // A browser may restore an earlier choice when the page is reloaded
  showRanking(byId("rankings").querySelector(":checked").value);
  addEventListener("resize", () => drawLine(days, selected.history));
}

main().catch((error) => {
  console.error(error);
  byId("error").textContent =
    "The chart could not be loaded. Please try again later.";
  byId("error").hidden = false;
});
