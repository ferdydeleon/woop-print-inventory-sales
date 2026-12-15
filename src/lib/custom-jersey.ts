import {
  createEmptyPlayerLayout,
  PLAYER_LAYOUT_ROW_COUNT,
  type PlayerLayoutData,
} from "./player-layout";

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

export class PlayerLayoutConflictError extends Error {}

export function syncPlayerLayoutFromCustomJerseyEntries(
  layout: PlayerLayoutData | null,
  previousEntries: CustomJerseyEntry[],
  entries: CustomJerseyEntry[]
): PlayerLayoutData {
  const base = layout || createEmptyPlayerLayout();
  const unchanged = JSON.stringify(previousEntries) === JSON.stringify(entries);
  if (unchanged) return hydratePlayerLayoutFromCustomJerseyEntries(base, entries);

  if (base.players.some((player, index) =>
    index >= previousEntries.length &&
    (player.playerName || player.jerseyNo || player.jerseySize || player.shortSize ||
      player.layoutDone || player.remarks || player.specialInstructions)
  )) {
    throw new PlayerLayoutConflictError(
      "The job masterlist contains additional player details. Update the player list in the job card first."
    );
  }

  const retainedIds = new Set(entries.map((entry) => entry.id));
  if (previousEntries.some((entry, index) => {
    const player = base.players[index];
    return !retainedIds.has(entry.id) && player &&
      (player.shortSize || player.layoutDone || player.remarks || player.specialInstructions ||
        (player.playerName && player.playerName !== entry.jerseyName) ||
        (player.jerseyNo && player.jerseyNo !== entry.jerseyNumber) ||
        (player.jerseySize && player.jerseySize !== entry.size));
  })) {
    throw new PlayerLayoutConflictError(
      "A removed player has additional job masterlist details. Update the player list in the job card first."
    );
  }

  const oldPlayers = new Map(previousEntries.map((entry, index) => [entry.id, {
    entry,
    player: base.players[index],
  }]));
  const empty = createEmptyPlayerLayout();
  return {
    ...base,
    finalVerification: empty.finalVerification,
    approvedForPrinting: "",
    players: empty.players.map((emptyPlayer, index) => {
      const entry = entries[index];
      if (!entry) return emptyPlayer;
      const previous = oldPlayers.get(entry.id);
      const player = previous?.player || emptyPlayer;
      const identityChanged = !previous ||
        previous.entry.jerseyName !== entry.jerseyName ||
        previous.entry.jerseyNumber !== entry.jerseyNumber ||
        previous.entry.size !== entry.size;
      return {
        ...player,
        playerName: entry.jerseyName,
        jerseyNo: entry.jerseyNumber,
        jerseySize: entry.size,
        layoutDone: identityChanged ? false : player.layoutDone,
      };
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
