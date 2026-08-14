import type { ShipKind, ShipSpec } from './types';

export const BOARD_SIZE = 10;

export const SHIP_SPECS: readonly ShipSpec[] = [
  { kind: 'carrier', name: 'Carrier', length: 5 },
  { kind: 'battleship', name: 'Battleship', length: 4 },
  { kind: 'cruiser', name: 'Cruiser', length: 3 },
  { kind: 'submarine', name: 'Submarine', length: 3 },
  { kind: 'destroyer', name: 'Destroyer', length: 2 },
];

export const SHIP_SPEC_BY_KIND: Record<ShipKind, ShipSpec> = SHIP_SPECS.reduce(
  (acc, spec) => {
    acc[spec.kind] = spec;
    return acc;
  },
  {} as Record<ShipKind, ShipSpec>,
);

export const TOTAL_SHIP_CELLS = SHIP_SPECS.reduce((sum, s) => sum + s.length, 0);

/** Column letters (A-J) used in coordinate labels such as "B7". */
export const COLUMN_LABELS = Array.from({ length: BOARD_SIZE }, (_, i) =>
  String.fromCharCode(65 + i),
);

export const ROW_LABELS = Array.from({ length: BOARD_SIZE }, (_, i) =>
  String(i + 1),
);
