// The Dazzer plugin's contract: what the reminders keep for a session, kept under the plugin's own name.

import type { Control, Roster } from '../hooks/control'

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
      /**
       * Whether Dazzer is on in this chat, which workspace it uses and whether its line is open; null
       * until the person first presses the control. Kept with the conversation, so a reopened chat and
       * a fork have it back.
       */
      control: Control | null
      /** The person's workspaces on each Dazzer connection, as it last listed them; none until one has. */
      rosters: Roster[]
    }
  }
}
