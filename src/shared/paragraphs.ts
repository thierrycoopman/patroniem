/** Position zero precedes the first blank-line-delimited block. */
export function paragraphs(text: string) {
  return text
    .trim()
    .split(/\r?\n(?:[ \t]*\r?\n)+/)
    .filter(Boolean)
}
