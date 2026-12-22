// The Dazzer plugin's contract: what the reminders keep for a session, kept under the plugin's own name.

// The shapes below are copies of the hooks' own (named in each comment): Claude Code's check wants
// this contract self-contained, with no import, so a change to one of those must be made here too.

/** How much Dazzer says in a chat: hooks/report.tsx's Speaking. */
export type Speaking = 'quiet' | 'full'
/** A prompt's origin, as the engine stamped it: hooks/prompt-origin.ts's Origin, renamed since inside declare module 'claude-code' a bare Origin, and PromptOrigin, are the engine's own. */
export type DazzerPromptOrigin = { from: 'person' | 'plugin' | 'notice' | 'other'; command: string | null; meta: boolean }
/** One of the person's own skills, as Dazzer's answer names it: hooks/start.tsx's OwnWay. */
export type OwnWay = { name: string; key: string }
/** One of the person's own corrections, as Dazzer's answer hands it over: hooks/start.tsx's Correction. */
export type Correction = { name: string | null; summary: string }
/** A skill's program at the version this chat was given: hooks/launch.tsx's Program. */
export type Program = { key: string; version: string | number; files: readonly { path: string; sha256: string }[] }
/** What kind of act a tool call is: hooks/act-kind.ts's ActKind. */
export type ActKind = 'dazzer' | 'send' | 'read_other_tool' | 'could_matter' | 'local' | 'public_web'
/** Why a check could not run as the rules say, or why an act was held as it was: hooks/guard.tsx's Why. */
export type Why = 'unclassified' | 'dazzer_unreachable' | 'classifier_failed' | 'rules_unreadable' | 'matcher_unknown'
/** Dazzer's answer about the core, its live rules (matcher as served, unread) and a program yes's reach: hooks/guard.tsx's GuardRead. */
export type GuardRead = {
  on: 'on' | 'off' | 'could_not_check'
  rules: { key: string; matcher: unknown; strength: string; words?: string }[]
  programYesScope?: string
}

/** What every report carries: its own key and its chat (hooks/report.tsx's Keyed). */
export type Keyed = { event_key: string; session_hash: string }
/** One report queued for Dazzer, as hooks/report.tsx's ReportEvent has it, each member as it is there. */
export type ReportEvent =
  | (Keyed & {
      kind: 'chat_loaded'
      app_version?: string
      plugin_provenance: 'installed' | 'inline' | 'unknown'
      update_path: 'first' | 'none' | 'background' | 'by_command' | 'unknown'
      started_at?: string
      install_hash?: string
      parts: { name: string; version: string }[]
      skills_carried: { name: string; version?: number; manifest_digest?: string }[]
      old_folder?: { present: boolean; template_version?: string | number }
    })
  | (Keyed & { kind: 'skill_opened'; skill: string; route: 'typed' | 'skill_tool' | 'preload' | 'unknown' } & (
      | { plugin: 'dazzer'; version?: number; manifest_digest?: string }
      | { source: 'own'; way_key: string }
    ))
  | (Keyed & {
      kind: 'chat_added'
      source: 'module' | 'capture_sweep' | 'resume' | 'skill_body'
      chars_added: number
      lines_added: number
      recall_failed: number
      recall_timed_out: number
      hook_errors: number
      queue_dropped?: number
      speaking: Speaking
      plugin_version: string
      core_set_version?: number
    })
  | (Keyed & {
      kind: 'verdict'
      guardrail: string | null
      strength: 'note' | 'ask' | 'stop'
      verdict: 'stopped' | 'asked' | 'let_through_with_yes' | 'noted'
      act_fingerprint: string
      tool_label: string
      act_class: string
      act_ran: boolean
      why?: string
      answer?: 'yes' | 'no' | 'unclear'
      answer_language?: string
      occurred_at: string
    })
  | (Keyed & { kind: 'check_could_not_run'; guardrail: string | null; why: string; act_class?: string })
  | (Keyed & { kind: 'notice_shown'; notice: 'dazzer_unreachable' })
  | (Keyed & {
      kind: 'program_ran'
      way_key: string
      way_version: string
      path: string
      outcome: 'worked' | 'refused_mismatch' | 'failed'
      exit_code: number
    })

