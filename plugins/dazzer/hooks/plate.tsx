// Someone else's words made safe to put on one line. The plate pane that gave this file its name was
// cut in 1.2 (docs/decisions/0004-four-things.md); what stays is the one pass hooks/start.tsx puts
// the names and corrections from Dazzer's answer through. Pure: it takes no $ and registers nothing.

/**
 * The board's one neutralising pass on someone else's words (its `neutralizeText`): a broken
 * character half becomes the replacement character, a line break or control character a space, a
 * direction override or hidden tag character goes, and a backtick becomes an apostrophe.
 */
function neutral(value: string): string {
  return value
    .replace(/[\u{d800}-\u{dfff}]/gu, '\u{fffd}')
    .replace(/[\x00-\x1f\x7f-\x9f\u{2028}\u{2029}]/gu, ' ')
    .replace(/[\u{202a}-\u{202e}\u{2066}-\u{2069}]/gu, '')
    .replace(/[\u{e0000}-\u{e007f}\u{e0100}-\u{e01ef}]/gu, '')
    .replace(/`/g, "'")
}

/** Someone else's words on one line: neutralised, every run of spaces one space, trimmed. */
export const oneLine = (value: string) => neutral(value).replace(/\s+/g, ' ').trim()

/**
 * Someone else's words kept on the line they are put on, their spaces as they are: neutralised, and
 * zero-width characters, the soft hyphen and direction marks taken out too, so nothing unseen rides
 * in words handed over as the person's. The board's own pass stays as it is.
 */
export const plain = (value: string) => neutral(value).replace(/[\u{200b}-\u{200f}\u{2060}\u{feff}\u{ad}\u{61c}]/gu, '')
