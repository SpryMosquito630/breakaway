/** Coordinates refer to the complete upright decoded source, before display crop. */
export type ShotTargetSelection = {
  version: 1;
  sourceSha256: string;
  timestampSeconds: number;
  point: { x: number; y: number };
};
export type TargetAssociationFrame = {
  timestampSeconds: number;
  status: "tracked" | "ambiguous" | "lost" | "gap";
  reason?: string;
  confidence: number;
  box?: { x: number; y: number; width: number; height: number };
};
export type ShotTargetAssociation = {
  version: 1;
  method: "conservative_geometry";
  selectionHash: string;
  frames: TargetAssociationFrame[];
  limitations: string;
};
export type BodyRegionObservation = {
  region: "head" | "torso" | "hips" | "legs" | "feet";
  observation: string | null;
  timestampSeconds: number | null;
};

/** Maps a touch through contain/cover scaling; rejects letterbox space. */
export function targetPointFromDisplay(
  touch: { x: number; y: number },
  display: { width: number; height: number },
  source: { width: number; height: number },
  fit: "contain" | "cover",
) {
  if (
    ![touch.x, touch.y, display.width, display.height, source.width, source.height].every(
      Number.isFinite,
    ) ||
    Math.min(display.width, display.height, source.width, source.height) <= 0 ||
    touch.x < 0 ||
    touch.y < 0 ||
    touch.x > display.width ||
    touch.y > display.height
  )
    return null;
  const scale = (fit === "contain" ? Math.min : Math.max)(
    display.width / source.width,
    display.height / source.height,
  );
  const x =
    (touch.x - (display.width - source.width * scale) / 2) / (source.width * scale);
  const y =
    (touch.y - (display.height - source.height * scale) / 2) / (source.height * scale);
  return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
}

/** For raw encoded coordinates only; decoded player frames are already upright. */
export function targetPointUpright(
  point: { x: number; y: number },
  clockwise: 0 | 90 | 180 | 270,
) {
  if (clockwise === 90) return { x: 1 - point.y, y: point.x };
  if (clockwise === 180) return { x: 1 - point.x, y: 1 - point.y };
  if (clockwise === 270) return { x: point.y, y: 1 - point.x };
  return { ...point };
}

