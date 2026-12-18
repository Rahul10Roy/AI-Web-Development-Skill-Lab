import { ParseSuccess } from './booleanEngine';

export type ValueFormat = '01' | 'FT';

function formatCell(val: boolean, format: ValueFormat): string {
  return format === 'FT' ? (val ? 'T' : 'F') : val ? '1' : '0';
}

function getHeadersAndRows(
  parsed: ParseSuccess,
  showIntermediate: boolean,
  format: ValueFormat
) {
  const headers: string[] = [...parsed.variables];
  if (showIntermediate) {
    headers.push(...parsed.intermediateColumns.map((c) => c.label));
  }
  headers.push(parsed.outputColumn.label);

  const rows: string[][] = parsed.rows.map((row) => {
    const cells: string[] = parsed.variables.map((v) =>
      formatCell(row.inputs[v], format)
    );
    if (showIntermediate) {
      cells.push(...row.intermediates.map((val) => formatCell(val, format)));
    }
    cells.push(formatCell(row.output, format));
    return cells;
  });

  return { headers, rows };
}

export function buildMarkdownTable(
  parsed: ParseSuccess,
  showIntermediate: boolean,
  format: ValueFormat
): string {
  const { headers, rows } = getHeadersAndRows(parsed, showIntermediate, format);
  const colWidths = headers.map((h, idx) =>
    Math.max(h.length, ...rows.map((r) => r[idx].length), 3)
  );

  const pad = (text: string, width: number) =>
    text + ' '.repeat(Math.max(0, width - text.length));

  const headerLine =
    '| ' + headers.map((h, i) => pad(h, colWidths[i])).join(' | ') + ' |';
  const sepLine =
    '| ' +
    colWidths
      .map((w, i) => {
        const isLastInput =
          parsed.variables.length > 0 && i === parsed.variables.length - 1;
        return (isLastInput ? ':' : '') + '-'.repeat(Math.max(3, w - (isLastInput ? 1 : 0)));
      })
      .join(' | ') +
    ' |';

  const bodyLines = rows.map(
    (row) => '| ' + row.map((c, i) => pad(c, colWidths[i])).join(' | ') + ' |'
  );

  return [headerLine, sepLine, ...bodyLines].join('\n');
}

function escapeLatexLabel(label: string): string {
  return label
    .replace(/\bNOT\b/g, '\\neg ')
    .replace(/\bAND\b/g, '\\land ')
    .replace(/\bNAND\b/g, '\\uparrow ')
    .replace(/\bOR\b/g, '\\lor ')
    .replace(/\bNOR\b/g, '\\downarrow ')
    .replace(/\bXOR\b/g, '\\oplus ')
    .replace(/\bXNOR\b/g, '\\odot ')
    .replace(/_/g, '\\_');
}

export function buildLatexTable(
  parsed: ParseSuccess,
  showIntermediate: boolean,
  format: ValueFormat
): string {
  const { headers, rows } = getHeadersAndRows(parsed, showIntermediate, format);
  const inputCount = parsed.variables.length;
  const outputCount = headers.length - inputCount;

  const colSpec =
    inputCount > 0
      ? `${'c'.repeat(inputCount)}|${'c'.repeat(outputCount)}`
      : 'c'.repeat(outputCount);

  const latexHeaders = headers
    .map((h) => `$${escapeLatexLabel(h)}$`)
    .join(' & ');

  const latexRows = rows
    .map((row) =>
      row
        .map((cell) => {
          if (format === 'FT') {
            return cell === 'T' ? '\\top' : '\\bot';
          }
          return cell;
        })
        .join(' & ')
    )
    .join(' \\\\\n  ');

  return [
    `\\begin{array}{${colSpec}}`,
    `  ${latexHeaders} \\\\`,
    `  \\hline`,
    `  ${latexRows}`,
    `\\end{array}`,
  ].join('\n');
}

function escapeCsvField(field: string): string {
  if (/[",\n\r]/.test(field)) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}

export function buildCsvContent(
  parsed: ParseSuccess,
  showIntermediate: boolean,
  format: ValueFormat
): string {
  const { headers, rows } = getHeadersAndRows(parsed, showIntermediate, format);
  const lines = [
    headers.map(escapeCsvField).join(','),
    ...rows.map((r) => r.map(escapeCsvField).join(',')),
  ];
  return lines.join('\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
