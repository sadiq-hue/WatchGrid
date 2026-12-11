import { Incident } from '@/types/map';

export const INCIDENTS: Incident[] = [
  {
    id: 'INC-001',
    title: 'Unverified Security Report',
    location: 'Nairobi',
    coordinates: [36.8219, -1.2921],
    severity: 'critical',
    status: 'under_verification',
    reportedTime: '2026-10-24T06:14:00+03:00',
    assignedStatus: 'ANALYST-03',
    demo: true
  },
  {
    id: 'INC-002',
    title: 'Suspicious Activity Report',
    location: 'Mombasa',
    coordinates: [39.6682, -4.0435],
    severity: 'high',
    status: 'investigating',
    reportedTime: '2026-10-23T22:41:00+03:00',
    assignedStatus: 'ANALYST-01',
    demo: true
  },
  {
    id: 'INC-003',
    title: 'Infrastructure Disruption',
    location: 'Kampala',
    coordinates: [32.5825, 0.3476],
    severity: 'medium',
    status: 'monitoring',
    reportedTime: '2026-10-22T14:22:00+03:00',
    assignedStatus: 'ANALYST-02',
    demo: true
  },
  {
    id: 'INC-004',
    title: 'Public Safety Report',
    location: 'Dar es Salaam',
    coordinates: [39.2083, -6.7924],
    severity: 'low',
    status: 'pending_review',
    reportedTime: '2026-10-21T18:07:00+03:00',
    assignedStatus: 'ANALYST-04',
    demo: true
  }
];

export const SEVERITY_COLORS: Record<Incident['severity'], string> = {
  critical: '#E05252',
  high: '#F0B44C',
  medium: '#F0B44C',
  low: '#26C6DA'
};

export const SEVERITY_LABELS: Record<Incident['severity'], string> = {
  critical: 'CRITICAL',
  high: 'HIGH',
  medium: 'MEDIUM',
  low: 'LOW'
};

export const STATUS_LABELS: Record<Incident['status'], string> = {
  under_verification: 'UNDER VERIFICATION',
  investigating: 'INVESTIGATING',
  monitoring: 'MONITORING',
  pending_review: 'PENDING REVIEW'
};