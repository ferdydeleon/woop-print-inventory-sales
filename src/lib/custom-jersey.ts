import {
  createEmptyPlayerLayout,
  PLAYER_LAYOUT_ROW_COUNT,
  type PlayerLayoutData,
} from "@/lib/player-layout";

export interface CustomJerseyEntry {
  id: string;
  jerseyName: string;
  jerseyNumber: string;
  size: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeCustomJerseyEntries(
  value: unknown
): CustomJerseyEntry[] {
  if (!Array.isArray(value)) return [];

  return value.map((entry: unknown, index: number) => {
    const row = isRecord(entry) ? entry : {};
    return {
      id:
        typeof row.id === "string" && row.id.trim()
          ? row.id.slice(0, 100)
          : `custom-jersey-${index + 1}`,
      jerseyName:
        typeof row.jerseyName === "string" ? row.jerseyName.slice(0, 120) : "",
      jerseyNumber:
        typeof row.jerseyNumber === "string"
          ? row.jerseyNumber.slice(0, 20)
          : "",
      size: typeof row.size === "string" ? row.size.slice(0, 30) : "",
    };
  });
}

export function hydratePlayerLayoutFromCustomJerseyEntries(
  layout: PlayerLayoutData | null,
  entries: CustomJerseyEntry[]
): PlayerLayoutData {
  const base = layout || createEmptyPlayerLayout();
  if (entries.length === 0) return base;

  return {
    ...base,
    players: base.players.map((row, index) => {
      const entry = entries[index];
      return entry
        ? {
            ...row,
            playerName: row.playerName || entry.jerseyName,
            jerseyNo: row.jerseyNo || entry.jerseyNumber,
            jerseySize: row.jerseySize || entry.size,
          }
        : row;
    }),
  };
}

export function customJerseyEntriesFromPlayerLayout(
  layout: PlayerLayoutData,
  previousEntries: unknown
): CustomJerseyEntry[] {
  const previous = normalizeCustomJerseyEntries(previousEntries);
  const entries = layout.players.flatMap((row, index) => {
    const jerseyName = row.playerName.trim();
    const jerseyNumber = row.jerseyNo.trim();
    const size = row.jerseySize.trim();
    if (!jerseyName && !jerseyNumber && !size) return [];

    return [
      {
        id: previous[index]?.id || `custom-jersey-layout-${index + 1}`,
        jerseyName,
        jerseyNumber,
        size,
      },
    ];
  });

  return [...entries, ...previous.slice(PLAYER_LAYOUT_ROW_COUNT)];
}
