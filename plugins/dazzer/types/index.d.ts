// The Dazzer plugin's contract: what the reminders keep for a session, kept under the plugin's own name.
//
// ONE TRUTH. Claude Code's check wants this file to stand alone, with no import, so every shape the
// session keeps is written here and nowhere else: the hooks take it from here, and that check types
// the module against it (tests/strict-validate).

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
  /** A tool only Dazzer has was described on it in this session. */
  own?: true
}

/** What a chat keeps of the control. */
export type Control = {
  isOn: boolean
  /** The workspace this chat holds to, by its number: the person's pick, or the one it showed when the default moved; null while neither. */
  pick: number | null
  /** Whether the line is open; null until the person opens or closes it. */
  isOpen: boolean | null
  /** Dazzer was off in this conversation and turned on again, so what was said meanwhile is in it. */
  wasOff: boolean
  /** The AI was told so since Dazzer was last turned on again. */
  isTold: boolean
  /** Whether the AI was told which workspace the person picked, since the pick or the last compaction or restart; null while the person has picked none. */
  isPickTold: boolean | null
  /** How many times Dazzer was turned off or on, or its workspace changed: the save reminder starts again at each. */
  changes: number
  /** How many times any of this changed, so the later of two copies is known. */
  presses: number
}

/** The person's workspaces on one connection, as Dazzer's answer to a chat's load lists them, and which tool takes one as what. */
export type Roster = {
  /** The connection's server, as a tool's name spells it. */
  server: string
  /** The person's home; with none stored, the only one; null when there is neither, or the stored one is not in the list. */
  home: number | null
  /** Where a call that names none acts now, as Dazzer's own answers say, else home. */
  acts: number | null
  list: { workspace_id: number; name: string }[]
  named_by: { workspace: string[]; workspace_id: string[] }
}

/** How a skill was opened: typed by the person, through the Skill tool, a preload, or not known. */
export type Route = 'typed' | 'skill_tool' | 'preload' | 'unknown'
/** Where the plugin came from: installed from a marketplace, loaded from a folder, or not known. */
export type Provenance = 'installed' | 'inline' | 'unknown'
/** How the plugin reached the version this chat runs. */
export type UpdatePath = 'first' | 'none' | 'background' | 'by_command' | 'unknown'

/**
 * What every event carries: its own key, so a retry is kept once, and its chat. `to` is the plugin's
 * own, never sent as part of it: the one workspace it goes to; none is the person's default in Dazzer.
 */
export type Keyed = { event_key: string; session_hash: string; to?: number }

export type ChatLoaded = Keyed & {
  kind: 'chat_loaded'
  app_version?: string
  /** The Claude app that ran the chat, as appOf reads it. */
  app: string
  plugin_provenance: Provenance
  /** The marketplace the installed copy came from: its id's part after @, when Dazzer can keep it. */
  marketplace?: string
  /** The installed copy the chat loaded: sha256 of the computer's key, the copy's scope and its project folder. */
  copy?: string
  update_path: UpdatePath
  started_at?: string
  install_hash?: string
  parts: { name: string; version: string }[]
  /**
   * Each skill the plugin carries: Dazzer's rules, by name. A version, were a carried skill to have
   * one, is the whole number Dazzer keeps: Dazzer refuses one sent as text, and the event with it.
   */
  skills_carried: { name: string; version?: number; manifest_digest?: string }[]
  old_folder?: OldFolder
}

/**
 * One of this plugin's own skills opened, with a version only as skills_carried gives one; or one
 * of the person's own skills Dazzer served, with Dazzer's key as its `skill` too, never its name, and
 * no version: Dazzer reads it from what it served on this chat's connection.
 */
export type SkillOpened = Keyed & { kind: 'skill_opened'; skill: string; route: Route } & (
    | { plugin: 'dazzer'; version?: number; manifest_digest?: string }
    | { source: 'own'; way_key: string }
  )

/** Whether the old Dazzer folder's marker files were found in the chat's folder, and its template's version. */
export type OldFolder = { present: boolean; template_version?: string | number }

/** How much Dazzer says in a chat, as Dazzer tells it. */
export type Speaking = 'quiet' | 'full'

/** Where a chat's AI last saved its place: the chat, the thread, the workspace when the AI named one, and a SHA-256 hash of the words saved, never the words. */
export type SavedPlace = { chat: string; thread: string; mark: string; workspace?: number }

