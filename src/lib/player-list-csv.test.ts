import { strict as assert } from "node:assert";
import { test } from "node:test";
import { parsePlayerListCsv } from "./player-list-csv";

test("imports quoted fields, leading-zero numbers, BOM, and size aliases", () => {
  assert.deepEqual(
    parsePlayerListCsv('\uFEFFPlayer Name,Jersey Number,Size\r\n"Dela Cruz, Juan",05,medium\r\n"Anne ""A""",10,3xl\r\n'),
    [
      { jerseyName: "Dela Cruz, Juan", jerseyNumber: "05", size: "M" },
      { jerseyName: 'Anne "A"', jerseyNumber: "10", size: "3XL" },
    ]
  );
});

test("rejects incomplete or malformed files without accepting partial rows", () => {
  assert.throws(() => parsePlayerListCsv('Name,Number,Size\nA,1,M\nB,2,'), /Row 3/);
  assert.throws(() => parsePlayerListCsv('Name,Number,Size\n"Unclosed,1,M'), /not closed/);
  assert.throws(() => parsePlayerListCsv("Name,Name,Number,Size\nA,B,1,M"), /one Player Name/);
  assert.throws(() => parsePlayerListCsv("Name,Number,Size\nA,1,4XL"), /valid size/);
});

test("rejects player lists beyond the production masterlist capacity", () => {
  const rows = Array.from({ length: 31 }, (_, i) => `Player ${i + 1},${i + 1},M`);
  assert.throws(() => parsePlayerListCsv(`Name,Number,Size\n${rows.join("\n")}`), /at most 30/);
});

test("imports client format SIZE,NAME,NUMBER with XLARGE size alias", () => {
  assert.deepEqual(
    parsePlayerListCsv("SIZE,NAME,NUMBER\r\nXLARGE,RIVERA,58\r\nLARGE,SIBALON,12\r\nMEDIUM,BAGGUATAN,4\r\n"),
    [
      { jerseyName: "RIVERA", jerseyNumber: "58", size: "XL" },
      { jerseyName: "SIBALON", jerseyNumber: "12", size: "L" },
      { jerseyName: "BAGGUATAN", jerseyNumber: "4", size: "M" },
    ]
  );
});

test("imports client format with MEDIUM/LARGE/XLARGE mixed sizes", () => {
  assert.deepEqual(
    parsePlayerListCsv("SIZE,NAME,NUMBER\nMEDIUM,ANDARES,13\nLARGE,JUAN,2\nXLARGE,DALLORAN,11\n"),
    [
      { jerseyName: "ANDARES", jerseyNumber: "13", size: "M" },
      { jerseyName: "JUAN", jerseyNumber: "2", size: "L" },
      { jerseyName: "DALLORAN", jerseyNumber: "11", size: "XL" },
    ]
  );
});
