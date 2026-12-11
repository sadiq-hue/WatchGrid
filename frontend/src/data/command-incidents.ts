export interface Incident {
  id: string
  apiId?: string
  version?: number
  tenantOwned?: boolean
  isSimulated?: boolean
  location: string
  severity: 'CRITICAL' | 'WARNING' | 'ROUTINE'
  note: string
  color: 'critical' | 'warning' | 'routine'
  logged: string
  coordinates: { lat: number; lon: number }
  source: string
  confidence: number
  status: 'PENDING VALIDATION' | 'CONFIRMED' | 'ARCHIVED' | 'ESCALATED'
  tags: string[]
  relatedIds: string[]
  signals: Array<{ id: string; type: string; source: string }>
  timeline: Array<{ time: string; event: string; actor: string }>
}

export const COMMAND_INCIDENTS: Incident[] = [
  {
    id: 'INC-2026-8942',
    location: 'Gilgil / Northern Part of Rift Valley',
    severity: 'CRITICAL',
    note: 'Asset vector warning logged near logistics corridor. Unidentified convoy movement detected along A104 corridor. Multiple source correlation suggests coordinated approach vector.',
    color: 'critical',
    logged: '24 OCT 2026 / 06:14 EAT',
    coordinates: { lat: -0.4983, lon: 36.2894 },
    source: 'OSINT_PIPELINE_ALPHA + ACLED_STREAM',
    confidence: 0.82,
    status: 'PENDING VALIDATION',
    tags: ['CONVOY', 'LOGISTICS', 'CORRIDOR', 'UNIDENTIFIED'],
    relatedIds: ['INC-2026-8918', 'INC-2026-8871'],
    signals: [
      { id: 'ACLED:EA-2026-0442', type: 'ARMED CLASH', source: 'ACLED' },
      { id: 'GDELT:KE-8921', type: 'MOVEMENT', source: 'GDELT' },
      { id: 'CONTRIB:NBO-SEC-07', type: 'VISUAL CONFIRM', source: 'CONTRIBUTOR' },
    ],
    timeline: [
      { time: '06:14', event: 'Initial detection via OSINT pipeline', actor: 'AUTO' },
      { time: '06:28', event: 'Cross-referenced with ACLED stream', actor: 'AUTO' },
      { time: '06:45', event: 'Contributor visual confirmation received', actor: 'NBO-SEC-07' },
      { time: '07:12', event: 'Escalated to review queue', actor: 'ANALYST-03' },
    ],
  },
  {
    id: 'INC-2026-8918',
    location: 'Mombasa / Port Zone',
    severity: 'WARNING',
    note: 'Perimeter event requires review of source confidence. Unauthorized access attempt at Container Terminal 2. Single-source report pending corroboration.',
    color: 'warning',
    logged: '23 OCT 2026 / 22:41 EAT',
    coordinates: { lat: -4.0435, lon: 39.6682 },
    source: 'CONTRIBUTOR_CLEARINGHOUSE',
    confidence: 0.54,
    status: 'CONFIRMED',
    tags: ['PORT', 'PERIMETER', 'ACCESS', 'SINGLE-SOURCE'],
    relatedIds: ['INC-2026-8942'],
    signals: [
      { id: 'CONTRIB:MBA-SEC-12', type: 'PERIMETER BREACH', source: 'CONTRIBUTOR' },
    ],
    timeline: [
      { time: '22:41', event: 'Contributor report submitted', actor: 'MBA-SEC-12' },
      { time: '23:05', event: 'Automated confidence scoring applied', actor: 'AUTO' },
      { time: '23:30', event: 'Flagged for manual review', actor: 'ANALYST-01' },
      { time: '24 OCT 08:15', event: 'Status updated to CONFIRMED', actor: 'ANALYST-01' },
    ],
  },
  {
    id: 'INC-2026-8871',
    location: 'Kampala / Eastern Link',
    severity: 'ROUTINE',
    note: 'Scheduled infrastructure observation remains open. Routine monitoring of Uganda Railway corridor. No anomalies detected in current window.',
    color: 'routine',
    logged: '22 OCT 2026 / 14:22 EAT',
    coordinates: { lat: 0.3476, lon: 32.5825 },
    source: 'TELEMETRY_GRID_UG',
    confidence: 0.92,
    status: 'ARCHIVED',
    tags: ['RAIL', 'INFRASTRUCTURE', 'SCHEDULED', 'NOMINAL'],
    relatedIds: [],
    signals: [
      { id: 'TELEM:UG-RAIL-04', type: 'INFRASTRUCTURE', source: 'TELEMETRY' },
      { id: 'OSINT:UG-2026-1022', type: 'STATUS REPORT', source: 'OSINT' },
    ],
    timeline: [
      { time: '14:22', event: 'Scheduled observation window opened', actor: 'AUTO' },
      { time: '16:00', event: 'Mid-window telemetry check', actor: 'AUTO' },
      { time: '18:30', event: 'Window closed - nominal', actor: 'AUTO' },
      { time: '23 OCT 06:00', event: 'Archived after review period', actor: 'ANALYST-02' },
    ],
  },
  {
    id: 'INC-2026-8855',
    location: 'Nairobi / JKIA Perimeter',
    severity: 'WARNING',
    note: 'Drone sighting reported near approach path. Civilian UAV detected in restricted airspace. KCAA notified.',
    color: 'warning',
    logged: '21 OCT 2026 / 18:07 EAT',
    coordinates: { lat: -1.3192, lon: 36.9270 },
    source: 'RADAR_FEED_KE + CONTRIBUTOR_CLEARINGHOUSE',
    confidence: 0.67,
    status: 'ESCALATED',
    tags: ['AVIATION', 'DRONE', 'AIRSPACE', 'JKIA'],
    relatedIds: [],
    signals: [
      { id: 'RADAR:JKIA-2026-1021-1807', type: 'AIRSPACE INTRUSION', source: 'RADAR' },
      { id: 'CONTRIB:NBO-AVI-03', type: 'VISUAL', source: 'CONTRIBUTOR' },
    ],
    timeline: [
      { time: '18:07', event: 'Radar contact acquired', actor: 'RADAR_FEED_KE' },
      { time: '18:12', event: 'Contributor visual confirmation', actor: 'NBO-AVI-03' },
      { time: '18:25', event: 'KCAA notification dispatched', actor: 'AUTO' },
      { time: '19:00', event: 'Escalated to aviation security desk', actor: 'ANALYST-04' },
    ],
  },
  {
    id: 'INC-2026-8832',
    location: 'Nakuru / Rift Valley Corridor',
    severity: 'ROUTINE',
    note: 'Scheduled market day surveillance. Elevated foot traffic observed. No security incidents reported.',
    color: 'routine',
    logged: '20 OCT 2026 / 09:30 EAT',
    coordinates: { lat: -0.3031, lon: 36.0800 },
    source: 'CONTRIBUTOR_CLEARINGHOUSE',
    confidence: 0.88,
    status: 'ARCHIVED',
    tags: ['MARKET', 'SURVEILLANCE', 'SCHEDULED', 'NOMINAL'],
    relatedIds: [],
    signals: [
      { id: 'CONTRIB:NKU-SEC-09', type: 'OBSERVATION', source: 'CONTRIBUTOR' },
    ],
    timeline: [
      { time: '09:30', event: 'Observation window opened', actor: 'NKU-SEC-09' },
      { time: '12:00', event: 'Peak traffic recorded', actor: 'NKU-SEC-09' },
      { time: '16:00', event: 'Window closed - nominal', actor: 'NKU-SEC-09' },
    ],
  },
  {
    id: 'INC-2026-8810',
    location: 'Eldoret / Western Part of Kenya',
    severity: 'CRITICAL',
    note: 'Weapons cache discovery reported by local enforcement. Joint operation underway. High-confidence multi-source confirmation.',
    color: 'critical',
    logged: '19 OCT 2026 / 11:55 EAT',
    coordinates: { lat: 0.5143, lon: 35.2698 },
    source: 'OSINT_PIPELINE_ALPHA + LAW_ENFORCEMENT_FEED',
    confidence: 0.94,
    status: 'CONFIRMED',
    tags: ['WEAPONS', 'CACHE', 'JOINT-OP', 'LAW-ENFORCEMENT'],
    relatedIds: ['INC-2026-8942'],
    signals: [
      { id: 'ACLED:EA-2026-0418', type: 'ARMS SEIZURE', source: 'ACLED' },
      { id: 'LEF:ELD-2026-1019', type: 'OPERATIONAL REPORT', source: 'LAW ENFORCEMENT' },
      { id: 'CONTRIB:ELD-SEC-01', type: 'ON-SITE', source: 'CONTRIBUTOR' },
    ],
    timeline: [
      { time: '11:55', event: 'Initial report from law enforcement feed', actor: 'LEF:ELD' },
      { time: '12:10', event: 'OSINT correlation confirmed', actor: 'AUTO' },
      { time: '12:30', event: 'Contributor on-site verification', actor: 'ELD-SEC-01' },
      { time: '13:00', event: 'Joint operation authorized', actor: 'COMMAND' },
    ],
  },
];

export const severityOrder: Record<string, number> = { CRITICAL: 3, WARNING: 2, ROUTINE: 1 };
export const statusOrder: Record<string, number> = { 'PENDING VALIDATION': 4, ESCALATED: 3, CONFIRMED: 2, ARCHIVED: 1 };
