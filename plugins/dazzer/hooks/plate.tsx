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
 * The zero-width characters, the soft hyphen and direction marks `plain` takes out, save a joiner
 * (U+200C, U+200D) the words need: between two letters or marks, as in a Persian half-space or a
 * Devanagari half-form, or inside an emoji sequence, as in a family or a flag. Without it such a word
 * reads as another, and a correction can say the opposite of what the person wrote.
 */
const UNSEEN =
  /(?<=[\p{L}\p{M}])([\u{200c}\u{200d}])(?=[\p{L}\p{M}])|(?<=[\p{Extended_Pictographic}\p{Emoji_Modifier}\u{fe00}-\u{fe0f}])([\u{200c}\u{200d}])(?=\p{Extended_Pictographic})|[\u{200b}-\u{200f}\u{2060}\u{feff}\u{ad}\u{61c}]/gu

/**
 * Someone else's words kept on the line they are put on, their spaces as they are: neutralised, and
 * zero-width characters, the soft hyphen and direction marks taken out too, so nothing unseen rides
 * in words handed over as the person's. The board's own pass stays as it is.
 */
export const plain = (value: string) => neutral(value).replace(UNSEEN, (_, word?: string, emoji?: string) => word ?? emoji ?? '')
