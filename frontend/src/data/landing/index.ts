export interface Feed {
  id: string
  name: string
  desc: string
  fields: string
}

export interface ServiceCategory {
  id: string
  name: string
  icon: string
  desc: string
  services: string[]
}

export interface DataProduct {
  name: string
  category: string
  coverage: string
  frequency: string
  access: string
  licensing: string
  reliability: string
  status: string
}

export interface Incident {
  id: string
  location: string
  severity: string
  note: string
  color: string
  source: string
  confidence: number
  status: string
  timestamp: string
}

export interface FooterLink {
  label: string
  href: string
}

export interface FooterLinks {
  [category: string]: FooterLink[]
}

export const feeds = [
  { id: 'risk-feeds', name: 'Hyper-Local Risk Feeds', desc: 'Area-labeled risk categories with observation timestamps', fields: 'Area label / Risk category / Observation time / Source status' },
  { id: 'osint-matrix', name: 'OSINT Synthesis Matrix', desc: 'Source-categorized event summaries with confidence labels', fields: 'Source category / Event summary / Confidence label / Review state' },
  { id: 'contributor-hub', name: 'Contributor Clearinghouse', desc: 'Vetted contributor submissions with review status tracking', fields: 'Contributor type / Submission status / Review state' },
  { id: 'geospatial-intel', name: 'Geospatial Intelligence API', desc: 'Coordinate-accurate incident and infrastructure data', fields: 'Geometry / Properties / Temporal extent / Provenance' },
  { id: 'infrastructure-monitoring', name: 'Infrastructure Monitoring', desc: 'Real-time node health, latency, and throughput metrics', fields: 'Node ID / Feed / Latency / Throughput / Uptime / Status' },
  { id: 'data-enrichment', name: 'Data Enrichment Service', desc: 'Contextual enrichment for third-party security data', fields: 'Input schema / Enrichment rules / Output format / SLA' },
] as const

export const serviceCategories = [
  { id: 'close-protection', name: 'Close Protection', icon: 'UserCheck', desc: 'Executive, personal, VIP, and delegation protection', services: ['Executive protection', 'Personal security', 'VIP protection', 'Corporate delegation protection', 'Protective transport coordination'] },
  { id: 'event-security', name: 'Event Security', icon: 'Users', desc: 'Conferences, concerts, weddings, corporate functions', services: ['Conferences & summits', 'Concerts & festivals', 'Private events & weddings', 'Corporate functions', 'Sporting events', 'Crowd management', 'Event access control', 'Security planning'] },
  { id: 'guarding', name: 'Guarding & Site Security', icon: 'Shield', desc: 'Static, residential, commercial, and industrial security', services: ['Static guarding', 'Residential security', 'Commercial premises', 'Industrial site security', 'Mobile patrols', 'Temporary staffing'] },
  { id: 'consulting', name: 'Security Consulting', icon: 'Briefcase', desc: 'Risk assessments, audits, planning, and policy development', services: ['Security risk assessments', 'Security audits', 'Event security planning', 'Operational consulting', 'Security policy development'] },
  { id: 'technical', name: 'Technical Security', icon: 'Wrench', desc: 'CCTV, access control, alarms, and intrusion detection', services: ['CCTV installation & monitoring', 'Access control systems', 'Alarm & intrusion detection', 'Security technology integration', 'Infrastructure maintenance'] },
  { id: 'specialist', name: 'Specialist Services', icon: 'Zap', desc: 'K9, training, protective driving, and authorised specialties', services: ['K9 services', 'Security training', 'Protective driving', 'Authorised specialist services'] },
] as const

export const dataProducts = [
  { name: 'Security Intelligence Feeds', category: 'Data Infrastructure', coverage: 'East Africa', frequency: 'Real-time / Hourly', access: 'API subscription', licensing: 'Per-seat / Enterprise', reliability: '99.5%+', status: 'Available' },
  { name: 'Geospatial Intelligence API', category: 'Data Infrastructure', coverage: 'Kenya, Uganda, Tanzania, Rwanda', frequency: 'On-demand', access: 'API key', licensing: 'Per-request / Volume', reliability: '99.9%', status: 'Available' },
  { name: 'Incident Data Aggregation', category: 'Data Infrastructure', coverage: 'Multi-source', frequency: 'Continuous', access: 'Webhook / API', licensing: 'Enterprise', reliability: '99.0%+', status: 'Beta' },
  { name: 'Infrastructure Monitoring', category: 'Operations', coverage: 'WatchGrid nodes', frequency: '30-second intervals', access: 'Dashboard / API', licensing: 'Included with API', reliability: '99.8%', status: 'Available' },
  { name: 'Risk Analytics Engine', category: 'Intelligence', coverage: 'Configurable regions', frequency: 'Daily / Weekly', access: 'Platform / Report', licensing: 'Enterprise', reliability: 'N/A', status: 'Development' },
  { name: 'Data Enrichment Pipeline', category: 'Data Infrastructure', coverage: 'Global sources', frequency: 'Batch / Stream', access: 'API', licensing: 'Per-enrichment', reliability: '99.5%+', status: 'Beta' },
] as const

export const incidents = [
  { id: 'INC-2026-8942', location: 'Gilgil / Northern Corridor', severity: 'CRITICAL', note: 'Asset vector warning logged near logistics corridor. Unidentified convoy movement detected.', color: 'critical', source: 'OSINT + Contributor', confidence: 82, status: 'Under Verification', timestamp: '2026-10-24T06:14:00+03:00' },
  { id: 'INC-2026-8918', location: 'Mombasa / Port Zone', severity: 'WARNING', note: 'Perimeter event requires review of source confidence. Unauthorized access attempt at Container Terminal 2.', color: 'warning', source: 'Contributor', confidence: 54, status: 'Investigating', timestamp: '2026-10-23T22:41:00+03:00' },
  { id: 'INC-2026-8871', location: 'Kampala / Eastern Link', severity: 'ROUTINE', note: 'Scheduled infrastructure observation remains open. Routine monitoring of Uganda Railway corridor.', color: 'routine', source: 'Telemetry', confidence: 91, status: 'Monitoring', timestamp: '2026-10-22T14:22:00+03:00' },
] as const

export const footerLinks = {
  'Marketplace': [
    { label: 'Marketplace', href: '/marketplace' },
    { label: 'Close Protection', href: '/marketplace?category=close-protection' },
    { label: 'Event Security', href: '/marketplace?category=event-security' },
    { label: 'Guarding & Site Security', href: '/marketplace?category=guarding' },
  ],
  'Platform': [
    { label: 'Command Room', href: '/command' },
    { label: 'Developer Portal', href: '/developers' },
    { label: 'Documentation', href: '/developers/docs' },
  ],
  'Portals': [
    { label: 'Client Portal', href: '/client-portal' },
    { label: 'Enterprise Portal', href: '/enterprise-portal' },
    { label: 'Provider Portal', href: '/provider-portal' },
  ],
  'Company': [
    { label: 'Create Account', href: '/auth/create' },
    { label: 'Sign In', href: '/auth/login' },
    { label: 'Request Access', href: '#access' },
  ],
} as const
