/**
 * Tiện ích xuất CSV phía trình duyệt.
 * - Có BOM UTF-8 để Excel hiển thị đúng tiếng Việt.
 * - Escape dấu nháy kép, dấu phẩy và xuống dòng.
 * - Chặn "CSV injection": ô bắt đầu bằng = + - @ sẽ được thêm dấu nháy đơn phía trước.
 */
export function toCsvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function buildCsv(header: string[], rows: unknown[][], excelSeparatorHint = true): string {
  const lines = [header, ...rows].map((row) => row.map(toCsvCell).join(','));
  // Dòng "sep=," giúp Excel (kể cả máy đặt dấu phân cách là ";") tách cột đúng theo dấu phẩy.
  return (excelSeparatorHint ? 'sep=,\r\n' : '') + lines.join('\r\n');
}

export function downloadCsv(
  filename: string,
  header: string[],
  rows: unknown[][],
  excelSeparatorHint = true,
): void {
  const blob = new Blob(['\uFEFF' + buildCsv(header, rows, excelSeparatorHint)], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
