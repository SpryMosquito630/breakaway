import type { SharedLeague } from "./networkTypes";

type SelfLayout = { y: number; height: number };

/** Refreshes keep their identity; a different owner or weekly cohort starts afresh. */
export function leagueSelfScrollKey(
  league: SharedLeague | null,
  selfId?: string,
): string | null {
  if (
    !selfId ||
    league?.status !== "active" ||
    !league.cohortId ||
    !league.items.some((row) => row.player.id === selfId)
  )
    return null;
  return JSON.stringify([selfId, league.cohortId, league.start]);
}

/** Layout coordinates come from the row's immediate ScrollView content wrapper. */
export function leagueSelfScrollOffset(
  self: SelfLayout | null,
  viewportHeight: number,
  contentHeight: number,
): number | null {
  if (
    !self ||
    ![self.y, self.height, viewportHeight, contentHeight].every(Number.isFinite) ||
    self.y < 0 ||
    self.height <= 0 ||
    viewportHeight <= 0 ||
    contentHeight <= 0 ||
    self.y + self.height > contentHeight + 0.5
  )
    return null;
  return Math.max(
    0,
    Math.min(
      self.y + self.height / 2 - viewportHeight / 2,
      Math.max(0, contentHeight - viewportHeight),
    ),
  );
}

/** A small layout-event controller so an initial alignment never fights a drag. */
export function createLeagueSelfScrollController({
  enabled,
  focused,
}: {
  enabled: boolean;
  focused: boolean;
}) {
  let active = focused;
  let finished = false;
  let viewportHeight = 0;
  let contentHeight = 0;
  let self: SelfLayout | null = null;

  return {
    setFocused(next: boolean) {
      if (next && !active) finished = false;
      active = next;
    },
    setViewportHeight(height: number) {
      viewportHeight = height;
    },
    setContentHeight(height: number) {
      contentHeight = height;
    },
    setSelfLayout(layout: SelfLayout) {
      self = { y: layout.y, height: layout.height };
    },
    beginDrag() {
      finished = true;
    },
    align(scrollTo: (y: number) => boolean) {
      if (!enabled || !active || finished) return;
      const y = leagueSelfScrollOffset(self, viewportHeight, contentHeight);
      if (y !== null && scrollTo(y)) finished = true;
    },
  };
}
