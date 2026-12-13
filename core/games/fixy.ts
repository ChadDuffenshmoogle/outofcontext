import _ from 'lodash';
import { Game } from './game.js';
import type { Lobby } from '../Lobby.js';
import type { ResolvedGameConfig } from './game.js';
import type { GameState, PlayerState } from '@shared/types';
import type { GameMessageType } from '@shared/events';
import type {
  FixyAuthoredSegment,
  FixyInsert,
  FixyPlayerState,
  FixyResultStory,
  FixyReveal,
} from '@shared/games/fixy';

/** No player may ever add more than this many characters in one turn, whatever the settings say. */
export const HARD_CHAR_CAP = 500;
/** Extra seconds of turn time for every 500 characters already in the story (reading time). */
const EXTRA_SECONDS_PER_500 = 15;
/** How long the server waits past a deadline for the client's auto-submit before forcing the round on. */
const DEADLINE_GRACE_MS = 4000;

type Phase = 'WRITING' | 'REVEAL' | 'DONE';

interface FixyStory {
  owner: string;
  segments: FixyAuthoredSegment[];
}

interface Turn {
  story: number;
  deadline: number;
  submitted: boolean;
}

interface FixySaveBlob {
  version: 1;
  order: string[];
  stories: FixyStory[];
  phase: Phase;
  round: number;
  turns: Record<string, Turn>;
  lastSeen: Record<string, number>[];
  revealStory: number;
  revealStatus: FixyReveal['status'];
  finishedReading: Record<string, boolean>;
}

interface RevealStep {
  story: number;
  round: number;
  ms: number;
}

/** Remove invisible characters and tabs; keep line breaks but never more than two in a row. */
export function cleanInsert(text: string): string {
  return text
    .replace(/[​-‍﻿\r]/g, '')
    .replace(/\t/g, ' ')
    .replace(/\n{3,}/g, '\n\n');
}

export function countWords(text: string): number {
  return (text.match(/\S+/g) ?? []).length;
}

export function storyText(segments: FixyAuthoredSegment[]): string {
  return segments.map((s) => s.text).join('');
}

/**
 * Put each insertion into the story at its character position (positions refer to the story as the
 * player saw it). Inserting inside an existing piece splits it, so nobody's text is ever lost or
 * reattributed. Neighbouring pieces with the same author and round are merged back together.
 */
export function applyInserts(
  segments: FixyAuthoredSegment[],
  inserts: FixyInsert[],
  author: string,
  round: number,
): FixyAuthoredSegment[] {
  const sorted = _.sortBy(inserts, (i) => i.pos);
  const out: FixyAuthoredSegment[] = [];
  let offset = 0;
  let k = 0;

  for (const seg of segments) {
    let start = 0;
    while (k < sorted.length && sorted[k].pos < offset + seg.text.length) {
      const cut = sorted[k].pos - offset;
      if (cut > start) out.push({ ...seg, text: seg.text.slice(start, cut) });
      out.push({ text: sorted[k].text, author, round });
      start = Math.max(start, cut);
      k++;
    }
    if (start < seg.text.length) out.push({ ...seg, text: seg.text.slice(start) });
    offset += seg.text.length;
  }
  for (; k < sorted.length; k++) out.push({ text: sorted[k].text, author, round });

  const merged: FixyAuthoredSegment[] = [];
  for (const seg of out) {
    if (!seg.text) continue;
    const last = merged[merged.length - 1];
    if (last && last.author === seg.author && last.round === seg.round) last.text += seg.text;
    else merged.push({ ...seg });
  }
  return merged;
}

/**
 * Fixy Raconteur. Every player starts a story, then the stories rotate one seat per round. On your
 * turn you see the whole story and can add text anywhere in it, but you can never remove anyone's
 * text, and once you submit, your own text is locked too. At the end every story replays round by
 * round on every screen at the same moment, then all the stories are listed for copying.
 */
