import type { AppleCoachStatus } from "./appleCoach";

type AvailabilityTicket = { check: number; revision: number };
type SelectionState = {
  empty: boolean;
  idle: boolean;
  visible: boolean;
  remoteConfigured?: boolean;
};

/** Opening a remote-enabled deployment selects its existing gated flow, never sends. */
export function initialCoachMode(
  remoteEnabled: boolean,
  accessAllowed: boolean,
): "auto" | "offline" {
  return remoteEnabled && accessAllowed ? "auto" : "offline";
}

/** Availability may choose a free local default, never interrupt an active chat. */
export class AppleCoachSelection {
  private revision = 0;
  private check = 0;
  private touched = false;
  private choice: "default" | "guide" | "remote" | "apple" = "default";

  interact() {
    this.touched = true;
    this.revision++;
  }
  choose(choice: "guide" | "remote" | "apple") {
    this.choice = choice;
    this.interact();
  }
  newChat() {
    this.touched = false;
    this.revision++;
  }
  beginAvailability(): AvailabilityTicket {
    return { check: ++this.check, revision: this.revision };
  }
  completeAvailability(
    ticket: AvailabilityTicket,
    status: AppleCoachStatus,
    state: SelectionState,
  ) {
    const accepted = ticket.check === this.check;
    const eligible =
      accepted &&
      ticket.revision === this.revision &&
      !this.touched &&
      !state.remoteConfigured &&
      this.choice !== "guide" &&
      this.choice !== "remote" &&
      state.empty &&
      state.idle &&
      state.visible;
    return {
      accepted,
      mode: eligible
        ? status === "available"
          ? ("apple" as const)
          : ("offline" as const)
        : null,
    };
  }
}
