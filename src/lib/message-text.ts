import type { CardDesign } from "./card-design";

/** Long enough to say something, short enough to be read. */
export const BODY_MAX = 300;
/** About what fits on a lock screen. */
export const NEARBY_MAX = 80;
/** The furthest ahead a message can be set. */
export const DAYS_AHEAD = 60;

export type Audience = "everyone" | "quiet" | "one";
export type Auto = "last" | "ready" | "quiet";
export const AUTO = ["last", "ready", "quiet"] as const;

/** The messages that send themselves, in full. */
export const autoText = (kind: Auto, { reward }: Pick<CardDesign, "reward">, count = 1): string =>
  ({
    last: `One more stamp and your card is full. Your reward: ${reward}.`,
    ready: `Your card is full. Your reward is ready: ${reward}.`,
    quiet: count > 0 ? "We’ve missed you. Your stamps are still on your card." : "We’ve missed you. Your card is still here.",
  })[kind];