export class Fixy extends Game {
  order: string[] = [];
  stories: FixyStory[] = [];
  phase: Phase = 'WRITING';
  round = 0;
  /** This round's turns, by player. A player missing here sits the round out. */
  turns: Record<string, Turn> = {};
  /** Per story: the last round each player wrote in it. */
  lastSeen: Record<string, number>[] = [];
  /** Which shown story the reveal is on, whether it is waiting, animating or finished, and which step. */
  revealStory = 0;
  revealStatus: FixyReveal['status'] = 'ready';
  revealStep = 0;
  finishedReading: Record<string, boolean> = {};
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(lobby: Lobby, config: ResolvedGameConfig, players: string[]) {
    super(lobby, config, players);
    this.config.charLimit = Math.min(HARD_CHAR_CAP, config.charLimit || HARD_CHAR_CAP);
  }

  override start(): void {
    this.order = _.shuffle(this.players);
    this.stories = this.order.map((owner) => ({ owner, segments: [] }));
    this.lastSeen = this.order.map(() => ({}));
    this.startRound(0);
  }

  override save(): unknown {
    const blob: FixySaveBlob = {
      version: 1,
      order: this.order,
      stories: this.stories,
      phase: this.phase,
      round: this.round,
      turns: this.turns,
      lastSeen: this.lastSeen,
      revealStory: this.revealStory,
      revealStatus: this.revealStatus,
      finishedReading: this.finishedReading,
    };
    return blob;
  }

  override restore(blob: unknown): void {
    const b = blob as FixySaveBlob;
    if (!b || b.version !== 1) return;
    Object.assign(this, {
      order: b.order,
      stories: b.stories,
      phase: b.phase,
      round: b.round,
      turns: b.turns,
      lastSeen: b.lastSeen,
      finishedReading: b.finishedReading,
    });
    if (this.phase === 'WRITING') {
      this.armRoundTimer();
    } else if (this.phase === 'REVEAL') {
      // A replay cut off by a restart goes back to its Play screen; the host just presses Play again.
      this.revealStory = b.revealStory ?? 0;
      this.revealStatus = b.revealStatus === 'complete' ? 'complete' : 'ready';
    }
  }

  override stop(): void {
    this.clearTimer();
  }

  override cleanup(): void {
    this.clearTimer();
  }

