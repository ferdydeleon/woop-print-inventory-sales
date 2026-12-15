import { PLAYER_LAYOUT_ROW_COUNT } from "./player-layout";

export interface ImportedPlayer {
  jerseyName: string;
  jerseyNumber: string;
  size: string;
}

function parseRows(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  let afterQuote = false;
  const text = input.replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          value += '"';
          i++;
        } else {
          quoted = false;
          afterQuote = true;
        }
      } else {
        value += char;
      }
    } else if (char === "," || char === "\r" || char === "\n") {
      row.push(value.trim());
      value = "";
      afterQuote = false;
      if (char !== ",") {
        if (char === "\r" && text[i + 1] === "\n") i++;
        if (row.some((cell) => cell !== "")) rows.push(row);
        row = [];
      }
    } else if (char === '"') {
      if (value.trim() || afterQuote) throw new Error("Invalid quote in CSV.");
      value = "";
      quoted = true;
    } else {
      if (afterQuote && !/\s/.test(char)) throw new Error("Invalid text after a quoted CSV field.");
      if (!afterQuote) value += char;
    }
  }
  if (quoted) throw new Error("A quoted CSV field is not closed.");
  row.push(value.trim());
  if (row.some((cell) => cell !== "")) rows.push(row);
  return rows;
}

export function parsePlayerListCsv(input: string): ImportedPlayer[] {
  const rows = parseRows(input);
  if (rows.length < 2) throw new Error("The CSV must include a header and at least one player.");
  const headers = rows[0].map((cell) => cell.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const findColumn = (aliases: string[]) => {
    const matches = headers.flatMap((header, index) => aliases.includes(header) ? [index] : []);
    if (matches.length !== 1) throw new Error("CSV must have one Player Name, Jersey Number, and Size column.");
    return matches[0];
  };
  const nameIndex = findColumn(["name", "player", "playername", "jerseyname"]);
  const numberIndex = findColumn(["number", "no", "jerseyno", "jerseynumber", "playernumber"]);
  const sizeIndex = findColumn(["size", "jerseysize"]);
  if (rows.length - 1 > PLAYER_LAYOUT_ROW_COUNT) {
    throw new Error(`The production masterlist supports at most ${PLAYER_LAYOUT_ROW_COUNT} players per item.`);
  }
  const aliases: Record<string, string> = {
    XS: "XS", S: "S", SMALL: "S", M: "M", MEDIUM: "M", L: "L", LARGE: "L",
    XL: "XL", XLARGE: "XL", "2XL": "2XL", XXL: "2XL", "3XL": "3XL", XXXL: "3XL",
  };
  return rows.slice(1).map((cells, index) => {
    if (cells.length !== headers.length) throw new Error(`Row ${index + 2} has the wrong number of columns.`);
    const jerseyName = cells[nameIndex];
    const jerseyNumber = cells[numberIndex];
    const rawSize = cells[sizeIndex].toUpperCase();
    const size = aliases[rawSize];
    if (!jerseyName || !jerseyNumber || !size) {
      throw new Error(`Row ${index + 2}: enter a player name, jersey number, and valid size (XS–3XL).`);
    }
    if (jerseyName.length > 120 || jerseyNumber.length > 20) {
      throw new Error(`Row ${index + 2}: the name or jersey number is too long.`);
    }
    return { jerseyName, jerseyNumber, size };
  });
}
