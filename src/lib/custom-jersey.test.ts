import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  PlayerLayoutConflictError,
  syncPlayerLayoutFromCustomJerseyEntries,
} from "./custom-jersey";
import { createEmptyPlayerLayout } from "./player-layout";

test("syncs edited players while preserving unchanged player details", () => {
  const layout = createEmptyPlayerLayout();
  layout.players[0] = { ...layout.players[0], playerName: "Anna", jerseyNo: "05", jerseySize: "M", shortSize: "S", layoutDone: true };
  layout.finalVerification.namesChecked = true;
  layout.approvedForPrinting = "Approved";
  const previous = [{ id: "1", jerseyName: "Anna", jerseyNumber: "05", size: "M" }];
  const changed = [{ ...previous[0], jerseyNumber: "06" }];
  const result = syncPlayerLayoutFromCustomJerseyEntries(layout, previous, changed);
  assert.equal(result.players[0].jerseyNo, "06");
  assert.equal(result.players[0].shortSize, "S");
  assert.equal(result.players[0].layoutDone, false);
  assert.equal(result.finalVerification.namesChecked, false);
  assert.equal(result.approvedForPrinting, "");
});

test("does not discard masterlist-only details on player list replacement", () => {
  const layout = createEmptyPlayerLayout();
  layout.players[1].remarks = "Existing note";
  assert.throws(
    () => syncPlayerLayoutFromCustomJerseyEntries(layout, [], [{ id: "1", jerseyName: "Anna", jerseyNumber: "05", size: "M" }]),
    PlayerLayoutConflictError
  );
});

test("preserves player details when reordering and blocks removal of job card details", () => {
  const layout = createEmptyPlayerLayout();
  const previous = [
    { id: "1", jerseyName: "Anna", jerseyNumber: "05", size: "M" },
    { id: "2", jerseyName: "Ben", jerseyNumber: "06", size: "L" },
  ];
  layout.players[0] = { ...layout.players[0], playerName: "Anna", jerseyNo: "05", jerseySize: "M", remarks: "Captain" };
  layout.players[1] = { ...layout.players[1], playerName: "Ben", jerseyNo: "06", jerseySize: "L" };
  const reordered = syncPlayerLayoutFromCustomJerseyEntries(layout, previous, [...previous].reverse());
  assert.equal(reordered.players[1].remarks, "Captain");
  assert.throws(
    () => syncPlayerLayoutFromCustomJerseyEntries(layout, previous, [previous[1]]),
    PlayerLayoutConflictError
  );
  const removed = syncPlayerLayoutFromCustomJerseyEntries(layout, previous, [previous[0]]);
  assert.equal(removed.players[1].playerName, "");
});