  override isFinished(): boolean {
    return this.phase === 'DONE';
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  // ----- Writing rounds -------------------------------------------------------------------------

  private startRound(round: number): void {
    this.clearTimer();
    this.round = round;
    this.turns = {};
    const connected = new Set(this.connectedPlayers());
    const n = this.order.length;
    const now = Date.now();

    this.order.forEach((pid, i) => {
      // A story whose writer is away this round is "parked": it simply skips the round.
      if (!connected.has(pid)) return;
      const story = (i + round) % n;
      this.turns[pid] = { story, deadline: this.deadlineFor(story, now), submitted: false };
    });

    this.armRoundTimer();
    this.sendGameInfo();
  }

  /** Base time plus extra reading time as the story grows. 0 when the game is untimed. */
  private deadlineFor(story: number, now: number): number {
    const base = this.config.timeLimit;
    if (!base) return 0;
    const length = storyText(this.stories[story].segments).length;
    const extra = Math.floor(length / 500) * EXTRA_SECONDS_PER_500;
    return now + (base + extra) * 1000;
  }

  /** Force the round on shortly after the last deadline, in case a client never auto-submitted. */
  private armRoundTimer(): void {
    this.clearTimer();
    const deadlines = Object.values(this.turns).map((t) => t.deadline).filter(Boolean);
    if (!deadlines.length) return;
    const wait = Math.max(0, Math.max(...deadlines) + DEADLINE_GRACE_MS - Date.now());
    this.timer = setTimeout(() => {
      this.timer = null;
      if (this.phase !== 'WRITING') return;
      for (const turn of Object.values(this.turns)) turn.submitted = true;
      this.finishRoundIfReady();
    }, wait);
  }

  private finishRoundIfReady(): void {
    const turns = Object.values(this.turns);
    // Nobody was here when the round began: wait for someone to come back rather than racing through.
    if (!turns.length) return;
    if (turns.some((t) => !t.submitted)) {
      this.sendGameInfo();
      return;
    }
    if (this.round + 1 < this.config.numRounds) this.startRound(this.round + 1);
    else this.startReveal();
  }

  private handleSubmit(pid: string, data: unknown): void {
    if (this.phase !== 'WRITING') return;
    const turn = this.turns[pid];
    if (!turn || turn.submitted) return;
    const raw = (data as { inserts?: unknown } | null)?.inserts;
    if (!Array.isArray(raw)) return;

    const story = this.stories[turn.story];
    const length = storyText(story.segments).length;
    const inserts: FixyInsert[] = [];
    for (const item of raw) {
      const pos = (item as FixyInsert)?.pos;
      const text = cleanInsert(typeof item?.text === 'string' ? item.text : '');
      if (!Number.isInteger(pos) || pos < 0 || pos > length) return;
      if (text) inserts.push({ pos, text });
    }

    const added = inserts.map((i) => i.text).join('');
    if (added.length > this.config.charLimit) return;
    const words = _.sumBy(inserts, (i) => countWords(i.text));
    if (this.config.wordLimit && words > this.config.wordLimit) return;
    // Every story needs an opening line before it can be passed on.
    if (!length && !added.trim()) return;

    story.segments = applyInserts(story.segments, inserts, pid, this.round);
    this.lastSeen[turn.story][pid] = this.round;
    turn.submitted = true;
    this.finishRoundIfReady();
  }

  // ----- Reveal ---------------------------------------------------------------------------------

  /** Indices of the stories that have any text (an empty story is never shown). */
  private shownStories(): number[] {
    return this.stories.map((s, i) => (s.segments.length ? i : -1)).filter((i) => i >= 0);
  }

  /** The animation steps for one story: one per round that added something to it. */
  private stepsFor(story: number): RevealStep[] {
    const segments = this.stories[story].segments;
    const rounds = _.uniq(segments.map((s) => s.round)).sort((a, b) => a - b);
    return rounds.map((round) => {
      const chars = _.sumBy(
        segments.filter((s) => s.round === round),
        (s) => s.text.length,
      );
      return { story, round, ms: _.clamp(1500 + chars * 35, 2500, 10000) };
    });
  }

  /** Writing is over: either show the first story's Play screen, or go straight to the results. */
  private startReveal(): void {
    this.clearTimer();
    this.turns = {};
    if (!this.config.replay || !this.shownStories().length) {
      this.finishReveal();
      return;
    }
    this.phase = 'REVEAL';
    this.revealStory = 0;
    this.revealStatus = 'ready';
    this.revealStep = 0;
    this.sendGameInfo();
  }

  private finishReveal(): void {
    this.clearTimer();
    this.phase = 'DONE';
    this.sendGameInfo();
  }

  /** The host, or anyone if the host is not a connected player (so the reveal can never get stuck). */
  private host(): string {
    const admin = this.lobby.admin;
    return this.connectedPlayers().includes(admin) ? admin : '';
  }

  private canControl(pid: string): boolean {
    const host = this.host();
    return host ? pid === host : this.connectedPlayers().includes(pid);
  }

  /** Play: start the current story, or move on to the next one and start it. */
  private handlePlay(pid: string): void {
    if (this.phase !== 'REVEAL' || !this.canControl(pid)) return;
    if (this.revealStatus === 'playing') return;
    if (this.revealStatus === 'complete') {
      if (this.revealStory + 1 >= this.shownStories().length) {
        this.finishReveal();
        return;
      }
      this.revealStory++;
    }
    this.revealStatus = 'playing';
    this.revealStep = 0;
    this.playRevealStep();
  }

  private playRevealStep(): void {
    const story = this.shownStories()[this.revealStory];
    const step = this.stepsFor(story)[this.revealStep];
    if (!step) {
      this.revealStatus = 'complete';
      this.sendGameInfo();
      return;
    }
    this.sendGameInfo();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.revealStep++;
      this.playRevealStep();
    }, step.ms);
  }

  private currentReveal(): FixyReveal | undefined {
    if (this.phase !== 'REVEAL') return undefined;
    const shown = this.shownStories();
    const story = shown[this.revealStory];
    if (story === undefined) return undefined;
    const steps = this.stepsFor(story);
    const segments = this.authored(this.stories[story].segments);
    const base = {
      storyIndex: this.revealStory,
      totalStories: shown.length,
      status: this.revealStatus,
      host: this.host(),
    };
    if (this.revealStatus === 'ready') return { ...base, round: 0, stepMs: 0, segments: [] };
    if (this.revealStatus === 'complete') {
      return { ...base, round: steps[steps.length - 1]?.round ?? 0, stepMs: 0, segments };
    }
    const step = steps[this.revealStep];
    return {
      ...base,
      round: step.round,
      stepMs: step.ms,
      segments: segments.filter((s) => s.round <= step.round),
    };
  }

  private authored(segments: FixyAuthoredSegment[]): FixyAuthoredSegment[] {
    return this.config.anonymous ? segments.map((s) => ({ ...s, author: '' })) : segments;
  }

  compileStories(): FixyResultStory[] {
    return this.stories
      .filter((s) => s.segments.length)
      .map((s) => ({ segments: this.authored(s.segments), text: storyText(s.segments) }));
  }

  // ----- Messages and state ---------------------------------------------------------------------

  override onPlayersChanged(): void {
    if (this.phase === 'WRITING') {
      const connected = new Set(this.connectedPlayers());
      if (!Object.keys(this.turns).length && connected.size) {
        this.startRound(this.round);
        return;
      }
      // Someone left mid-turn: their story keeps what it had and moves on without them.
      for (const [pid, turn] of Object.entries(this.turns)) {
        if (!connected.has(pid)) turn.submitted = true;
      }
      this.finishRoundIfReady();
    } else if (this.phase === 'DONE') {
      this.endIfEveryoneDone();
    } else {
      this.sendGameInfo();
    }
  }

  private endIfEveryoneDone(): void {
    const present = this.connectedPlayers();
    if (present.length && present.every((p) => this.finishedReading[p])) this.lobby.endGame();
    else this.sendGameInfo();
  }

  override handleMessage(pid: string, type: GameMessageType, data: unknown): void {
    switch (type) {
      case 'fixy:submit':
        this.handleSubmit(pid, data);
        break;
      case 'fixy:play':
        this.handlePlay(pid);
        break;
      case 'fixy:finish':
        if (this.phase === 'REVEAL' && this.canControl(pid)) this.finishReveal();
        break;
      case 'fixy:result':
        if (this.phase === 'DONE') this.emitTo(pid, 'fixy:result', this.compileStories());
        break;
      case 'fixy:done':
        if (this.phase !== 'DONE') return;
        this.finishedReading[pid] = data === true;
        this.endIfEveryoneDone();
        break;
    }
  }

  override getPlayerState(pid: string): PlayerState {
    if (this.phase === 'REVEAL') return { id: pid, state: 'REVEAL' } as FixyPlayerState;
    if (this.phase === 'DONE') return { id: pid, state: 'READING' } as FixyPlayerState;

    const turn = this.turns[pid];
    const base = { id: pid, round: this.round, numRounds: this.config.numRounds };
    if (!turn || turn.submitted) {
      return { ...base, state: 'WAITING', submitted: !!turn } as FixyPlayerState;
    }

    // Highlight what changed since this player last wrote in this story; if they never have, what
    // the previous writer just added.
    const seen = this.lastSeen[turn.story][pid] ?? this.round - 2;
    const segments = this.stories[turn.story].segments.map((s) => ({
      text: s.text,
      fresh: s.round > seen,
    }));
    return {
      ...base,
      state: 'EDITING',
      segments,
      deadline: turn.deadline,
      serverNow: Date.now(),
      charLimit: this.config.charLimit,
      wordLimit: this.config.wordLimit,
    } as FixyPlayerState;
  }

  private progress(): number {
    const rounds = this.config.numRounds;
    if (this.phase !== 'WRITING') return 1;
    const turns = Object.values(this.turns);
    const done = turns.length ? turns.filter((t) => t.submitted).length / turns.length : 0;
    return (this.round + done) / rounds;
  }

  override getState(): GameState {
    const icons = Object.fromEntries(
      this.players.map((p) => {
        if (this.phase === 'DONE') return [p, this.finishedReading[p] ? 'check' : 'clock'];
        if (this.phase === 'REVEAL') return [p, 'clock'];
        const turn = this.turns[p];
        return [p, !turn ? 'clock' : turn.submitted ? 'check' : 'pencil'];
      }),
    );
    return {
      icons,
      progress: this.progress(),
      isComplete: this.phase === 'DONE',
      fixyReveal: this.currentReveal(),
    };
  }
}
