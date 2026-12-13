// Turndown 4.0.2's `escape`, ported so our Markdown output keeps its escaping
// on Turndown 7. Turndown 7 escapes every `_`, `*`, backtick and line-start
// `-`, which shows as stray backslashes in tables, headings and
// collapsible-section titles; this version escapes only text that would
// otherwise parse as Markdown syntax.
// Turndown is MIT licensed, Copyright (c) 2017 Dom Christie.
export function turndown4Escape(text: string): string {
  return text
    .replace(/\\(\S)/g, '\\\\$1')
    .replace(/^(#{1,6} )/gm, '\\$1')
    .replace(/^([-*_] *){3,}$/gm, (match: string, character: string) => match.split(character).join('\\' + character))
    .replace(/^(\W* {0,3})(\d+)\. /gm, '$1$2\\. ')
    .replace(/^([^\\\w]*)[*+-] /gm, (match: string) => match.replace(/([*+-])/g, '\\$1'))
    .replace(/^(\W* {0,3})> /gm, '$1\\> ')
    .replace(/\*+(?![*\s\W]).+?\*+/g, (match: string) => match.replace(/\*/g, '\\*'))
    .replace(/_+(?![_\s\W]).+?_+/g, (match: string) => match.replace(/_/g, '\\_'))
    .replace(/`+(?![`\s\W]).+?`+/g, (match: string) => match.replace(/`/g, '\\`'))
    .replace(/[[\]]/g, '\\$&');
}
