// Dazzer's control in a Claude Code desktop chat: whether Dazzer is on there, and which workspace it
// uses. One button in Claude's own row under the message box, and one line above the box with a
// switch, a workspace menu and a close mark.
// Pure: everything that reads or writes the session, the store or Dazzer is in hooks/recall.tsx, the
// one module, which registers the hooks and hands each drawing what a press does (a plugin lists one
// module, and only it may take $ or on: AGENTS.md rule 7).
//
// WHAT A CHAT KEEPS (Control) lasts with the conversation, and is noted in a small file of the chat's
// own as each press is made; whichever holds the later press stands (`presses`). A reopened chat and a
// fork have it back, and anyone who can edit either can change it, so it is read here and never
// trusted. One that cannot be read, or is not of this shape, is off: a person who turned Dazzer off is
// never asked about.
//
// WHERE A CALL GOES. Dazzer says itself which of its tools takes a workspace, and as what, beside the
// person's list, so nothing here lists a tool. This module's own calls are given the picked workspace
// (ownPlace). The AI's are never rewritten, since Claude Code's review stops a call changed after it
// was reviewed: one that does not name the picked workspace as its tool takes it is refused, with the
// words to send (whyNotHere). A picked workspace the list no longer holds, or that no list has come
// for, makes a call wait: it never goes to the home one instead.
//
// THE LOOK is the approved drawing's, element for element. Every word drawn or said is in
// source/words.json too; scripts/generate.mjs refuses this file when one differs.

import type { Elements, RenderElement } from 'claude-code'

import type { GuardRead } from './guard'
import { oneLine } from './plate'

/** The answer to a Dazzer tool, or a Dazzer skill, opened while Dazzer is off: source/words.json's controlOff. */
export const CONTROL_OFF = 'Dazzer is off in this chat; the person turned it off.'
/** The answer to a Dazzer tool while the picked workspace cannot be reached: source/words.json's controlWaits. */
export const CONTROL_WAITS = 'The workspace picked for this chat cannot be reached here, so this was not done; the person can choose another above the message box.'
/** The answer to a call that does not name the picked workspace as its tool takes it: source/words.json's controlName. */
const CONTROL_NAME = 'This chat uses the Dazzer workspace "${name}" (number ${id}): send this call again with ${field} set to ${id}; only the person chooses another, in the Dazzer line above the message box.'
/** The answer to a tool that takes no workspace, so works only where unnamed calls act: source/words.json's controlElsewhere. */
const CONTROL_ELSEWHERE = 'This Dazzer tool works only in "${acts}", and this chat uses "${name}", so this was not done; only the person chooses another workspace, in the Dazzer line above the message box.'
/** With the first message after Dazzer is turned on again: source/words.json's controlBack. */
export const CONTROL_BACK = '[Dazzer] Dazzer was off for part of this chat and is on again; please leave whatever was said while it was off out of lookups and saves.'
/** What the person is asked before a save, once Dazzer was off in the chat: source/words.json's controlAsk. */
export const CONTROL_ASK = 'Dazzer was off earlier in this chat; allow this save only if it holds what was said since.'
/** Beside a save that went elsewhere than the button says: source/words.json's controlLanded. */
export const CONTROL_LANDED = '[Dazzer] This went to "${landed}", and this chat shows "${name}"; please tell the person where it went.'

// The words drawn: source/words.json's control.
const BUTTON_ON = 'Dazzer on'
const BUTTON_OFF = 'Dazzer off'
const NOT_CONNECTED = 'Dazzer not connected'
const LINE_ON = 'Dazzer is on'
const LINE_OFF = 'Dazzer is off'
const LINE_NOT_CONNECTED = 'Dazzer is not connected'
const HERE = ' in this chat'
const TURN_ON = 'Turn Dazzer on in this chat'
const TURN_OFF = 'Turn Dazzer off in this chat'
const SWITCH_ON = 'On'
const SWITCH_OFF = 'Off'
const WORKSPACE = 'Workspace'
const CHOOSE = 'Choose a workspace'
const CLOSE = 'Close'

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
  /** How many times Dazzer was turned off or on, or its workspace changed: the save reminder starts again at each. */
  changes: number
  /** How many times any of this changed, so the later of two copies is known. */
  presses: number
}

/** A chat nobody touched: on, in the person's own default workspace. */
export const UNTOUCHED: Control = { isOn: true, pick: null, isOpen: null, wasOff: false, isTold: true, changes: 0, presses: 0 }
/** A chat whose control cannot be read. */
export const UNREADABLE: Control = { ...UNTOUCHED, isOn: false }

