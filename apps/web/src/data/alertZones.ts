import { AlertZone } from '@/types/map';

export const ALERT_ZONES: AlertZone[] = [
  {
    id: 'ZONE-001',
    name: 'Nairobi Monitoring Zone',
    status: 'elevated',
    color: '#F0B44C',
    coordinates: [
      [36.6, -1.5],
      [37.1, -1.5],
      [37.1, -1.0],
      [36.6, -1.0],
      [36.6, -1.5]
    ],
    associatedIncidents: ['INC-001'],
    coverageInfo: 'Enhanced monitoring over Nairobi metropolitan area and key infrastructure corridors.'
  },
  {
    id: 'ZONE-002',
    name: 'Coastal Monitoring Zone',
    status: 'active_monitoring',
    color: '#26C6DA',
    coordinates: [
      [39.4, -4.5],
      [39.9, -4.5],
      [39.9, -3.8],
      [39.4, -3.8],
      [39.4, -4.5]
    ],
    associatedIncidents: ['INC-002'],
    coverageInfo: 'Active maritime and port surveillance covering Mombasa port approaches and coastal corridors.'
  },
  {
    id: 'ZONE-003',
    name: 'Kampala Monitoring Zone',
    status: 'degraded_coverage',
    color: '#E05252',
    coordinates: [
      [32.3, 0.1],
      [32.8, 0.1],
      [32.8, 0.6],
      [32.3, 0.6],
      [32.3, 0.1]
    ],
    associatedIncidents: ['INC-003'],
    coverageInfo: 'Degraded node coverage affecting telemetry feeds in Central Uganda corridor.'
  }
];

export const ZONE_STATUS_LABELS: Record<AlertZone['status'], string> = {
  elevated: 'ELEVATED',
  active_monitoring: 'ACTIVE MONITORING',
  degraded_coverage: 'DEGRADED NODE COVERAGE'
};