/**
 * What the plugin added to one message, or at one boundary, and what failed there: counts, fixed
 * words and versions, never a word of the chat.
 */
export type ChatAdded = Keyed & {
  kind: 'chat_added'
  source: 'module' | 'capture_sweep' | 'resume' | 'skill_body'
  chars_added: number
  lines_added: number
  recall_failed: number
  recall_timed_out: number
  hook_errors: number
  /** Events the queue let go past QUEUE_MOST since the last chat_added. */
  queue_dropped?: number
  /** The mode the boundary obeyed: quiet adds only the person's corrections and a recall that found something. */
  speaking: Speaking
  plugin_version: string
  /** The Claude app that ran the chat, as appOf reads it. */
  app: string
  /** Never sent: the add-on carries no core (docs/decisions/0006). */
  core_set_version?: number
}

/** One act the guard held or noted. guardrail is null while no rule could be read. */
export type Verdict = Keyed & {
  kind: 'verdict'
  guardrail: string | null
  strength: 'note' | 'ask' | 'stop'
  verdict: 'stopped' | 'asked' | 'let_through_with_yes' | 'noted'
  act_fingerprint: string
  /** The tool's own name, without its connection's. */
  tool_label: string
  act_class: string
  act_ran: boolean
  why?: string
  answer?: 'yes' | 'no' | 'unclear'
  answer_language?: string
  occurred_at: string
}

/** A check that could not run as the rules say. act_class is the plugin's own, for a rule not read yet, and never sent. */
export type CheckCouldNotRun = Keyed & { kind: 'check_could_not_run'; guardrail: string | null; why: string; act_class?: string }

/** A notice the person was shown. */
export type NoticeShown = Keyed & { kind: 'notice_shown'; notice: 'dazzer_unreachable' }

/** A program the launcher ran, or refused. */
export type ProgramRan = Keyed & { kind: 'program_ran'; way_key: string; way_version: string; path: string; outcome: 'worked' | 'refused_mismatch' | 'failed'; exit_code: number }

/** One act on Dazzer's control in a chat that took effect, or that it was shown that day: a fixed word, never one of the chat's. */
export type ControlAct = Keyed & {
  kind: 'control_act'
  act: 'shown' | 'closed' | 'reopened' | 'turned_off' | 'turned_on' | 'picked'
  at: string
  plugin_version: string
  /** Only with shown: how many workspaces the menu could offer. */
  workspaces_listed?: number
}

export type ReportEvent = ChatLoaded | SkillOpened | ChatAdded | Verdict | CheckCouldNotRun | NoticeShown | ProgramRan | ControlAct

/** The chat's queue: the events waiting, how many it has made, for each event's key, and how many it let go since the last chat_added took the count. */
export type Queue = { events: ReportEvent[]; made: number; dropped?: number }

/**
 * A prompt's origin, as the engine stamped it. Not named Origin or PromptOrigin: inside declare module
 * 'claude-code' those are the engine's own.
 */
export type DazzerPromptOrigin = {
  from: 'person' | 'plugin' | 'notice' | 'other'
  /** The slash command it runs, without its slash; null when it runs none. */
  command: string | null
  /** True on a prompt the person does not see as typed. */
  meta: boolean
}

/** What kind of act a tool call is (hooks/act-kind.ts). */
export type ActKind = 'dazzer' | 'send' | 'read_other_tool' | 'could_matter' | 'local' | 'public_web'

/** One of the person's own skills this chat's connection was listed, as Dazzer's answer names it. */
export type OwnWay = { name: string; key: string }

/** One of the person's own corrections, as Dazzer's answer hands it over. */
export type Correction = { name: string | null; summary: string }

/** A skill's programs as Dazzer's answer names them, at the version this chat was given. */
export type Program = { key: string; version: string | number; files: readonly { path: string; sha256: string }[] }

/** Why a check could not run as the rules say, or why an act was held as it was. */
export type Why = 'unclassified' | 'dazzer_unreachable' | 'classifier_failed' | 'rules_unreadable' | 'matcher_unknown'

/** A live computer rule, as Dazzer's answer gives it. */
export type Rule = { key: string; matcher: unknown; strength: string; words?: string }
/** What Dazzer's last answer said: whether the memory is on the core, its live computer rules, and how far a program's yes reaches. */
export type GuardRead = { on: 'on' | 'off' | 'could_not_check'; rules: Rule[]; programYesScope?: string }
/** The same from the workspace the person picked, and which one it is. */
export type PickSaid = { workspace: number; said: GuardRead }

