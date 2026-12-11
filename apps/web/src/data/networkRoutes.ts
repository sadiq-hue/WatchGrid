import { NetworkRoute } from '@/types/map';

export const NETWORK_ROUTES: NetworkRoute[] = [
  {
    from: 'NODE-NBO',
    to: 'NODE-MBA',
    connectedFeedCount: 5,
    latency: 65,
    status: 'healthy'
  },
  {
    from: 'NODE-NBO',
    to: 'NODE-KLA',
    connectedFeedCount: 3,
    latency: 180,
    status: 'degraded'
  },
  {
    from: 'NODE-NBO',
    to: 'NODE-DAR',
    connectedFeedCount: 4,
    latency: 95,
    status: 'healthy'
  },
  {
    from: 'NODE-KLA',
    to: 'NODE-DAR',
    connectedFeedCount: 2,
    latency: 120,
    status: 'degraded'
  }
];

export const ROUTE_STATUS_COLORS: Record<NetworkRoute['status'], string> = {
  healthy: '#42B883',
  degraded: '#F0B44C',
  offline: '#E05252'
};

export const ROUTE_STATUS_LABELS: Record<NetworkRoute['status'], string> = {
  healthy: 'HEALTHY',
  degraded: 'DEGRADED',
  offline: 'OFFLINE'
};
