import { formatEveryBotMarkdown } from './everybot-markdown';

describe('EveryBot query formatting', () => {
  it('renders query result tables with semantic headers', () => {
    const html = formatEveryBotMarkdown('| moneda | importe |\n| --- | --- |\n| AAA | 10.50 |\n| BBB | 20.00 |');
    expect(html).toContain('<table'); expect(html).toContain('scope="col"');
    expect(html).toContain('AAA'); expect(html).toContain('20.00');
    expect(html).not.toContain('<hr');
  });
  it('keeps SQL multiplication and comments intact inside fenced blocks', () => {
    const sql = 'SELECT cantidad * precio FROM detalle WHERE codigo = :codigo -- lectura';
    const html = formatEveryBotMarkdown('```sql\n' + sql + '\n```');
    expect(html).toContain('<pre'); expect(html).toContain(sql);
    expect(html).not.toContain('<em>'); expect(html).not.toContain('<hr');
  });
  it('escapes stored and provider HTML including inside code and tables', () => {
    for (const input of ['<img src=x onerror=alert(1)>', '```sql\n<script>test</script>\n```', '| x |\n| --- |\n| <script>test</script> |']) {
      const html = formatEveryBotMarkdown(input);
      expect(html).not.toContain('<script>'); expect(html).not.toContain('<img');
      expect(html).toContain('&lt;');
    }
  });
  it('preserves escaped pipes within a result cell', () => {
    const html = formatEveryBotMarkdown('| destino | cantidad |\n| --- | --- |\n| A \\| B | 1 |');
    expect(html).toContain('A | B'); expect((html.match(/<td /g) ?? []).length).toBe(2);
  });
  it('retains bold, inline code and line breaks from existing messages', () => {
    const html = formatEveryBotMarkdown('**Resultado**\n`a * b`');
    expect(html).toContain('<strong>Resultado</strong>');
    expect(html).toContain('<br/>'); expect(html).toContain('a * b');
    expect(html).not.toContain('<em>');
  });
  it('handles empty and incomplete table input as text', () => {
    expect(formatEveryBotMarkdown('')).toBe('');
    expect(formatEveryBotMarkdown('| incompleta |')).not.toContain('<table');
  });
});