/**
 * What a connection known only by KNOWN_DAZZER answered and took off the queue: Dazzer's latest
 * answer to each of the chat's loads, and every event its answers let go, kept until it can be settled.
 */
export type Unconfirmed = { server: string; loads: { to?: number; blocks: string[] }[]; gone: ReportEvent[] }

/** The act asked about, waiting for the person's own next message. */
export type Waiting = { key: string; server?: string; kind: ActKind; rule: string | null; why?: Why; label: string }

/** The yeses the person gave in this chat: each act's fingerprint, once, and each server read. */
export type Yes = { acts: string[]; servers: string[] }

declare module 'claude-code' {
  interface PluginState {
    'dazzer': {
      /**
       * What each MCP server's tool descriptions said of it in this session, by the server's name
       * as a tool name spells it (`claude_ai_Dazzer`): how Dazzer is told by its address, or, for a
       * connector of the account with no address stated, by its tools.
       */
      described: Record<string, ServerFacts>
      /**
       * Since when each server has been connected with none of its tools listed, in milliseconds, by
       * the same names: one that lists none for long has none, and keeps nothing from Dazzer.
       */
      toolless: Record<string, number>
      /**
       * Whether this session has had a message from the person: only its first waits for Dazzer, and
       * until it has, the reminders never say Dazzer is not connected.
       */
      hadMessage: boolean
      /** How many compactions of the main conversation its pick-up has not yet reached the AI for; 0 for none. */
      compacted: number
      /**
       * Whether Dazzer is on in this chat, which workspace it uses and whether its line is open; null
       * until the person first presses the control. Kept with the conversation, so a reopened chat and
       * a fork have it back.
       */
      control: Control | null
      /** The person's workspaces on each Dazzer connection, as it last listed them; none until one has. */
      rosters: Roster[]
      /** Whether that list was asked for when this chat opened. */
      opened: boolean
      /** The day the control was last shown in this chat with its workspaces known; null where it never was. */
      shownOn: string | null
      /** How many of Dazzer's tools the engine's list last held and how many were hidden, so what is drawn from it is drawn again when it changes. */
      pool: string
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
      /** Where this chat's AI last saved its place, and a hash of what it saved; null until it has. */
      savedPlace: SavedPlace | null
      /** The reports queued in this chat for Dazzer's computer_report, with how many were made and dropped. */
      reports: Queue
      /** Whether this chat's load has been made, so it is reported once. */
      loadMade: boolean
      /** What that load said, for the one a picked workspace gets; null until it is made. */
      loadSaid: ChatLoaded | null
      /** The keys of the loads on their way to Dazzer now. */
      loading: string[]
      /** The loads waited for once, for the whole limit, and not answered since, each with when it was last sent or given up. */
      givenUp: Record<string, number>
      /** The Dazzers that did not answer a call of this module's in time, each with when, and whether the AI was told. */
      silent: Record<string, { at: number; isTold: boolean }>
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
      /** The compaction whose dropped corrections were handed over while it still waits for its saved place; 0 when none waits. */
      correctedFor: number
      /** The start lines of Dazzer's answer to this chat's load and those it wrote about the person's skills; null until one has come. */
      startKept: { lines: string[]; fromDazzer: string[] } | null
      /** Whether the start lines have gone with a message in this chat, so they never go twice. */
      startShown: boolean
      /** How many lines of this chat's save-reminder spool are queued. */
      spoolRead: number
      /** What a connection known only by its kept name and tools answered and took off the queue; null for none. */
      unconfirmed: Unconfirmed | null
      /** Dazzer's last answer about the core and the live rules; null until one is read. */
      guardRead: GuardRead | null
      /** The same from the workspace the person picked, and which one it is; null until one is read. */
      pickSaid: PickSaid | null
      /** The load an act waited for to have the picked workspace's rules, which no act waits for again; null for none. */
      pickWaited: string | null
      /** The act asked about, waiting for the person's own next message; null for none. */
      guardWaiting: Waiting | null
      /** The yeses the person gave in this chat: each act's fingerprint, once, and each server read. */
      guardYes: Yes
      /** The checks and notices already reported in this chat, each once. */
      guardSaid: string[]
    }
  }
}
