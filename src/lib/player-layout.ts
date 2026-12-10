export const PLAYER_LAYOUT_ROW_COUNT = 30;

export const PLAYER_LAYOUT_VERIFICATION_KEYS = [
  "namesChecked",
  "jerseyNumbersChecked",
  "jerseySizesChecked",
  "shortSizesChecked",
  "playerCountMatches",
  "allPlayersIncluded",
  "frontBackSleevesShortsChecked",
  "finalLayoutApproved",
] as const;

export interface PlayerLayoutRow {
  playerName: string;
  jerseyNo: string;
  jerseySize: string;
  shortSize: string;
  layoutDone: boolean;
  remarks: string;
  specialInstructions: string;
}

export type PlayerLayoutVerificationKey =
  (typeof PLAYER_LAYOUT_VERIFICATION_KEYS)[number];

export interface PlayerLayoutData {
  players: PlayerLayoutRow[];
  finalVerification: Record<PlayerLayoutVerificationKey, boolean>;
  layoutArtist: string;
  checkedBy: string;
  approvedForPrinting: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textValue(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.slice(0, maxLength) : "";
}

export function createEmptyPlayerLayout(): PlayerLayoutData {
  return {
    players: Array.from({ length: PLAYER_LAYOUT_ROW_COUNT }, () => ({
      playerName: "",
      jerseyNo: "",
      jerseySize: "",
      shortSize: "",
      layoutDone: false,
      remarks: "",
      specialInstructions: "",
    })),
    finalVerification: {
      namesChecked: false,
      jerseyNumbersChecked: false,
      jerseySizesChecked: false,
      shortSizesChecked: false,
      playerCountMatches: false,
      allPlayersIncluded: false,
      frontBackSleevesShortsChecked: false,
      finalLayoutApproved: false,
    },
    layoutArtist: "",
    checkedBy: "",
    approvedForPrinting: "",
  };
}

export function normalizePlayerLayout(value: unknown): PlayerLayoutData | null {
  if (!isRecord(value) || !Array.isArray(value.players)) return null;
  const rawPlayers = value.players;
  if (rawPlayers.length > PLAYER_LAYOUT_ROW_COUNT) return null;

  const emptyLayout = createEmptyPlayerLayout();
  const finalVerification = isRecord(value.finalVerification)
    ? value.finalVerification
    : {};
  const normalizedVerification = { ...emptyLayout.finalVerification };

  for (const key of PLAYER_LAYOUT_VERIFICATION_KEYS) {
    normalizedVerification[key] = finalVerification[key] === true;
  }

  return {
    players: emptyLayout.players.map((_, index) => {
      const row: Record<string, unknown> = isRecord(rawPlayers[index])
        ? rawPlayers[index]
        : {};
      return {
        playerName: textValue(row.playerName, 120),
        jerseyNo: textValue(row.jerseyNo, 20),
        jerseySize: textValue(row.jerseySize, 30),
        shortSize: textValue(row.shortSize, 30),
        layoutDone: row.layoutDone === true,
        remarks: textValue(row.remarks, 300),
        specialInstructions: textValue(row.specialInstructions, 300),
      };
    }),
    finalVerification: normalizedVerification,
    layoutArtist: textValue(value.layoutArtist, 120),
    checkedBy: textValue(value.checkedBy, 120),
    approvedForPrinting: textValue(value.approvedForPrinting, 120),
  };
}