/**
 * What a server's tool description said of the server (Claude Code's `tool.describe`, its
 * `mcpServer`): the transport, and the address where the host states one. How Dazzer is told apart
 * by its address rather than by its name.
 */
export type ServerFacts = {
  /** The transport in the server's config: `http`, `stdio`, `claudeai-proxy` for a Claude account connector. */
  type: string
  /** Scheme, host and any port, as `URL.origin` gives it; absent where the host withholds it. */
  origin?: string
  /**
   * The account connector's id, only where Claude Code vouches for it: claude.ai's own connector, or
   * the id a host such as the desktop app states on its own `sdk` server. Never one a file wrote.
   */
  connectorId?: string
}

declare module 'claude-code' {
  interface PluginState {
    'dazzer': {
      /**
       * What each MCP server's tool descriptions said of it in this session, by the server's name
       * as a tool name spells it (`claude_ai_Dazzer`): how Dazzer is told by its address, or, for an
       * account connector the host vouches for with no address, by its connectorId and its tools.
       */
      described: Record<string, ServerFacts>
      /**
       * Whether this session has had a message from the person: only its first waits for Dazzer, and
       * until it has, the reminders never say Dazzer is not connected.
       */
      hadMessage: boolean
      /** How many compactions of the main conversation its pick-up has not yet reached the AI for; 0 for none. */
      compacted: number
      /** The memory's default mode, as Dazzer's answer to this chat's load named it; null when it named none. */
      speakingDefault: Speaking | null
      /** The lines this chat has had once: on quiet the connect and sign-in lines, on full the start-up lookup line. */
      toldOnce: string[]
      /** Whether any call to Dazzer has come back in this chat, an error included. */
      reached: boolean
      /** Whether this chat's load has gone to a confirmed Dazzer, answered or not. */
      loadSent: boolean
      /** Whether the chat has started, restarted or been compacted since its thread was last told. */
      threadDue: boolean
      /** The reports queued in this chat for Dazzer's computer_report, with how many were made and dropped. */
      reports: { events: ReportEvent[]; made: number; dropped?: number }
      /** How the person's latest prompt in this chat was stamped; null before the chat's first. */
      lastOrigin: DazzerPromptOrigin | null
      /** The plugin skills a Skill tool call names while that call is in flight. */
      skillCalls: string[]
      /** When the module started in this chat, by the computer's clock; null until it has. */
      startedAt: string | null
      /** The person's own skills this chat's connection was listed, from Dazzer's answer to its load. */
      ownWays: OwnWay[]
      /** The programs of the person's own skills, at the versions this chat was given, from Dazzer's last answer. */
      programs: Program[]
      /** The person's own corrections Dazzer handed over in its answer to this chat's load. */
      corrections: Correction[]
      /** Whether the corrections have gone with a message in this chat. */
      correctionsShown: boolean
      /** The start lines of Dazzer's answer to this chat's load and those it wrote about the person's skills; null until one has come. */
      startKept: { lines: string[]; fromDazzer: string[] } | null
      /** Whether the start lines have gone with a message in this chat, so they never go twice. */
      startShown: boolean
      /** How many lines of this chat's save-reminder spool are queued. */
      spoolRead: number
      /** What a connection known only by its kept name and tools answered: its latest load answer and the events it let go; null for none. */
      unconfirmed: { server: string; load: string[] | null; gone: ReportEvent[] } | null
      /** Dazzer's last answer about the core and the live rules; null until one is read. */
      guardRead: GuardRead | null
      /** The act asked about, waiting for the person's own next message; null for none. */
      guardWaiting: { key: string; server?: string; kind: ActKind; rule: string | null; why?: Why; label: string } | null
      /** The yeses the person gave in this chat: each act's fingerprint, once, and each server read. */
      guardYes: { acts: string[]; servers: string[] }
      /** The checks and notices already reported in this chat, each once. */
      guardSaid: string[]
    }
  }
}
