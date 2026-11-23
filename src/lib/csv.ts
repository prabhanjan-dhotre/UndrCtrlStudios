// AC-05 exports. No PDF/Excel library exists in this app — CSV opens cleanly in Excel and needs
// no new dependency, so that's the export format for every report here.
function escapeCsvCell(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function toCsv(rows: (string | number)[][]): string {
  return rows.map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(",")).join("\r\n");
}

export function csvResponse(filename: string, rows: (string | number)[][]): Response {
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
