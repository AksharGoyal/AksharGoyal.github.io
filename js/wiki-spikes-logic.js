// The chart's decisions and sums. Nothing here reads or changes the page.

/**
 * One article in either top 10.
 * @typedef {object} Spike
 * @property {string} title - as Wikipedia stores it, with underscores
 * @property {number} views - on the newest day
 * @property {number} baseline - its median daily views over the previous 31 days
 * @property {number} ratio - views divided by baseline
 * @property {number} extra_views - views minus baseline
 * @property {number} rank - its place by ratio, from 1
 * @property {number} extra_rank - its place by extra views, from 1
 * @property {(number | null)[]} history - views per day, oldest first, null under 100
 */

/**
 * One day of an article's history, placed on the chart.
 * @typedef {object} Point
 * @property {string} day
 * @property {number | null} views
 * @property {number} x
 * @property {number} y
 */

const TOP_COUNT = 10;
const MAX_AGE_HOURS = 48;
const HOUR_MS = 60 * 60 * 1000;

/**
 * Return whether newestDay ended more than MAX_AGE_HOURS ago.
 *
 * @param {string} newestDay - such as "2027-01-01", in UTC
 * @param {Date} now
 * @returns {boolean}
 *
 * @example
 * isOutdated("2027-01-01", new Date("2027-01-03T07:00Z")); // false, it ended 31 hours ago
 * isOutdated("2027-01-01", new Date("2027-01-04T07:00Z")); // true, it ended 55 hours ago
 */
export function isOutdated(newestDay, now) {
  const dayEnd = Date.parse(newestDay) + 24 * HOUR_MS;
  return now.getTime() - dayEnd > MAX_AGE_HOURS * HOUR_MS;
}

/**
 * Return title with spaces instead of underscores.
 *
 * @param {string} title
 * @returns {string}
 *
 * @example
 * readable("Lemon_pig"); // "Lemon pig"
 */
export function readable(title) {
  return title.replaceAll("_", " ");
}

/**
 * Return value rounded to a whole number, with commas.
 *
 * @param {number} value
 * @returns {string}
 *
 * @example
 * wholeNumber(1412.03); // "1,412"
 */
export function wholeNumber(value) {
  return Math.round(value).toLocaleString("en");
}

/**
 * Return value in a short form for the axis.
 *
 * @param {number} value
 * @returns {string}
 *
 * @example
 * shortNumber(200000); // "200K"
 */
export function shortNumber(value) {
  return value.toLocaleString("en", { notation: "compact" });
}

/**
 * Return the top 10 spikes in one ranking, biggest first.
 *
 * @param {Spike[]} spikes
 * @param {"rank" | "extra_rank"} rank
 * @returns {Spike[]}
 *
 * @example
 * topSpikes([{ title: "B", rank: 2 }, { title: "C", rank: 11 }, { title: "A", rank: 1 }], "rank");
 * // [{ title: "A", rank: 1 }, { title: "B", rank: 2 }]
 */
export function topSpikes(spikes, rank) {
  return spikes
    .filter((spike) => spike[rank] <= TOP_COUNT)
    .sort((a, b) => a[rank] - b[rank]);
}

/**
 * Return a bar's width in percent, where the biggest value fills 100.
 *
 * Preconditions:
 * - 0 < value <= biggest
 *
 * @param {number} value
 * @param {number} biggest
 * @returns {number}
 *
 * @example
 * barWidth(50, 200); // 25
 */
export function barWidth(value, biggest) {
  return (value / biggest) * 100;
}

/**
 * Return how far across the plot a day goes: 0 for the first, plotWidth for the last.
 *
 * Preconditions:
 * - dayCount >= 2
 * - 0 <= index < dayCount
 *
 * @param {number} index
 * @param {number} dayCount
 * @param {number} plotWidth
 * @returns {number}
 *
 * @example
 * dayToX(0, 32, 620); // 0
 * dayToX(1, 32, 620); // 20
 * dayToX(31, 32, 620); // 620
 */
export function dayToX(index, dayCount, plotWidth) {
  return (index / (dayCount - 1)) * plotWidth;
}

/**
 * Return how far down the plot a value goes. SVG counts down from the top.
 *
 * Preconditions:
 * - 0 <= views <= axisMax, and axisMax > 0
 *
 * @param {number} views
 * @param {number} axisMax
 * @param {number} plotHeight
 * @returns {number}
 *
 * @example
 * viewsToY(0, 1000, 200); // 200
 * viewsToY(500, 1000, 200); // 100
 * viewsToY(1000, 1000, 200); // 0
 */
export function viewsToY(views, axisMax, plotHeight) {
  return plotHeight - (views / axisMax) * plotHeight;
}

/**
 * Return the next round number at or above value.
 *
 * Preconditions:
 * - value > 0
 *
 * @param {number} value
 * @returns {number}
 *
 * @example
 * roundUp(90323); // 100000
 * roundUp(141203); // 200000
 */
export function roundUp(value) {
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 4, 6, 8, 10].find((step) => step * power >= value) * power;
}

/**
 * Return the SVG path through points, starting a new line after each missing day.
 *
 * "M" moves to a position without drawing, and "L" draws a line to it.
 *
 * @param {Point[]} points
 * @returns {string}
 *
 * @example
 * linePath([
 *   { day: "2026-12-30", views: 500, x: 0, y: 9 },
 *   { day: "2026-12-31", views: 900, x: 5, y: 2 },
 * ]); // "M0,9L5,2"
 */
export function linePath(points) {
  return points
    .map((point, index) => {
      if (point.views === null) return "";
      const joined = index > 0 && points[index - 1].views !== null;
      return `${joined ? "L" : "M"}${point.x},${point.y}`;
    })
    .join("");
}

/**
 * Return a day's views as text, where null means too few to be stored.
 *
 * @param {number | null} views
 * @returns {string}
 *
 * @example
 * viewsText(141203); // "141,203 views"
 * viewsText(null); // "Under 100 views"
 */
export function viewsText(views) {
  return views === null ? "Under 100 views" : `${wholeNumber(views)} views`;
}
