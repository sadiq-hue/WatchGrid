import { InfrastructureNode } from '@/types/map';

export const INFRASTRUCTURE_NODES: InfrastructureNode[] = [
  {
    id: 'NODE-NBO',
    name: 'Nairobi Hub',
    location: 'Nairobi, Kenya',
    coordinates: [36.8219, -1.2921],
    connectedFeeds: 12,
    uptime: 99.8,
    latency: 42,
    status: 'operational',
    lastHeartbeat: '2026-10-24T14:32:08+03:00'
  },
  {
    id: 'NODE-MBA',
    name: 'Mombasa Relay',
    location: 'Mombasa, Kenya',
    coordinates: [39.6682, -4.0435],
    connectedFeeds: 8,
    uptime: 98.9,
    latency: 65,
    status: 'operational',
    lastHeartbeat: '2026-10-24T14:31:55+03:00'
  },
  {
    id: 'NODE-KLA',
    name: 'Kampala Node',
    location: 'Kampala, Uganda',
    coordinates: [32.5825, 0.3476],
    connectedFeeds: 6,
    uptime: 94.2,
    latency: 180,
    status: 'degraded',
    lastHeartbeat: '2026-10-24T14:31:12+03:00'
  },
  {
    id: 'NODE-DAR',
    name: 'Dar es Salaam Node',
    location: 'Dar es Salaam, Tanzania',
    coordinates: [39.2083, -6.7924],
    connectedFeeds: 9,
    uptime: 99.4,
    latency: 58,
    status: 'operational',
    lastHeartbeat: '2026-10-24T14:30:47+03:00'
  }
];

export const NODE_STATUS_COLORS: Record<InfrastructureNode['status'], string> = {
  operational: '#42B883',
  degraded: '#F0B44C',
  offline: '#E05252'
};

export const NODE_STATUS_LABELS: Record<InfrastructureNode['status'], string> = {
  operational: 'OPERATIONAL',
  degraded: 'DEGRADED',
  offline: 'OFFLINE'
};