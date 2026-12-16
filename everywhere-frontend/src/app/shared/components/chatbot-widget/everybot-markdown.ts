function inline(text: string): string {
  return text.split(/(`[^`]+`)/g).map(part => part.startsWith('`') && part.endsWith('`')
    ? `<code class="bg-indigo-50 text-indigo-700 px-1 rounded font-mono">${part.slice(1, -1)}</code>`
    : part.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>'))
    .join('');
}

/** Render limitado: HTML de origen siempre escapado; no evalua enlaces ni HTML arbitrario. */
export function formatEveryBotMarkdown(text: string): string {
  if (!text) return '';
  const blocks: string[] = [];
  const protect = (html: string): string => `\u0000BOT${blocks.push(html) - 1}\u0000`;
  let source = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  source = source.replace(/```(?:[a-zA-Z0-9_-]+)?\n([\s\S]*?)```/g, (_, code: string) =>
    protect(`<pre class="block w-full min-w-0 max-w-full overflow-x-auto whitespace-pre bg-slate-100 rounded-lg p-2 text-[11px]"><code>${code}</code></pre>`));
  const lines = source.split('\n');
  const result: string[] = [];
  const cells = (line: string): string[] => line.trim().split(/(?<!\\)\|/).slice(1, -1)
    .map(cell => cell.trim().replace(/\\\|/g, '|'));
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].trim().startsWith('|') && /^\s*\|(?:\s*:?-{3,}:?\s*\|)+\s*$/.test(lines[i + 1] ?? '')) {
      const headers = cells(lines[i]);
      const rows: string[][] = [];
      let next = i + 2;
      while (next < lines.length && lines[next].trim().startsWith('|') && lines[next].trim().endsWith('|')) {
        const row = cells(lines[next]);
        if (row.length !== headers.length) break;
        rows.push(row); next++;
      }
      const head = headers.map(cell => `<th scope="col" class="sticky top-0 z-10 bg-slate-100 min-w-[7rem] whitespace-nowrap border-b px-3 py-2 text-left">${inline(cell)}</th>`).join('');
      const body = rows.map(row => `<tr>${row.map(cell => `<td class="min-w-[7rem] max-w-xs whitespace-normal break-words border-b px-3 py-2 align-top">${inline(cell)}</td>`).join('')}</tr>`).join('');
      result.push(protect(`<div role="region" aria-label="Resultados de la consulta" tabindex="0" class="block w-full min-w-0 max-w-full max-h-[min(40dvh,22rem)] overflow-auto overscroll-contain rounded-lg border border-gray-200"><table class="w-max min-w-full text-xs border-collapse"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`));
      i = next - 1;
    } else {
      result.push(lines[i]);
    }
  }
  source = inline(result.join('\n'))
    .replace(/^\s*[─-]{3,}\s*$/gm, '<hr class="my-2 border-gray-200">')
    .replace(/\n/g, '<br/>');
  return source.replace(/\u0000BOT(\d+)\u0000/g, (_, index: string) => blocks[Number(index)] ?? '');
}
