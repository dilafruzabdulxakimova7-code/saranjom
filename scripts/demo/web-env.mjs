// Edits named lines of apps/web/.env.local and nothing else.
const lines = (text) => text.split(/\r?\n/).filter((line, i, all) => line !== '' || i < all.length - 1);
const nameOf = (line) => /^([A-Z0-9_]+)=/.exec(line)?.[1];
const join = (list) => (list.length ? `${list.join('\n')}\n` : '');

export function withSettings(text, values) {
  const left = new Map(Object.entries(values));
  const out = lines(text).map((line) => {
    const name = nameOf(line);
    if (!left.has(name)) return line;
    const value = left.get(name);
    left.delete(name);
    return `${name}=${value}`;
  });
  return join([...out, ...[...left].map(([name, value]) => `${name}=${value}`)]);
}

export function withoutSettings(text, names) {
  return join(lines(text).filter((line) => !names.includes(nameOf(line))));
}
