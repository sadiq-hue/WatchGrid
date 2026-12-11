export interface CaseReport {
  case: {
    id: string; title: string; summary?: string; status: string; severity: string
    slaDueAt?: string | null; slaBreached: boolean; disposition?: string | null
    createdAt: string
  }
  incidents: Array<{ id: string; title: string; severity: string; status: string; occurredAt: string; riskScore: number | null }>
  events: Array<{ id: string; eventType: string; description: string; occurredAt: string }>
  evidence: Array<{ id: string; fileName: string; mediaType: string; byteSize: number; classification: string; scanStatus: string }>
  generatedAt: string
  summary: { totalIncidents: number; totalEvents: number; totalEvidence: number; status: string; severity: string; slaDueAt: string | null; slaBreached: boolean }
}

export function buildReportHtml(report: CaseReport): string {
  const incidentsHtml = report.incidents.length > 0
    ? '<table><tr><th>Title</th><th>Severity</th><th>Status</th><th>Occurred</th><th>Risk Score</th></tr>' + report.incidents.map((inc) => '<tr><td>' + inc.title + '</td><td>' + inc.severity.toUpperCase() + '</td><td>' + inc.status.toUpperCase() + '</td><td>' + new Date(inc.occurredAt).toLocaleString() + '</td><td>' + (inc.riskScore ?? 'N/A') + '</td></tr>').join('') + '</table>'
    : '<p>No linked incidents.</p>'
  const eventsHtml = report.events.length > 0
    ? '<table><tr><th>Time</th><th>Type</th><th>Description</th></tr>' + report.events.map((ev) => '<tr><td>' + new Date(ev.occurredAt).toLocaleString() + '</td><td>' + ev.eventType.toUpperCase().replace(/_/g, ' ') + '</td><td>' + ev.description + '</td></tr>').join('') + '</table>'
    : '<p>No timeline events.</p>'
  const evidenceHtml = report.evidence.length > 0
    ? '<table><tr><th>File Name</th><th>Type</th><th>Size</th><th>Classification</th><th>Scan Status</th></tr>' + report.evidence.map((ev) => '<tr><td>' + ev.fileName + '</td><td>' + ev.mediaType + '</td><td>' + ev.byteSize + ' bytes</td><td>' + ev.classification + '</td><td>' + ev.scanStatus + '</td></tr>').join('') + '</table>'
    : '<p>No evidence files.</p>'
  const generatedAt = new Date(report.generatedAt).toLocaleString()
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Case Report - ' + report.case.title + '</title><style>' +
    '*{margin:0;padding:0;box-sizing:border-box}' +
    'body{font-family:Times New Roman,serif;font-size:11pt;line-height:1.6;color:#1a1a1a;padding:40px 50px;max-width:800px;margin:0 auto;position:relative}' +
    '.watermark{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-40deg);font-size:96pt;font-weight:bold;color:rgba(0,0,0,0.05);letter-spacing:8px;white-space:nowrap;pointer-events:none;z-index:0;user-select:none}' +
    '.content{position:relative;z-index:1}' +
    '.header{text-align:center;border-bottom:2px solid #1a1a1a;padding-bottom:15px;margin-bottom:20px}' +
    '.header h1{font-size:16pt;font-weight:bold;text-transform:uppercase;letter-spacing:1px;margin-bottom:5px}' +
    '.header .subtitle{font-size:10pt;color:#555}' +
    '.header .confidential{font-size:10pt;font-weight:bold;color:#a33434;margin-top:5px}' +
    '.section{margin-bottom:20px}' +
    '.section-title{font-size:12pt;font-weight:bold;text-transform:uppercase;border-bottom:1px solid #999;padding-bottom:4px;margin-bottom:10px;letter-spacing:0.5px}' +
    '.field-row{display:flex;margin-bottom:6px}' +
    '.field-label{font-weight:bold;min-width:140px}' +
    '.field-value{flex:1}' +
    'table{width:100%;border-collapse:collapse;margin:10px 0;font-size:10pt}' +
    'th,td{border:1px solid #999;padding:6px 8px;text-align:left}' +
    'th{background:#f0f0f0;font-weight:bold}' +
    'tr:nth-child(even){background:#fafafa}' +
    '.signature-block{margin-top:40px;page-break-inside:avoid}' +
    '.signature-line{border-bottom:1px solid #1a1a1a;width:280px;margin-top:40px;margin-bottom:4px}' +
    '.signature-label{font-size:9pt;color:#555}' +
    '.authorized-by{margin-top:30px;padding:16px;border:1px solid #999;background:#fafafa;page-break-inside:avoid}' +
    '.authorized-by .title{font-size:11pt;font-weight:bold;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:12px}' +
    '.authorized-by .row{display:flex;gap:24px;margin-bottom:10px}' +
    '.authorized-by .col{flex:1}' +
    '.authorized-by .line{border-bottom:1px solid #1a1a1a;height:28px;margin-bottom:4px}' +
    '.authorized-by .label{font-size:9pt;color:#555}' +
    '.footer{margin-top:30px;border-top:1px solid #999;padding-top:10px;font-size:9pt;color:#777;text-align:center}' +
    '.badge{display:inline-block;padding:2px 8px;border:1px solid #999;font-size:9pt;font-weight:bold;text-transform:uppercase}' +
    '.badge-critical{border-color:#a33434;color:#a33434}' +
    '.badge-high{border-color:#876821;color:#876821}' +
    '.badge-medium{border-color:#005ea2;color:#005ea2}' +
    '.badge-low{border-color:#27694d;color:#27694d}' +
    '@media print{body{padding:20px 30px}.watermark{position:fixed}}' +
    '</style></head><body>' +
    '<div class="watermark">CONFIDENTIAL</div>' +
    '<div class="content">' +
    '<div class="header"><h1>Case Investigation Report</h1><p class="subtitle">WatchGrid Security Operations Platform</p><p class="confidential">CONFIDENTIAL - FOR OFFICIAL USE ONLY</p></div>' +
    '<div class="section"><div class="section-title">Document Control</div>' +
    '<div class="field-row"><span class="field-label">Report ID:</span><span class="field-value">' + report.case.id + '</span></div>' +
    '<div class="field-row"><span class="field-label">Generated:</span><span class="field-value">' + generatedAt + '</span></div>' +
    '<div class="field-row"><span class="field-label">Classification:</span><span class="field-value">CONFIDENTIAL - FOR OFFICIAL USE ONLY</span></div>' +
    '<div class="field-row"><span class="field-label">Prepared By:</span><span class="field-value">WatchGrid Security Operations Platform</span></div>' +
    '</div>' +
    '<div class="section"><div class="section-title">Case Information</div>' +
    '<div class="field-row"><span class="field-label">Case ID:</span><span class="field-value">' + report.case.id + '</span></div>' +
    '<div class="field-row"><span class="field-label">Title:</span><span class="field-value">' + report.case.title + '</span></div>' +
    '<div class="field-row"><span class="field-label">Status:</span><span class="field-value"><span class="badge">' + report.case.status.toUpperCase() + '</span></span></div>' +
    '<div class="field-row"><span class="field-label">Severity:</span><span class="field-value"><span class="badge badge-' + report.case.severity + '">' + report.case.severity.toUpperCase() + '</span></span></div>' +
    '<div class="field-row"><span class="field-label">Created:</span><span class="field-value">' + new Date(report.case.createdAt).toLocaleString() + '</span></div>' +
    '<div class="field-row"><span class="field-label">SLA Due:</span><span class="field-value">' + (report.case.slaDueAt ? new Date(report.case.slaDueAt).toLocaleString() : 'N/A') + '</span></div>' +
    '<div class="field-row"><span class="field-label">SLA Breached:</span><span class="field-value">' + (report.summary.slaBreached ? 'Yes' : 'No') + '</span></div>' +
    (report.case.summary ? '<div class="field-row"><span class="field-label">Summary:</span><span class="field-value">' + report.case.summary + '</span></div>' : '') +
    (report.case.disposition ? '<div class="field-row"><span class="field-label">Disposition:</span><span class="field-value">' + report.case.disposition + '</span></div>' : '') +
    '</div>' +
    '<div class="section"><div class="section-title">Summary</div><table><tr><th>Metric</th><th>Value</th></tr>' +
    '<tr><td>Linked Incidents</td><td>' + report.summary.totalIncidents + '</td></tr>' +
    '<tr><td>Timeline Events</td><td>' + report.summary.totalEvents + '</td></tr>' +
    '<tr><td>Evidence Files</td><td>' + report.summary.totalEvidence + '</td></tr></table></div>' +
    (incidentsHtml ? '<div class="section"><div class="section-title">Linked Incidents</div>' + incidentsHtml + '</div>' : '') +
    (eventsHtml ? '<div class="section"><div class="section-title">Investigation Timeline</div>' + eventsHtml + '</div>' : '') +
    (evidenceHtml ? '<div class="section"><div class="section-title">Evidence Index</div>' + evidenceHtml + '</div>' : '') +
    '<div class="signature-block"><div class="section-title">Authorization &amp; Sign-off</div>' +
    '<p style="font-size:10pt;margin-bottom:20px;">This report has been reviewed and approved for official use. All information contained herein is accurate to the best of the investigator\'s knowledge.</p>' +
    '<div style="display:flex;justify-content:space-between;gap:40px;">' +
    '<div><div class="signature-line"></div><p class="signature-label">Investigating Officer</p><p class="signature-label">Name: ____________________</p><p class="signature-label">Date: ____________________</p></div>' +
    '<div><div class="signature-line"></div><p class="signature-label">Head of Operations</p><p class="signature-label">Name: ____________________</p><p class="signature-label">Date: ____________________</p></div>' +
    '</div>' +
    '<div style="margin-top:30px;"><div class="signature-line"></div><p class="signature-label">Legal / Compliance Review (if applicable)</p><p class="signature-label">Name: ____________________</p><p class="signature-label">Date: ____________________</p></div>' +
    '</div>' +
    '<div class="authorized-by"><div class="title">Authorized By</div>' +
    '<div class="row"><div class="col"><div class="line"></div><p class="label">Signature</p></div><div class="col"><div class="line"></div><p class="label">Printed Name</p></div></div>' +
    '<div class="row"><div class="col"><div class="line"></div><p class="label">Designation / Title</p></div><div class="col"><div class="line"></div><p class="label">Date</p></div></div>' +
    '</div>' +
    '<div class="footer"><p>WatchGrid Security Operations Platform - Confidential Investigation Report</p>' +
    '<p>Report ID: ' + report.case.id + ' - This document is confidential and intended for authorized personnel only. Unauthorized distribution is prohibited.</p></div>' +
    '</div>' +
    '</body></html>'
}
