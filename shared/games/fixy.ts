import type { PlayerState } from '../types';

/** Fixy Raconteur settings, as resolved from gameInfo.ts. */
export interface FixyConfig {
  players: number;
  numRounds: number;
  /** Base seconds per turn (0 = untimed). Longer stories get extra time on top. */
  timeLimit: number;
  /** Max words added per turn (0 = no word limit). */
  wordLimit: number;
  /** Max characters added per turn. Never above 500. */
  charLimit: number;
  anonymous: boolean;
}

/** One piece of story text, as shown while editing. `fresh` = added since you last saw this story. */
export interface FixyEditSegment {
  text: string;
  fresh: boolean;
}

/** One piece of story text with its author, as shown in the reveal and final results. */
export interface FixyAuthoredSegment {
  text: string;
  /** playerId of the writer, or '' when the game is anonymous. */
  author: string;
  /** The round it was added in. */
  round: number;
}

/** One insertion a player makes: `text` goes in front of character `pos` of the story they were shown. */
export interface FixyInsert {
  pos: number;
  text: string;
}

/** What every client is showing during the synchronized final reveal. */
export interface FixyReveal {
  storyIndex: number;
  totalStories: number;
  /** The round being animated in right now. Text from earlier rounds is already on screen. */
  round: number;
  /** How long this step lasts, in ms, so clients can pace the typing animation. */
  stepMs: number;
  /** True on the last step of a story: the finished story is on screen. */
  complete: boolean;
  segments: FixyAuthoredSegment[];
}

/** One finished story in the results list. */
export interface FixyResultStory {
  segments: FixyAuthoredSegment[];
  text: string;
}

export interface FixyPlayerState extends PlayerState {
  state: 'EDITING' | 'WAITING' | 'REVEAL' | 'READING';
  /** EDITING: the story as it stands, split into old and fresh text. */
  segments?: FixyEditSegment[];
  /** EDITING / WAITING: the current round (0-based) and how many rounds there are. */
  round?: number;
  numRounds?: number;
  /** EDITING: when this turn ends (server clock, ms), or 0 when untimed. */
  deadline?: number;
  /** EDITING: the server's clock when this state was sent, to correct for clock drift. */
  serverNow?: number;
  /** EDITING: this turn's limits. */
  charLimit?: number;
  wordLimit?: number;
  /** WAITING: whether this player already submitted (false = they sat this round out). */
  submitted?: boolean;
}
