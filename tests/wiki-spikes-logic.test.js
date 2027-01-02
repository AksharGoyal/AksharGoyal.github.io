import assert from "node:assert/strict";
import { test } from "node:test";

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
} from "../js/wiki-spikes-logic.js";

test("numbers and titles are written for people", () => {
  assert.equal(readable("Deaths_in_2027"), "Deaths in 2027");
  assert.equal(wholeNumber(1412.03), "1,412");
  assert.equal(shortNumber(200000), "200K");
  assert.equal(viewsText(141203), "141,203 views");
  assert.equal(viewsText(null), "Under 100 views");
});

test("topSpikes keeps one ranking's top 10, in order", () => {
  const spikes = [
    { title: "Third by ratio", rank: 3, extra_rank: 1 },
    { title: "First by ratio", rank: 1, extra_rank: 11 },
    { title: "Only by extra views", rank: 11, extra_rank: 2 },
    { title: "Tenth by ratio", rank: 10, extra_rank: 12 },
  ];
  const titles = (rank) => topSpikes(spikes, rank).map((spike) => spike.title);

  assert.deepEqual(titles("rank"), [
    "First by ratio",
    "Third by ratio",
    "Tenth by ratio",
  ]);
  assert.deepEqual(titles("extra_rank"), [
    "Third by ratio",
    "Only by extra views",
  ]);
});

test("values are placed across and down the plot", () => {
  assert.equal(barWidth(50, 200), 25);
  assert.deepEqual(
    [0, 1, 31].map((index) => dayToX(index, 32, 620)),
    [0, 20, 620],
  );
  assert.deepEqual(
    [0, 500, 1000].map((views) => viewsToY(views, 1000, 200)),
    [200, 100, 0],
  );
});

test("roundUp never goes below the value", () => {
  for (const value of [100, 101, 999, 1000, 90323, 141203, 999999]) {
    const rounded = roundUp(value);
    assert.ok(rounded >= value && rounded <= value * 2, `${value}: ${rounded}`);
  }
});

test("linePath starts a new line after a missing day", () => {
  const points = [500, null, 900, 800].map((views, index) => ({
    views,
    x: index,
    y: 5,
  }));
  assert.equal(linePath(points), "M0,5M2,5L3,5");
});

test("data is outdated once its day ended over 48 hours ago", () => {
  const at = (time) => isOutdated("2027-01-01", new Date(time));
  assert.equal(at("2027-01-03T07:00Z"), false);
  assert.equal(at("2027-01-04T00:00Z"), false);
  assert.equal(at("2027-01-04T00:01Z"), true);
});
