export interface City {
  id: string;
  name: string;
  country: string;
  coordinates: [number, number];
  population?: number;
  metadata?: Record<string, string | number | boolean>;
}

export interface Incident {
  id: string;
  title: string;
  location: string;
  coordinates: [number, number];
  severity: 'critical' | 'high' | 'medium' | 'low';
  status: 'under_verification' | 'investigating' | 'monitoring' | 'pending_review';
  reportedTime: string;
  assignedStatus: string;
  demo: boolean;
}

export interface AlertZone {
  id: string;
  name: string;
  status: 'elevated' | 'active_monitoring' | 'degraded_coverage';
  color: string;
  coordinates: [number, number][];
  associatedIncidents: string[];
  coverageInfo: string;
}

export interface InfrastructureNode {
  id: string;
  name: string;
  location: string;
  coordinates: [number, number];
  connectedFeeds: number;
  uptime: number;
  latency: number;
  status: 'operational' | 'degraded' | 'offline';
  lastHeartbeat: string;
}

export interface NetworkRoute {
  from: string;
  to: string;
  connectedFeedCount: number;
  latency: number;
  status: 'healthy' | 'degraded' | 'offline';
}