const isWorkspaceId = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value > 0

/** The control a chat kept: untouched when it kept none, off when what it kept is not one. */
export function controlOf(kept: unknown): Control {
  if (kept === null || kept === undefined) return UNTOUCHED
  const { isOn, pick, isOpen, wasOff, isTold, changes, presses } = kept as Record<string, unknown>
  const whole =
    typeof isOn === 'boolean' &&
    (pick === null || isWorkspaceId(pick)) &&
    (isOpen === null || typeof isOpen === 'boolean') &&
    typeof wasOff === 'boolean' &&
    typeof isTold === 'boolean' &&
    Number.isSafeInteger(changes) &&
    Number.isSafeInteger(presses)
  return whole ? { isOn, pick, isOpen, wasOff, isTold, changes: changes as number, presses: presses as number } : UNREADABLE
}

/** The chat's own file: a first line for the save reminder (capture-sweep.sh), on or off and the count of changes, and the control whole. */
export const noteOf = (control: Control): string => `${control.isOn ? 'on' : 'off'} ${control.changes}\n${JSON.stringify(control)}\n`

/** The control a chat's own file holds; off when it holds none whole. */
export function notedIn(text: string): Control {
  try {
    const kept = JSON.parse(text.slice(text.indexOf('\n') + 1))
    return kept === null ? UNREADABLE : controlOf(kept)
  } catch {
    return UNREADABLE
  }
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

const names = (value: unknown): string[] => (Array.isArray(value) ? value.filter((one): one is string => typeof one === 'string') : [])

/** The first of an answer's blocks that reads as JSON and holds `key`, as an object. */
function docWith(blocks: readonly string[], key: string): Record<string, unknown> | undefined {
  for (const block of blocks) {
    try {
      const doc = JSON.parse(block)
      if (doc !== null && typeof doc === 'object' && doc[key] !== undefined) return doc
    } catch {
      // The next block, then.
    }
  }
  return undefined
}

/** The workspaces an answer of Dazzer's lists, a refusal's included; undefined when it lists none, as an older Dazzer's. */
export function rosterOf(blocks: readonly string[], server: string, acts: number | null = null): Roster | undefined {
  const said = docWith(blocks, 'workspaces')?.workspaces as { home?: unknown; list?: unknown; named_by?: Record<string, unknown> } | null | undefined
  if (!Array.isArray(said?.list)) return undefined
  const list = said.list.flatMap((one: { workspace_id?: unknown; name?: unknown } | null) =>
    isWorkspaceId(one?.workspace_id) && typeof one.name === 'string' ? [{ workspace_id: one.workspace_id, name: one.name }] : [],
  )
  if (list.length === 0) return undefined
  // Dazzer gives the home as it is stored, so one the person lost is still named: that is no home.
  const only = isWorkspaceId(said.home) || list.length > 1 ? null : list[0]!.workspace_id
  const home = list.find(one => one.workspace_id === said.home)?.workspace_id ?? only
  return { server, home, acts: acts ?? home, list, named_by: { workspace: names(said.named_by?.workspace), workspace_id: names(said.named_by?.workspace_id) } }
}

/** Where an answer of Dazzer's says it acted: its own part, or a plain or hook reply's last line; undefined when it says none, or every one. */
export function landedOf(blocks: readonly string[]): { workspace_id: number; name: string } | undefined {
  const part = docWith(blocks, 'landed_in')?.landed_in as { workspace_id?: unknown; name?: unknown } | null | undefined
  if (isWorkspaceId(part?.workspace_id)) return { workspace_id: part.workspace_id, name: String(part.name ?? part.workspace_id) }
  // Only the very last line: what is above it holds people's own words.
  const line = /^Read from: (.*) \(workspace (\d+), [^()]*\)\.$/.exec((blocks.at(-1) ?? '').trimEnd().split('\n').at(-1) ?? '')
  return line === null ? undefined : { workspace_id: Number(line[2]), name: line[1]! }
}

/** Whether a refusal of Dazzer's says the workspace named is not one the person can reach. */
export const isOutOfReach = (blocks: readonly string[]): boolean => docWith(blocks, 'reason_code')?.reason_code === 'no_member'

/** Whether a list holds a workspace. */
export const holds = (roster: Roster | undefined, id: number): boolean => roster !== undefined && roster.list.some(one => one.workspace_id === id)

/** The workspace this chat uses: the one it holds to, else where unnamed calls act, when every connection acts in one; null when that is not known. */
export function usedBy(control: Control, rosters: readonly Roster[]): number | null {
  if (control.pick !== null) return control.pick
  const acts = new Set(rosters.flatMap(one => (one.acts === null ? [] : [one.acts])))
  return acts.size === 1 ? [...acts][0]! : null
}

/** The field one tool takes a workspace as; undefined for one that takes none, or that Dazzer does not name. */
function fieldOf(roster: Roster, tool: string): 'workspace' | 'workspace_id' | undefined {
  return roster.named_by.workspace_id.includes(tool) ? 'workspace_id' : roster.named_by.workspace.includes(tool) ? 'workspace' : undefined
}

/** What this module's own call is given: nothing with no workspace held to, else that one; undefined, and it is not made, where the call would go to another. */
export function ownPlace(control: Control, roster: Roster | undefined, tool: string): Record<string, number> | undefined {
  if (control.pick === null) return {}
  const field = roster === undefined || !holds(roster, control.pick) ? undefined : fieldOf(roster, tool)
  return field === undefined ? undefined : { [field]: control.pick }
}

/** Why an AI's call to Dazzer does not run while the chat holds to a workspace; undefined when it names exactly that one, as its tool takes it. */
export function whyNotHere(pick: number, roster: Roster | undefined, tool: string, input: Record<string, unknown>): string | undefined {
  if (roster === undefined || !holds(roster, pick)) return CONTROL_WAITS
  const field = fieldOf(roster, tool)
  if (field === undefined) {
    return pick === roster.acts ? undefined : filled(CONTROL_ELSEWHERE, { acts: roster.acts !== null && holds(roster, roster.acts) ? nameOf(roster, roster.acts) : 'their home workspace', name: nameOf(roster, pick) })
  }
  const other = field === 'workspace' ? input.workspace_id : input.workspace
  const says = (value: unknown) => value === pick || value === String(pick)
  if (says(input[field]) && (other === undefined || says(other))) return undefined
  return filled(CONTROL_NAME, { name: nameOf(roster, pick), id: String(pick), field })
}

/** The line for a save that landed elsewhere than the chat shows; undefined when it did not, or either is not known. */
export function whereItWent(control: Control, rosters: readonly Roster[], server: string, blocks: readonly string[]): string | undefined {
  const landed = landedOf(blocks)
  const used = usedBy(control, rosters)
  const roster = rosters.find(one => one.server === server)
  if (landed === undefined || used === null || roster === undefined || landed.workspace_id === used || !holds(rosters[0], used)) return undefined
  return filled(CONTROL_LANDED, { landed: holds(roster, landed.workspace_id) ? nameOf(roster, landed.workspace_id) : oneLine(landed.name), name: nameOf(rosters[0]!, used) })
}

/** A sentence with its places filled: each value goes in as it is, never read for a place of its own. */
const filled = (sentence: string, values: Record<string, string>): string => sentence.replace(/\$\{(\w+)\}/g, (_, key: string) => values[key] ?? '')

/** The home workspace's rules and the picked one's, both holding: a yes reaches as far as both let it. */
export function joinedRules(home: GuardRead | null, picked: GuardRead): GuardRead {
  if (home === null) return picked
  if (picked.on !== 'on') return home
  if (home.on !== 'on') return picked
  const scope = home.programYesScope === picked.programYesScope ? home.programYesScope : undefined
  return { on: 'on', rules: [...home.rules, ...picked.rules], ...(scope === undefined ? {} : { programYesScope: scope }) }
}

// ---------------------------------------------------------------------------------------------
// What is drawn.

/** What the button and the line say at one moment. */
export type View = {
  isConnected: boolean
  isOn: boolean
  isOpen: boolean
  /** The workspace the chat uses, when it is known and can be reached. */
  name?: string
  /** The workspaces to pick from; none while the list has not come, or when there is nothing to pick. */
  menu?: { value: string; options: { value: string; label: string }[] }
}

/** The menu's first entry while no workspace is chosen: no workspace's number, so picking it does nothing. */
const NONE_CHOSEN = 'none'

/** A workspace's name on one line, with its number after it where another has the same name. */
function nameOf(roster: Roster, id: number): string {
  const said = (one: { name: string }) => oneLine(one.name)
  const name = said(roster.list.find(one => one.workspace_id === id)!)
  return name === '' || roster.list.filter(one => said(one) === name).length > 1 ? `${name} (${id})`.trim() : name
}

/** What to draw, from what the chat keeps, whether Dazzer is connected and what each connection lists, the first one's to pick from. */
export function viewOf(control: Control, isConnected: boolean, rosters: readonly Roster[]): View {
  const view: View = { isConnected, isOn: control.isOn, isOpen: control.isOpen ?? isConnected }
  const roster = rosters[0]
  if (roster === undefined) return view
  const used = usedBy(control, rosters)
  const at = used !== null && holds(roster, used) ? used : undefined
  if (at !== undefined) view.name = nameOf(roster, at)
  // Nothing to pick: one workspace, and that one in use, or no tool that takes one.
  if ((at !== undefined && roster.list.length === 1) || roster.named_by.workspace.length + roster.named_by.workspace_id.length === 0) return view
  const options = roster.list.map(one => ({ value: String(one.workspace_id), label: nameOf(roster, one.workspace_id) }))
  view.menu = at === undefined ? { value: NONE_CHOSEN, options: [{ value: NONE_CHOSEN, label: CHOOSE }, ...options] } : { value: String(at), options }
  return view
}

/** Under this many columns the sentence gives way to its short form. */
const NARROW = 72

/** Claude's own switch: its size, its blue, its grey when off; follows light and dark by itself. */
const toggle = (isOn: boolean) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="16" viewBox="0 0 28 16"><style>.t{fill:${isOn ? '#257de0' : '#00000033'}}@media (prefers-color-scheme:dark){.t{fill:${isOn ? '#257de0' : '#ffffff33'}}}</style><rect class="t" width="28" height="16" rx="8"/><circle cx="${isOn ? 20 : 8}" cy="8" r="6" fill="#fff"/></svg>`

/** Claude's own accent colour for words, by its theme name, so it follows dark and light by itself. */
const ACCENT = 'permission'

type Desktop = Elements['desktop']

/** The button in Claude's row under the message box, beside what is there already. */
export function drawButton({ Box, Button, Text }: Desktop, beneath: RenderElement, view: View, onPress: () => void): RenderElement {
  const isOn = view.isConnected && view.isOn
  // A workspace named "Dazzer ..." does not say it twice.
  const where = isOn && view.name !== undefined ? ` · ${view.name.replace(/^Dazzer\s+(?=\S)/, '')}` : ''
  const words = `${view.isConnected ? (view.isOn ? BUTTON_ON : BUTTON_OFF) : NOT_CONNECTED}${where}`
  return (
    <Box>
      {beneath}
      <Button key="dazzer" label={words} onPress={onPress}>
        {isOn ? <Text color={ACCENT}>{words}</Text> : words}
      </Button>
    </Box>
  )
}

/** The line above the message box: the switch, the workspace and the close mark. */
export function drawLine(
  { Box, Button, Select, Text, Svg }: Desktop,
  view: View,
  columns: number,
  does: { close: () => void; turn: () => void; pick: (value: string) => void },
): RenderElement {
  const here = columns < NARROW ? '' : HERE
  const close = <Button key="close" role="dismiss" label={CLOSE} onPress={does.close} />
  // Nothing to switch and nothing to pick until it is connected: say so, and offer neither.
  if (!view.isConnected) {
    return (
      <Box flexDirection="row">
        <Box marginLeft={0.48}>
          <Text>{`${LINE_NOT_CONNECTED}${here}`}</Text>
        </Box>
        {close}
      </Box>
    )
  }
  return (
    <Box flexDirection="row">
      <Box flexDirection="row" alignItems="center" gap={1.4} marginLeft={-0.48} marginY={-0.4}>
        <Button key="power" plain label={view.isOn ? TURN_OFF : TURN_ON} onPress={does.turn}>
          <Box flexDirection="row" alignItems="center" height={1.4} paddingX={0.95} gap={1}>
            <Svg source={toggle(view.isOn)} alt={view.isOn ? SWITCH_ON : SWITCH_OFF} width={28} height={16} />
            <Text>{`${view.isOn ? LINE_ON : LINE_OFF}${here}`}</Text>
          </Box>
        </Button>
        {view.menu !== undefined ? (
          <Select key="workspace" label={WORKSPACE} value={view.menu.value} options={view.menu.options} onSelect={does.pick} />
        ) : view.name !== undefined ? (
          <Text>{view.name}</Text>
        ) : null}
      </Box>
      {close}
    </Box>
  )
}
