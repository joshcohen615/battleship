/** Zero-based board coordinate. Row 0 is the top row, column 0 the left column. */
export type Coord = { row: number; col: number };

/** Serialized coordinate, used as a map key (`"row,col"`). */
export type CoordKey = `${number},${number}`;

export type Orientation = 'horizontal' | 'vertical';

export type ShipKind =
  | 'carrier'
  | 'battleship'
  | 'cruiser'
  | 'submarine'
  | 'destroyer';

export type ShipSpec = {
  kind: ShipKind;
  name: string;
  length: number;
};

/** A ship placed on a board, plus the coordinates of the hits it has taken. */
export type Ship = {
  kind: ShipKind;
  length: number;
  origin: Coord;
  orientation: Orientation;
  hits: Coord[];
};

export type ShotResult = 'hit' | 'miss';

/** A fleet and every shot that has been fired at it. */
export type Board = {
  ships: Ship[];
  shots: Record<string, ShotResult>;
};

/** The outcome of a single shot. `sunk` names the ship destroyed by it, if any. */
export type Attack = {
  coord: Coord;
  result: ShotResult;
  sunk: ShipKind | null;
};

export type PlacementError = 'out-of-bounds' | 'overlap' | 'duplicate-ship';

export type PlacementCheck =
  | { ok: true }
  | { ok: false; reason: PlacementError };

export type Player = 'human' | 'ai';

export type Phase = 'placement' | 'playing' | 'over';

/** How a single cell should be drawn. `ship` is only ever used for a visible fleet. */
export type CellView = 'empty' | 'ship' | 'miss' | 'hit' | 'sunk';

/** One entry of the battle log, i.e. an attack attributed to the player who fired it. */
export type LogEntry = Attack & { by: Player };
