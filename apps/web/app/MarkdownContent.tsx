type ListMarker = { indent: number; ordered: boolean; content: string };
type ListItem = { content: string; nested: React.ReactNode[] };

function listMarker(line: string): ListMarker | null {
  const match = line.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
  if (!match) return null;
  return { indent: match[1].replace(/\t/g, '  ').length, ordered: /^\d/.test(match[2]), content: match[3] };
}

function safeHref(value: string): string | null {
  const href = value.trim();
  if (!/^(https?:\/\/|mailto:|tel:)/i.test(href)) return null;
  try {
    const url = new URL(href);
    return ['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol) ? href : null;
  } catch {
    return null;
  }
}

function inlineContent(value: string, keyPrefix = 'inline', linkify = true): React.ReactNode[] {
  const formatting = /(\*\*[\s\S]+?\*\*|__[^_\n]+__|(?<!\*)\*[^*\n]+\*(?!\*)|(?<!_)_[^_\n]+_(?!_)|`[^`\n]+`)/g;
  const pattern = linkify
    ? /(\*\*[\s\S]+?\*\*|__[^_\n]+__|(?<!\*)\*[^*\n]+\*(?!\*)|(?<!_)_[^_\n]+_(?!_)|`[^`\n]+`|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s<>]+)/g
    : formatting;
  const nodes: React.ReactNode[] = [];
  let offset = 0;
  let index = 0;

  for (const match of value.matchAll(pattern)) {
    const token = match[0];
    const start = match.index ?? 0;
    if (start > offset) nodes.push(value.slice(offset, start));

    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(<strong key={`${keyPrefix}-${index++}`}>{inlineContent(token.slice(2, -2), `${keyPrefix}-bold-${index}`, linkify)}</strong>);
    } else if (token.startsWith('__') && token.endsWith('__')) {
      nodes.push(<strong key={`${keyPrefix}-${index++}`}>{inlineContent(token.slice(2, -2), `${keyPrefix}-bold-${index}`, linkify)}</strong>);
    } else if ((token.startsWith('*') && token.endsWith('*')) || (token.startsWith('_') && token.endsWith('_'))) {
      nodes.push(<em key={`${keyPrefix}-${index++}`}>{inlineContent(token.slice(1, -1), `${keyPrefix}-italic-${index}`, linkify)}</em>);
    } else if (token.startsWith('`')) {
      nodes.push(<code key={`${keyPrefix}-${index++}`}>{token.slice(1, -1)}</code>);
    } else {
      const markdownLink = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      const label = markdownLink?.[1] || token;
      const target = markdownLink ? markdownLink[2].trim().split(/\s+/)[0].replace(/^<|>$/g, '') : token.replace(/[),.;!?]+$/, '');
      const href = safeHref(target);
      if (href) {
        const labelContent = markdownLink ? inlineContent(label, `${keyPrefix}-link-${index}`, false) : label;
        nodes.push(<a key={`${keyPrefix}-${index++}`} href={href} target={href.startsWith('http') ? '_blank' : undefined} rel={href.startsWith('http') ? 'noreferrer noopener' : undefined}>{labelContent}</a>);
        if (!markdownLink && target.length < token.length) nodes.push(token.slice(target.length));
      } else {
        nodes.push(token);
      }
    }

    offset = start + token.length;
  }

  if (offset < value.length) nodes.push(value.slice(offset));
  return nodes;
}

function isBlockStart(line: string): boolean {
  return /^\s{0,3}#{1,6}\s+/.test(line)
    || /^\s*```/.test(line)
    || /^\s*>/.test(line)
    || /^\s*(?:[-*_]\s*){3,}$/.test(line)
    || Boolean(listMarker(line));
}

function renderList(lines: string[], start: number, indent: number): { node: React.ReactNode; next: number } {
  const first = listMarker(lines[start])!;
  const ordered = first.ordered;
  const items: ListItem[] = [];
  let index = start;

  while (index < lines.length) {
    const marker = listMarker(lines[index]);
    if (!marker || marker.indent < indent) break;
    if (marker.indent > indent) {
      const nested = renderList(lines, index, marker.indent);
      if (items.length) items[items.length - 1].nested.push(nested.node);
      index = nested.next;
      continue;
    }
    if (marker.ordered !== ordered) break;
    items.push({ content: marker.content, nested: [] });
    index += 1;
  }

  const Tag = ordered ? 'ol' : 'ul';
  return {
    node: <Tag key={`list-${start}`}>
      {items.map((item, itemIndex) => <li key={itemIndex}>{inlineContent(item.content, `list-${start}-${itemIndex}`)}{item.nested}</li>)}
    </Tag>,
    next: index,
  };
}

export default function MarkdownContent({ content }: { content: string }) {
  const lines = String(content || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index += 1; continue; }

    if (/^\s*```/.test(line)) {
      const code: string[] = [];
      index += 1;
      while (index < lines.length && !/^\s*```/.test(lines[index])) code.push(lines[index++]);
      if (index < lines.length) index += 1;
      blocks.push(<pre key={`code-${index}`}><code>{code.join('\n')}</code></pre>);
      continue;
    }

    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/);
    if (heading) {
      const level = Math.min(heading[1].length, 4);
      const text = heading[2].trim();
      const key = `heading-${index++}`;
      if (level === 1) blocks.push(<h1 key={key}>{inlineContent(text, key)}</h1>);
      else if (level === 2) blocks.push(<h2 key={key}>{inlineContent(text, key)}</h2>);
      else if (level === 3) blocks.push(<h3 key={key}>{inlineContent(text, key)}</h3>);
      else blocks.push(<h4 key={key}>{inlineContent(text, key)}</h4>);
      continue;
    }

    if (/^\s*(?:[-*_]\s*){3,}$/.test(line)) {
      blocks.push(<hr key={`rule-${index++}`}/>);
      continue;
    }

    if (listMarker(line)) {
      const marker = listMarker(line)!;
      const list = renderList(lines, index, marker.indent);
      blocks.push(list.node);
      index = list.next;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote: string[] = [];
      while (index < lines.length && /^\s*>/.test(lines[index])) quote.push(lines[index++].replace(/^\s*>\s?/, ''));
      blocks.push(<blockquote key={`quote-${index}`}>{quote.map((part, partIndex) => <p key={partIndex}>{inlineContent(part, `quote-${index}-${partIndex}`)}</p>)}</blockquote>);
      continue;
    }

    const paragraph = [line.trim()];
    index += 1;
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) paragraph.push(lines[index++].trim());
    blocks.push(<p key={`paragraph-${index}`}>{paragraph.map((part, partIndex) => <span key={partIndex}>{partIndex > 0 && ' '}{inlineContent(part, `paragraph-${index}-${partIndex}`)}</span>)}</p>);
  }

  return <div className="markdown-content">{blocks}</div>;
}
