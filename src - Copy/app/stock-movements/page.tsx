"use client";

import React, { useMemo, useState } from "react";
import {
  RefreshCw,
  Search,
  History,
  FileSpreadsheet,
  X,
  RotateCcw,
  ArrowDownRight,
  ArrowUpRight,
  SlidersHorizontal,
  Clock,
} from "lucide-react";

type MovementType = "Deduction" | "Reversal" | "Adjustment" | "Legacy movement";
type TopTypeFilter = "ALL" | "Deduction" | "Reversal" | "Adjustment" | "Legacy movement";
type SortOption = "newest" | "oldest" | "movement-abs" | "material";

interface StockMovementRecord {
  id: string;
  dateTime: string;
  timestamp: number;
  materialAndSize: string;
  before: number | null;
  movement: number;
  after: number | null;
  type: MovementType;
  orderNumber: string;
  user: string;
  reason: string;
}

const RAW_MOVEMENTS: Omit<StockMovementRecord, "id" | "timestamp">[] = [
  { dateTime: "Nov 12, 2026, 12:53 AM", materialAndSize: "DTF Powder (GRAMS)", before: 25000, movement: -3.75, after: 24996.25, type: "Deduction", orderNumber: "ORD-261112-001", user: "admin", reason: "Order created" },
  { dateTime: "Nov 12, 2026, 12:53 AM", materialAndSize: "DTF White Ink (ML)", before: 4000, movement: -1.02, after: 3998.98, type: "Deduction", orderNumber: "ORD-261112-001", user: "admin", reason: "Order created" },
  { dateTime: "Nov 12, 2026, 12:53 AM", materialAndSize: "DTF CMYK Ink (ML)", before: 3866, movement: -0.84, after: 3865.16, type: "Deduction", orderNumber: "ORD-261112-001", user: "admin", reason: "Order created" },
  { dateTime: "Nov 12, 2026, 12:53 AM", materialAndSize: "DTF Film 22x39 Inches", before: 85.75, movement: -0.375, after: 85.375, type: "Deduction", orderNumber: "ORD-261112-001", user: "admin", reason: "Order created" },
  { dateTime: "Nov 5, 2026, 6:09 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 5, movement: -1, after: 4, type: "Deduction", orderNumber: "ORD-261105-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 31, 2026, 11:42 PM", materialAndSize: "DTF Powder (GRAMS)", before: 22312, movement: 2688, after: 25000, type: "Reversal", orderNumber: "ORD-260925-001", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 31, 2026, 11:42 PM", materialAndSize: "DTF Film 22x39 Inches", before: 45.75, movement: 40, after: 85.75, type: "Reversal", orderNumber: "ORD-260925-001", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 31, 2026, 11:42 PM", materialAndSize: "DTF White Ink (ML)", before: 3280, movement: 720, after: 4000, type: "Reversal", orderNumber: "ORD-260925-001", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 31, 2026, 11:42 PM", materialAndSize: "DTF CMYK Ink (ML)", before: 3266, movement: 600, after: 3866, type: "Reversal", orderNumber: "ORD-260925-001", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 31, 2026, 11:32 PM", materialAndSize: "DTF Powder (GRAMS)", before: 21841.6, movement: 470.4, after: 22312, type: "Reversal", orderNumber: "ORD-260925-001", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 31, 2026, 11:32 PM", materialAndSize: "DTF Film 22x39 Inches", before: 38.75, movement: 7, after: 45.75, type: "Reversal", orderNumber: "ORD-260925-001", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 31, 2026, 11:32 PM", materialAndSize: "DTF White Ink (ML)", before: 3154, movement: 126, after: 3280, type: "Reversal", orderNumber: "ORD-260925-001", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 31, 2026, 11:32 PM", materialAndSize: "DTF CMYK Ink (ML)", before: 3161, movement: 105, after: 3266, type: "Reversal", orderNumber: "ORD-260925-001", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 31, 2026, 10:58 AM", materialAndSize: "DTF Powder (GRAMS)", before: 25000, movement: -3158.4, after: 21841.6, type: "Deduction", orderNumber: "ORD-260925-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 31, 2026, 10:58 AM", materialAndSize: "DTF Film 22x39 Inches", before: 85.75, movement: -47, after: 38.75, type: "Deduction", orderNumber: "ORD-260925-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 31, 2026, 10:58 AM", materialAndSize: "DTF White Ink (ML)", before: 4000, movement: -846, after: 3154, type: "Deduction", orderNumber: "ORD-260925-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 31, 2026, 10:58 AM", materialAndSize: "DTF CMYK Ink (ML)", before: 3866, movement: -705, after: 3161, type: "Deduction", orderNumber: "ORD-260925-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 31, 2026, 10:57 AM", materialAndSize: "DTF Powder (GRAMS)", before: 399.9, movement: 24600.1, after: 25000, type: "Adjustment", orderNumber: "—", user: "admin", reason: "Stock correction: Reveived 1sack" },
  { dateTime: "Oct 31, 2026, 10:53 AM", materialAndSize: "DTF White Ink (ML)", before: 839, movement: 3161, after: 4000, type: "Adjustment", orderNumber: "—", user: "admin", reason: "Stock correction: No More White Ink" },
  { dateTime: "Oct 31, 2026, 10:49 AM", materialAndSize: "DTF Powder (GRAMS)", before: 937.5, movement: -537.6, after: 399.9, type: "Deduction", orderNumber: "ORD-260919-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 31, 2026, 10:49 AM", materialAndSize: "DTF Film 22x39 Inches", before: 93.75, movement: -8, after: 85.75, type: "Deduction", orderNumber: "ORD-260919-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 31, 2026, 10:49 AM", materialAndSize: "DTF White Ink (ML)", before: 983, movement: -144, after: 839, type: "Deduction", orderNumber: "ORD-260919-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 31, 2026, 10:49 AM", materialAndSize: "DTF CMYK Ink (ML)", before: 3986, movement: -120, after: 3866, type: "Deduction", orderNumber: "ORD-260919-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 30, 2026, 11:37 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 4, movement: 1, after: 5, type: "Reversal", orderNumber: "ORD-261030-002", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 30, 2026, 11:30 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 5, movement: -1, after: 4, type: "Deduction", orderNumber: "ORD-261030-002", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 30, 2026, 11:10 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 6, movement: -1, after: 5, type: "Deduction", orderNumber: "ORD-261030-002", user: "admin", reason: "Order created" },
  { dateTime: "Oct 30, 2026, 11:10 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 6, movement: -1, after: 5, type: "Deduction", orderNumber: "ORD-261030-002", user: "admin", reason: "Order created" },
  { dateTime: "Oct 30, 2026, 10:52 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 4, movement: 2, after: 6, type: "Reversal", orderNumber: "ORD-261030-001", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 30, 2026, 10:52 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 5, movement: 1, after: 6, type: "Reversal", orderNumber: "ORD-261030-001", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 30, 2026, 10:45 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 5, movement: -1, after: 4, type: "Deduction", orderNumber: "ORD-261030-001", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 30, 2026, 10:45 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 4, movement: 1, after: 5, type: "Reversal", orderNumber: "ORD-261030-001", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 30, 2026, 10:40 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 6, movement: -1, after: 5, type: "Deduction", orderNumber: "ORD-261030-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 30, 2026, 10:40 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 6, movement: -2, after: 4, type: "Deduction", orderNumber: "ORD-261030-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 30, 2026, 8:40 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 5, movement: 1, after: 6, type: "Reversal", orderNumber: "ORD-261029-001", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 30, 2026, 8:40 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 5, movement: 1, after: 6, type: "Reversal", orderNumber: "ORD-261029-001", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 29, 2026, 8:00 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 3, movement: 2, after: 5, type: "Reversal", orderNumber: "ORD-261028-004", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 29, 2026, 9:16 AM", materialAndSize: "M — Sublimation Fabric (M)", before: 4, movement: 1, after: 5, type: "Reversal", orderNumber: "ORD-261029-001", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 29, 2026, 9:16 AM", materialAndSize: "S — Sublimation Fabric (S)", before: 2, movement: 1, after: 3, type: "Reversal", orderNumber: "ORD-261029-001", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 29, 2026, 9:12 AM", materialAndSize: "M — Sublimation Fabric (M)", before: 5, movement: -1, after: 4, type: "Deduction", orderNumber: "ORD-261029-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 29, 2026, 9:12 AM", materialAndSize: "S — Sublimation Fabric (S)", before: 3, movement: -1, after: 2, type: "Deduction", orderNumber: "ORD-261029-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 29, 2026, 8:21 AM", materialAndSize: "M — Sublimation Fabric (M)", before: 7, movement: -2, after: 5, type: "Deduction", orderNumber: "ORD-261028-003", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 29, 2026, 8:21 AM", materialAndSize: "S — Sublimation Fabric (S)", before: 1, movement: 2, after: 3, type: "Reversal", orderNumber: "ORD-261028-003", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 9:52 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 2, movement: -1, after: 1, type: "Deduction", orderNumber: "ORD-261028-003", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 9:44 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 1, movement: 1, after: 2, type: "Adjustment", orderNumber: "—", user: "admin", reason: "Stock correction: BOM test stock addition" },
  { dateTime: "Oct 28, 2026, 9:40 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 6, movement: 1, after: 7, type: "Reversal", orderNumber: "ORD-261028-003", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 9:40 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 2, movement: -1, after: 1, type: "Deduction", orderNumber: "ORD-261028-003", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 9:36 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 5, movement: 1, after: 6, type: "Reversal", orderNumber: "ORD-261028-004", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 9:36 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 3, movement: -1, after: 2, type: "Deduction", orderNumber: "ORD-261028-004", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 9:35 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 6, movement: -1, after: 5, type: "Deduction", orderNumber: "ORD-261028-004", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 9:35 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 2, movement: 1, after: 3, type: "Reversal", orderNumber: "ORD-261028-004", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 9:27 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 5, movement: 1, after: 6, type: "Reversal", orderNumber: "ORD-261028-005", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 28, 2026, 9:27 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 1, movement: 1, after: 2, type: "Reversal", orderNumber: "ORD-261028-005", user: "admin", reason: "Order cancelled" },
  { dateTime: "Oct 28, 2026, 9:23 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 6, movement: -1, after: 5, type: "Deduction", orderNumber: "ORD-261028-005", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 9:23 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 2, movement: -1, after: 1, type: "Deduction", orderNumber: "ORD-261028-005", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 8:39 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 5, movement: 1, after: 6, type: "Reversal", orderNumber: "ORD-261028-004", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 8:39 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 3, movement: -1, after: 2, type: "Deduction", orderNumber: "ORD-261028-004", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 8:39 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 4, movement: 1, after: 5, type: "Reversal", orderNumber: "ORD-261028-002", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 8:39 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 4, movement: -1, after: 3, type: "Deduction", orderNumber: "ORD-261028-002", user: "admin", reason: "Order revised" },
  { dateTime: "Oct 28, 2026, 8:38 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 5, movement: -1, after: 4, type: "Deduction", orderNumber: "ORD-261028-004", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 8:38 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 5, movement: -1, after: 4, type: "Deduction", orderNumber: "ORD-261028-004", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 8:37 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 0, movement: 5, after: 5, type: "Adjustment", orderNumber: "—", user: "admin", reason: "Stock correction: zero stock" },
  { dateTime: "Oct 28, 2026, 8:36 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 0, movement: 5, after: 5, type: "Adjustment", orderNumber: "—", user: "admin", reason: "Stock correction: zero stock" },
  { dateTime: "Oct 28, 2026, 8:26 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 1, movement: -1, after: 0, type: "Deduction", orderNumber: "ORD-261028-003", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 8:26 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 1, movement: -1, after: 0, type: "Deduction", orderNumber: "ORD-261028-003", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 8:18 PM", materialAndSize: "M — Sublimation Fabric (M)", before: 2, movement: -1, after: 1, type: "Deduction", orderNumber: "ORD-261028-002", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 8:18 PM", materialAndSize: "S — Sublimation Fabric (S)", before: 2, movement: -1, after: 1, type: "Deduction", orderNumber: "ORD-261028-002", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 8:14 PM", materialAndSize: "XS — Sublimation Fabric (XS)", before: 2, movement: 3, after: 5, type: "Adjustment", orderNumber: "—", user: "admin", reason: "Stock correction: because stock is only 2 remaining" },
  { dateTime: "Oct 28, 2026, 7:57 PM", materialAndSize: "Tarpaulin Media 39in x 164ft", before: 143.694, movement: -1.846, after: 141.848, type: "Deduction", orderNumber: "ORD-261028-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 7:57 PM", materialAndSize: "DTF Powder (GRAMS)", before: 962.5, movement: -25, after: 937.5, type: "Deduction", orderNumber: "ORD-261028-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 7:57 PM", materialAndSize: "DTF White Ink (ML)", before: 989.8, movement: -6.8, after: 983, type: "Deduction", orderNumber: "ORD-261028-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 7:57 PM", materialAndSize: "DTF CMYK Ink (ML)", before: 3991.6, movement: -5.6, after: 3986, type: "Deduction", orderNumber: "ORD-261028-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 28, 2026, 7:57 PM", materialAndSize: "DTF Film 22x39 Inches", before: 96.25, movement: -2.5, after: 93.75, type: "Deduction", orderNumber: "ORD-261028-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 24, 2026, 4:25 PM", materialAndSize: "DTF Film 22x39 Inches", before: null, movement: -1.25, after: null, type: "Legacy movement", orderNumber: "ORD-261024-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 24, 2026, 4:25 PM", materialAndSize: "DTF CMYK Ink (ML)", before: null, movement: -2.8, after: null, type: "Legacy movement", orderNumber: "ORD-261024-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 24, 2026, 4:25 PM", materialAndSize: "DTF White Ink (ML)", before: null, movement: -3.4, after: null, type: "Legacy movement", orderNumber: "ORD-261024-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 24, 2026, 4:25 PM", materialAndSize: "DTF Powder (GRAMS)", before: null, movement: -12.5, after: null, type: "Legacy movement", orderNumber: "ORD-261024-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 24, 2026, 4:25 PM", materialAndSize: "XS — Sublimation Fabric", before: null, movement: -5, after: null, type: "Legacy movement", orderNumber: "ORD-261024-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 24, 2026, 4:25 PM", materialAndSize: "S — Sublimation Fabric", before: null, movement: -5, after: null, type: "Legacy movement", orderNumber: "ORD-261024-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 24, 2026, 4:25 PM", materialAndSize: "M — Sublimation Fabric", before: null, movement: -5, after: null, type: "Legacy movement", orderNumber: "ORD-261024-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 24, 2026, 4:25 PM", materialAndSize: "L — Sublimation Fabric", before: null, movement: -5, after: null, type: "Legacy movement", orderNumber: "ORD-261024-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 24, 2026, 4:25 PM", materialAndSize: "XL — Sublimation Fabric", before: null, movement: -5, after: null, type: "Legacy movement", orderNumber: "ORD-261024-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 24, 2026, 4:25 PM", materialAndSize: "2XL — Sublimation Fabric", before: null, movement: -5, after: null, type: "Legacy movement", orderNumber: "ORD-261024-001", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 8:27 PM", materialAndSize: "XS — Sublimation Fabric", before: null, movement: -3, after: null, type: "Legacy movement", orderNumber: "ORD-261019-004", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 8:27 PM", materialAndSize: "S — Sublimation Fabric", before: null, movement: -3, after: null, type: "Legacy movement", orderNumber: "ORD-261019-004", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 8:27 PM", materialAndSize: "M — Sublimation Fabric", before: null, movement: -3, after: null, type: "Legacy movement", orderNumber: "ORD-261019-004", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 8:27 PM", materialAndSize: "L — Sublimation Fabric", before: null, movement: -3, after: null, type: "Legacy movement", orderNumber: "ORD-261019-004", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 8:27 PM", materialAndSize: "XL — Sublimation Fabric", before: null, movement: -3, after: null, type: "Legacy movement", orderNumber: "ORD-261019-004", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 8:27 PM", materialAndSize: "2XL — Sublimation Fabric", before: null, movement: -3, after: null, type: "Legacy movement", orderNumber: "ORD-261019-004", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 7:40 PM", materialAndSize: "Tarpaulin Media 39in x 164ft", before: null, movement: -1.846, after: null, type: "Legacy movement", orderNumber: "ORD-261019-003", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 6:19 PM", materialAndSize: "DTF Film 22x39 Inches", before: null, movement: -2.5, after: null, type: "Legacy movement", orderNumber: "ORD-261019-002", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 6:19 PM", materialAndSize: "DTF CMYK Ink (ML)", before: null, movement: -5.6, after: null, type: "Legacy movement", orderNumber: "ORD-261019-002", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 6:19 PM", materialAndSize: "DTF White Ink (ML)", before: null, movement: -6.8, after: null, type: "Legacy movement", orderNumber: "ORD-261019-002", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 6:19 PM", materialAndSize: "DTF Powder (GRAMS)", before: null, movement: -25, after: null, type: "Legacy movement", orderNumber: "ORD-261019-002", user: "admin", reason: "Order created" },
  { dateTime: "Oct 19, 2026, 6:19 PM", materialAndSize: "Tarpaulin Media 39in x 164ft", before: null, movement: -18.46, after: null, type: "Legacy movement", orderNumber: "ORD-261019-002", user: "admin", reason: "Order created" },
];

const INITIAL_MOVEMENTS: StockMovementRecord[] = RAW_MOVEMENTS.map((item, index) => {
  const parsedDate = Date.parse(item.dateTime);
  return {
    ...item,
    id: `mov-${index + 1}`,
    timestamp: Number.isNaN(parsedDate) ? RAW_MOVEMENTS.length - index : parsedDate,
  };
});

const JERSEY_BOM_ITEMS = [
  { size: "XS", fabric: "Sublimation Fabric (XS)", fabricPerJersey: "1 unit", dtfPowder: "2.5 g", whiteInk: "0.7 ml", cmykInk: "0.6 ml", film: "0.25 sheet" },
  { size: "S", fabric: "Sublimation Fabric (S)", fabricPerJersey: "1 unit", dtfPowder: "3.0 g", whiteInk: "0.85 ml", cmykInk: "0.7 ml", film: "0.3 sheet" },
  { size: "M", fabric: "Sublimation Fabric (M)", fabricPerJersey: "1 unit", dtfPowder: "3.75 g", whiteInk: "1.02 ml", cmykInk: "0.84 ml", film: "0.375 sheet" },
  { size: "L", fabric: "Sublimation Fabric (L)", fabricPerJersey: "1 unit", dtfPowder: "4.2 g", whiteInk: "1.15 ml", cmykInk: "0.95 ml", film: "0.42 sheet" },
  { size: "XL", fabric: "Sublimation Fabric (XL)", fabricPerJersey: "1 unit", dtfPowder: "4.8 g", whiteInk: "1.3 ml", cmykInk: "1.05 ml", film: "0.48 sheet" },
  { size: "2XL", fabric: "Sublimation Fabric (2XL)", fabricPerJersey: "1 unit", dtfPowder: "5.4 g", whiteInk: "1.45 ml", cmykInk: "1.2 ml", film: "0.54 sheet" },
];

function formatQty(val: number | null): string {
  if (val === null || Number.isNaN(val)) return "—";
  return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4)));
}

function formatMovement(val: number): string {
  const formatted = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4)));
  return val > 0 ? `+${formatted}` : formatted;
}

function getTypeBadgeClass(type: MovementType): string {
  switch (type) {
    case "Deduction":
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200/70";
    case "Reversal":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70";
    case "Adjustment":
      return "bg-amber-50 text-amber-800 ring-1 ring-amber-200/70";
    case "Legacy movement":
    default:
      return "bg-slate-100 text-slate-700 ring-1 ring-slate-200";
  }
}

export default function StockMovementsPage() {
  const [movements, setMovements] = useState<StockMovementRecord[]>(INITIAL_MOVEMENTS);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Top Type Pill Filter
  const [topType, setTopType] = useState<TopTypeFilter>("ALL");

  // Filter Bar Inputs
  const [searchInput, setSearchInput] = useState("");
  const [dropdownTypeInput, setDropdownTypeInput] = useState<TopTypeFilter>("ALL");
  const [sortInput, setSortInput] = useState<SortOption>("newest");

  // Applied Filter States
  const [appliedSearch, setAppliedSearch] = useState("");
  const [appliedDropdownType, setAppliedDropdownType] = useState<TopTypeFilter>("ALL");
  const [appliedSort, setAppliedSort] = useState<SortOption>("newest");

  // Modals
  const [showBomModal, setShowBomModal] = useState(false);
  const [selectedMovement, setSelectedMovement] = useState<StockMovementRecord | null>(null);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setMovements([...INITIAL_MOVEMENTS]);
    window.setTimeout(() => {
      setIsRefreshing(false);
    }, 300);
  };

  const handleApplyFilters = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setAppliedDropdownType(dropdownTypeInput);
    setAppliedSort(sortInput);
  };

  const handleResetFilters = () => {
    setTopType("ALL");
    setSearchInput("");
    setDropdownTypeInput("ALL");
    setSortInput("newest");
    setAppliedSearch("");
    setAppliedDropdownType("ALL");
    setAppliedSort("newest");
  };

  const visibleMovements = useMemo(() => {
    const q = appliedSearch.toLowerCase();

    const filtered = movements.filter((item) => {
      const matchesTopType = topType === "ALL" || item.type === topType;
      const matchesDropdownType =
        appliedDropdownType === "ALL" || item.type === appliedDropdownType;

      const matchesQuery =
        !q ||
        item.materialAndSize.toLowerCase().includes(q) ||
        item.orderNumber.toLowerCase().includes(q) ||
        item.reason.toLowerCase().includes(q) ||
        item.user.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.dateTime.toLowerCase().includes(q);

      return matchesTopType && matchesDropdownType && matchesQuery;
    });

    return [...filtered].sort((a, b) => {
      if (appliedSort === "oldest") {
        return a.timestamp - b.timestamp;
      }
      if (appliedSort === "movement-abs") {
        return Math.abs(b.movement) - Math.abs(a.movement);
      }
      if (appliedSort === "material") {
        return a.materialAndSize.localeCompare(b.materialAndSize);
      }
      return b.timestamp - a.timestamp;
    });
  }, [movements, topType, appliedSearch, appliedDropdownType, appliedSort]);

  const topTabs: { key: TopTypeFilter; label: string }[] = [
    { key: "ALL", label: "All" },
    { key: "Deduction", label: "Deduction" },
    { key: "Reversal", label: "Reversal" },
    { key: "Adjustment", label: "Adjustment" },
    { key: "Legacy movement", label: "Legacy" },
  ];

  const hasActiveFilters =
    topType !== "ALL" ||
    appliedSearch !== "" ||
    appliedDropdownType !== "ALL" ||
    appliedSort !== "newest";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Top Movement Type Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold tracking-wider text-slate-600 uppercase">
            Movement Type
          </span>
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {topTabs.map((tab) => {
              const active = topType === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTopType(tab.key)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "text-slate-600 hover:bg-white hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <span className="text-xs text-slate-500">
          Latest 500 recorded changes, newest first. Existing historical movements may lack before/after values.
        </span>
      </div>

      {/* Main Title & Action Buttons */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTING SHOP
            </span>
            <span className="text-xs font-medium text-slate-500">
              Inventory Audit &amp; Ledger
            </span>
          </div>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Stock Movements / Inventory Transaction History
          </h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Latest 500 recorded changes, newest first. Existing historical movements may lack before/after values.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBomModal(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-4 w-4 text-cyan-600" />
            <span>Inspect Jersey BOM (Read-only)</span>
          </button>

          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Search / Type / Sort Filter Card */}
      <form
        onSubmit={handleApplyFilters}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12 lg:items-end">
          {/* Search */}
          <div className="lg:col-span-5">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Search material, size, order number or reason
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search material, size, order number or reason"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Type */}
          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Type
            </label>
            <select
              value={dropdownTypeInput}
              onChange={(e) => setDropdownTypeInput(e.target.value as TopTypeFilter)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="Deduction">Deduction</option>
              <option value="Reversal">Reversal</option>
              <option value="Adjustment">Adjustment</option>
              <option value="Legacy movement">Legacy movement</option>
            </select>
          </div>

          {/* Sort */}
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Sort By
            </label>
            <select
              value={sortInput}
              onChange={(e) => setSortInput(e.target.value as SortOption)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="movement-abs">Largest Movement</option>
              <option value="material">Material (A–Z)</option>
            </select>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 lg:col-span-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Apply</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                title="Reset filters"
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Results Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <History className="h-3.5 w-3.5 text-slate-400" />
          <span>
            Showing <strong className="text-slate-700">{visibleMovements.length}</strong> of{" "}
            <strong className="text-slate-700">{movements.length}</strong> recorded movements
          </span>
        </div>
        <span>Click any row to inspect full transaction details</span>
      </div>

      {/* Movements Ledger Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Material &amp; Size</th>
                <th className="px-4 py-3 text-right">Before</th>
                <th className="px-4 py-3 text-right">Movement</th>
                <th className="px-4 py-3 text-right">After</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {visibleMovements.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500">
                    No stock movements match the current filters.
                  </td>
                </tr>
              ) : (
                visibleMovements.map((row) => {
                  const isPositive = row.movement > 0;
                  return (
                    <tr
                      key={row.id}
                      onClick={() => setSelectedMovement(row)}
                      className="cursor-pointer transition hover:bg-slate-50/90"
                    >
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {row.dateTime}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {row.materialAndSize}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-600">
                        {formatQty(row.before)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs font-semibold">
                        <span
                          className={`inline-flex items-center justify-end gap-0.5 ${
                            isPositive ? "text-emerald-700" : "text-rose-700"
                          }`}
                        >
                          {isPositive ? (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowDownRight className="h-3.5 w-3.5" />
                          )}
                          {formatMovement(row.movement)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                        {formatQty(row.after)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getTypeBadgeClass(
                            row.type
                          )}`}
                        >
                          {row.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs whitespace-nowrap text-slate-700">
                        {row.orderNumber}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                        {row.user}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{row.reason}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Read-Only Jersey BOM Modal */}
      {showBomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-2xs">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <span className="rounded-full bg-cyan-50 px-2.5 py-0.5 text-xs font-semibold text-cyan-700 ring-1 ring-cyan-200">
                  Read-only Reference
                </span>
                <h3 className="mt-1.5 text-lg font-bold text-slate-900">
                  Jersey Bill of Materials (BOM) by Size
                </h3>
                <p className="text-xs text-slate-500">
                  Standard material consumption per jersey used for order deductions and reversals.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBomModal(false)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Size</th>
                    <th className="px-4 py-2.5">Fabric</th>
                    <th className="px-4 py-2.5">Fabric / Jersey</th>
                    <th className="px-4 py-2.5">DTF Powder</th>
                    <th className="px-4 py-2.5">White Ink</th>
                    <th className="px-4 py-2.5">CMYK Ink</th>
                    <th className="px-4 py-2.5">DTF Film</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {JERSEY_BOM_ITEMS.map((bom) => (
                    <tr key={bom.size} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-bold text-slate-900">{bom.size}</td>
                      <td className="px-4 py-2.5 text-slate-700">{bom.fabric}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">{bom.fabricPerJersey}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">{bom.dtfPowder}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">{bom.whiteInk}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">{bom.cmykInk}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-700">{bom.film}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowBomModal(false)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Row Detail Modal */}
      {selectedMovement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <span
                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getTypeBadgeClass(
                    selectedMovement.type
                  )}`}
                >
                  {selectedMovement.type}
                </span>
                <h3 className="mt-1.5 text-lg font-bold text-slate-900">
                  {selectedMovement.materialAndSize}
                </h3>
                <p className="text-xs text-slate-500">{selectedMovement.dateTime}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMovement(null)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3.5 text-center">
              <div>
                <dt className="text-[11px] font-semibold text-slate-500 uppercase">Before</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-700">
                  {formatQty(selectedMovement.before)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold text-slate-500 uppercase">Movement</dt>
                <dd
                  className={`mt-0.5 font-mono text-sm font-bold ${
                    selectedMovement.movement > 0 ? "text-emerald-700" : "text-rose-700"
                  }`}
                >
                  {formatMovement(selectedMovement.movement)}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] font-semibold text-slate-500 uppercase">After</dt>
                <dd className="mt-0.5 font-mono text-sm font-semibold text-slate-900">
                  {formatQty(selectedMovement.after)}
                </dd>
              </div>
            </dl>

            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Order Number</dt>
                <dd className="font-mono font-medium text-slate-900">
                  {selectedMovement.orderNumber}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Recorded By</dt>
                <dd className="font-medium text-slate-900">{selectedMovement.user}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Reason</dt>
                <dd className="text-right font-medium text-slate-900">{selectedMovement.reason}</dd>
              </div>
            </dl>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedMovement(null)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}