export function validTargetSelection(
  value: unknown,
  duration = 30,
  sourceSha256?: string,
): value is ShotTargetSelection {
  if (!value || typeof value !== "object") return false;
  const v = value as ShotTargetSelection;
  return (
    Object.keys(v).sort().join(",") === "point,sourceSha256,timestampSeconds,version" &&
    v.version === 1 &&
    typeof v.sourceSha256 === "string" &&
    /^[a-f0-9]{64}$/.test(v.sourceSha256) &&
    (sourceSha256 === undefined || sourceSha256 === v.sourceSha256) &&
    typeof v.timestampSeconds === "number" &&
    Number.isFinite(v.timestampSeconds) &&
    v.timestampSeconds >= 0 &&
    v.timestampSeconds <= Math.min(30, duration) &&
    !!v.point &&
    Object.keys(v.point).sort().join(",") === "x,y" &&
    [v.point.x, v.point.y].every(
      (n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1,
    )
  );
}

/** Hash bytes are versioned, independent of JSON float/exponent formatting. */
export function targetSelectionBytes(selection: ShotTargetSelection) {
  if (!validTargetSelection(selection)) throw new Error("Invalid selected player.");
  const prefix = Uint8Array.from(`shot-target-v1\0${selection.sourceSha256}\0`, (c) =>
    c.charCodeAt(0),
  );
  const bytes = new Uint8Array(prefix.length + 24);
  bytes.set(prefix);
  const view = new DataView(bytes.buffer);
  [selection.timestampSeconds, selection.point.x, selection.point.y].forEach((n, i) =>
    view.setFloat64(prefix.length + i * 8, n === 0 ? 0 : n, false),
  );
  return bytes;
}
export function targetSelectionKey(selection: ShotTargetSelection | null | undefined) {
  return selection
    ? Array.from(targetSelectionBytes(selection), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join("")
    : "unseeded";
}
export function targetSelectionAvailable(
  service:
    | {
        targetSelectionAvailable?: boolean;
        targetSelectionContractVersion?: number;
        jointViewAvailable?: boolean;
        shotReviewAvailable?: boolean;
        bodyRegionFeedbackAvailable?: boolean;
      }
    | null
    | undefined,
) {
  return (
    service?.targetSelectionAvailable === true &&
    service.targetSelectionContractVersion === 1 &&
    service.jointViewAvailable === true &&
    service.shotReviewAvailable === true &&
    service.bodyRegionFeedbackAvailable === true
  );
}
export type TargetResultMetadata = {
  targetSelection?: ShotTargetSelection;
  targetAssociation?: ShotTargetAssociation;
  target?: { sourceSha256: string; selectionHash: string };
  targetConfirmed?: boolean;
  bodyRegions?: BodyRegionObservation[];
};
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const unit = (v: unknown): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1;

/** Reject partial metadata, stale choices, and any association that reacquires after a gap. */
export function validTargetMetadata(
  value: unknown,
  duration: number,
  expected?: ShotTargetSelection,
  expectedHash?: string,
): value is TargetResultMetadata {
  if (!record(value)) return false;
  if (value.targetSelection === undefined && value.targetAssociation === undefined)
    return expected === undefined;
  const seed = value.targetSelection,
    a = value.targetAssociation;
  if (
    !validTargetSelection(seed, duration) ||
    !record(a) ||
    a.version !== 1 ||
    a.method !== "conservative_geometry" ||
    typeof a.selectionHash !== "string" ||
    !/^[a-f0-9]{64}$/.test(a.selectionHash) ||
    typeof a.limitations !== "string" ||
    !a.limitations.trim() ||
    a.limitations.length > 2000 ||
    !Array.isArray(a.frames) ||
    a.frames.length < 1 ||
    a.frames.length > 1000
  )
    return false;
  if (
    (expected && targetSelectionKey(expected) !== targetSelectionKey(seed)) ||
    (expectedHash && a.selectionHash !== expectedHash)
  )
    return false;
  let previous = -1,
    tracked = false,
    stopped = false;
  for (const frame of a.frames) {
    if (
      !record(frame) ||
      typeof frame.timestampSeconds !== "number" ||
      !Number.isFinite(frame.timestampSeconds) ||
      frame.timestampSeconds <= previous ||
      frame.timestampSeconds < 0 ||
      frame.timestampSeconds > duration ||
      !unit(frame.confidence) ||
      typeof frame.status !== "string" ||
      !["tracked", "lost", "ambiguous", "gap"].includes(frame.status)
    )
      return false;
    previous = frame.timestampSeconds;
    if (frame.status === "tracked") {
      const b = frame.box;
      if (
        stopped ||
        frame.confidence < 0.7 ||
        !record(b) ||
        ![b.x, b.y, b.width, b.height].every(unit) ||
        b.width === 0 ||
        b.height === 0 ||
        (b.x as number) + (b.width as number) > 1.00001 ||
        (b.y as number) + (b.height as number) > 1.00001
      )
        return false;
      tracked = true;
    } else {
      if (frame.box !== undefined || frame.confidence !== 0) return false;
      if (tracked) stopped = true;
    }
  }
  return (
    tracked &&
    a.frames.some(
      (f) =>
        record(f) &&
        f.status === "tracked" &&
        Math.abs((f.timestampSeconds as number) - seed.timestampSeconds) <= 0.125,
    )
  );
}

export function validBodyRegionFeedback(value: unknown, duration: number) {
  if (!record(value)) return false;
  if (
    value.bodyRegions === undefined &&
    value.target === undefined &&
    value.targetConfirmed === undefined
  )
    return value.targetSelection === undefined;
  if (
    !validTargetMetadata(value, duration) ||
    !record(value.target) ||
    typeof value.targetConfirmed !== "boolean" ||
    !Array.isArray(value.bodyRegions) ||
    value.bodyRegions.length !== 5
  )
    return false;
  const a = value.targetAssociation!,
    seed = value.targetSelection!;
  if (
    value.target.sourceSha256 !== seed.sourceSha256 ||
    value.target.selectionHash !== a.selectionHash
  )
    return false;
  return ["head", "torso", "hips", "legs", "feet"].every((region, i) => {
    const row = value.bodyRegions![i] as unknown;
    if (!record(row) || row.region !== region) return false;
    if (row.observation === null) return row.timestampSeconds === null;
    return (
      value.targetConfirmed === true &&
      typeof row.observation === "string" &&
      !!row.observation.trim() &&
      row.observation.length <= 700 &&
      a.frames.some(
        (f) => f.status === "tracked" && f.timestampSeconds === row.timestampSeconds,
      )
    );
  });
}
export function targetAssociationAt(
  association: ShotTargetAssociation | undefined,
  time: number,
) {
  if (!association || !Number.isFinite(time)) return null;
  const nearest = association.frames.reduce<TargetAssociationFrame | null>(
    (best, f) =>
      !best ||
      Math.abs(f.timestampSeconds - time) < Math.abs(best.timestampSeconds - time)
        ? f
        : best,
    null,
  );
  return nearest && Math.abs(nearest.timestampSeconds - time) <= 0.16 ? nearest : null;
}

export function targetMetadataMatches(a: TargetResultMetadata, b: TargetResultMetadata) {
  if (!a.targetSelection && !b.targetSelection)
    return !a.targetAssociation && !b.targetAssociation;
  return (
    !!a.targetSelection &&
    !!b.targetSelection &&
    targetSelectionKey(a.targetSelection) === targetSelectionKey(b.targetSelection) &&
    !!a.targetAssociation &&
    a.targetAssociation.selectionHash === b.targetAssociation?.selectionHash
  );
}

export function targetPointToDisplay(
  point: { x: number; y: number },
  display: { width: number; height: number },
  source: { width: number; height: number },
  fit: "contain" | "cover",
) {
  if (
    !unit(point.x) ||
    !unit(point.y) ||
    ![display.width, display.height, source.width, source.height].every(
      (n) => Number.isFinite(n) && n > 0,
    )
  )
    return null;
  const scale = (fit === "contain" ? Math.min : Math.max)(
    display.width / source.width,
    display.height / source.height,
  );
  return {
    x: (display.width - source.width * scale) / 2 + point.x * source.width * scale,
    y: (display.height - source.height * scale) / 2 + point.y * source.height * scale,
  };
}

/** A capable connection must let the player choose before an unseeded paid review. */
export function allowAutomaticTargetlessReview(
  capabilityChecked: boolean,
  selectionAvailable: boolean,
) {
  return capabilityChecked && !selectionAvailable;
}
