// M6 Contracts (PRD §9, CT-03, CT-06). The merge is deliberately dumb — plain {{field}} token
// substitution, no conditionals or loops — because the result is frozen onto the contract at
// generation time (frozen_body) and never re-rendered; a template author only needs to know the
// token names, not a templating language.
export function renderMergeFields(body: string, data: Record<string, string>): string {
  return body.replace(/\{\{(\w+)\}\}/g, (match, key: string) => (key in data ? data[key] : match));
}
