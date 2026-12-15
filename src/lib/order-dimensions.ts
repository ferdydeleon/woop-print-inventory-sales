export type DimensionUnit = "ft" | "inch" | "cm" | "m";

export class InvalidDimensionsError extends Error {}

export function readOrderDimensions(item: unknown) {
  if (!item || typeof item !== "object" || Array.isArray(item)) {
    throw new InvalidDimensionsError("Invalid order item.");
  }
  const record = item as Record<string, unknown>;
  const rawLength = String(record.length ?? "").trim();
  const rawWidth = String(record.width ?? "").trim();
  if (!rawLength && !rawWidth) return {};
  const length = Number(rawLength);
  const width = Number(rawWidth);
  const dimensionUnit = String(record.dimensionUnit ?? "");
  if (!rawLength || !rawWidth || !Number.isFinite(length) || !Number.isFinite(width) ||
      length <= 0 || width <= 0 || !["ft", "inch", "cm", "m"].includes(dimensionUnit)) {
    throw new InvalidDimensionsError("Enter a valid length, width, and unit for each item with dimensions.");
  }
  return { length, width, dimensionUnit };
}
