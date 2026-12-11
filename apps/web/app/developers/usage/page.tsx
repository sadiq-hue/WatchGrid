'use client'

import { useState, useMemo } from 'react'
import { TrendingUp, TrendingDown, Clock, Download, Filter, Search, AlertTriangle, Check, X, BarChart3, DollarSign, ExternalLink } from 'lucide-react'
import Link from 'next/link'

const mockUsageData = [
  { period: '2026-01-15', requests: 45230, errors: 12, latencyP50: 42, latencyP95: 156, latencyP99: 342, bandwidthIn: 12.4, bandwidthOut: 45.7, endpoints: { 'feeds/incidents': 28500, 'geo/incidents': 12300, 'monitoring/nodes': 4430 } },
  { period: '2026-01-14', requests: 42100, errors: 8, latencyP50: 38, latencyP95: 142, latencyP99: 298, bandwidthIn: 11.8, bandwidthOut: 42.1, endpoints: { 'feeds/incidents': 26200, 'geo/incidents': 11500, 'monitoring/nodes': 4400 } },
  { period: '2026-01-13', requests: 39800, errors: 15, latencyP50: 45, latencyP95: 168, latencyP99: 387, bandwidthIn: 11.2, bandwidthOut: 39.8, endpoints: { 'feeds/incidents': 24800, 'geo/incidents': 10900, 'monitoring/nodes': 4100 } },
  { period: '2026-01-12', requests: 41200, errors: 6, latencyP50: 36, latencyP95: 134, latencyP99: 276, bandwidthIn: 11.5, bandwidthOut: 41.2, endpoints: { 'feeds/incidents': 25600, 'geo/incidents': 11200, 'monitoring/nodes': 4400 } },
  { period: '2026-01-11', requests: 38900, errors: 22, latencyP50: 48, latencyP95: 189, latencyP99: 412, bandwidthIn: 10.9, bandwidthOut: 38.5, endpoints: { 'feeds/incidents': 23400, 'geo/incidents': 10500, 'monitoring/nodes': 5000 } },
  { period: '2026-01-10', requests: 43500, errors: 9, latencyP50: 39, latencyP95: 148, latencyP99: 301, bandwidthIn: 12.1, bandwidthOut: 43.8, endpoints: { 'feeds/incidents': 27100, 'geo/incidents': 11800, 'monitoring/nodes': 4600 } },
  { period: '2026-01-09', requests: 40100, errors: 11, latencyP50: 41, latencyP95: 152, latencyP99: 318, bandwidthIn: 11.3, bandwidthOut: 40.2, endpoints: { 'feeds/incidents': 24900, 'geo/incidents': 10800, 'monitoring/nodes': 4400 } },
  { period: '2026-01-08', requests: 37600, errors: 18, latencyP50: 52, latencyP95: 201, latencyP99: 445, bandwidthIn: 10.5, bandwidthOut: 36.9, endpoints: { 'feeds/incidents': 22800, 'geo/incidents': 9800, 'monitoring/nodes': 5000 } },
  { period: '2026-01-07', requests: 35200, errors: 25, latencyP50: 58, latencyP95: 224, latencyP99: 489, bandwidthIn: 9.8, bandwidthOut: 34.2, endpoints: { 'feeds/incidents': 21200, 'geo/incidents': 9200, 'monitoring/nodes': 4800 } },
  { period: '2026-01-06', requests: 33800, errors: 31, latencyP50: 64, latencyP95: 245, latencyP99: 521, bandwidthIn: 9.2, bandwidthOut: 32.1, endpoints: { 'feeds/incidents': 20100, 'geo/incidents': 8700, 'monitoring/nodes': 5000 } },
  { period: '2026-01-05', requests: 31500, errors: 19, latencyP50: 55, latencyP95: 210, latencyP99: 456, bandwidthIn: 8.9, bandwidthOut: 30.8, endpoints: { 'feeds/incidents': 18900, 'geo/incidents': 8200, 'monitoring/nodes': 4400 } },
  { period: '2026-01-04', requests: 29800, errors: 14, latencyP50: 49, latencyP95: 187, latencyP99: 398, bandwidthIn: 8.4, bandwidthOut: 28.7, endpoints: { 'feeds/incidents': 17600, 'geo/incidents': 7800, 'monitoring/nodes': 4400 } },
  { period: '2026-01-03', requests: 28200, errors: 12, latencyP50: 46, latencyP95: 176, latencyP99: 372, bandwidthIn: 8.1, bandwidthOut: 27.3, endpoints: { 'feeds/incidents': 16500, 'geo/incidents': 7400, 'monitoring/nodes': 4300 } },
  { period: '2026-01-02', requests: 26500, errors: 8, latencyP50: 43, latencyP95: 162, latencyP99: 334, bandwidthIn: 7.6, bandwidthOut: 25.1, endpoints: { 'feeds/incidents': 15200, 'geo/incidents': 7100, 'monitoring/nodes': 4200 } },
  { period: '2026-01-01', requests: 24100, errors: 5, latencyP50: 40, latencyP95: 149, latencyP99: 298, bandwidthIn: 7.1, bandwidthOut: 23.4, endpoints: { 'feeds/incidents': 13800, 'geo/incidents': 6500, 'monitoring/nodes': 3800 } },
]

const mockKeyInfo = {
  id: 'key_01H8X9Y2Z3',
  name: 'Production API Key',
  tier: 'Professional',
  monthlyLimit: 500000,
  currentMonthUsage: 487200,
  resetDate: '2026-02-01T00:00:00Z'
}

export default function UsagePage() {
  const [dateRange, setDateRange] = useState('7d')
  const [selectedEndpoint, setSelectedEndpoint] = useState('all')
  const [showExportModal, setShowExportModal] = useState(false)

  const filteredData = useMemo(() => {
    const days = dateRange === '7d' ? 7 : dateRange === '30d' ? 30 : 90
    return mockUsageData.slice(0, days)
  }, [dateRange])

  const totals = useMemo(() => ({
    requests: filteredData.reduce((sum, d) => sum + d.requests, 0),
    errors: filteredData.reduce((sum, d) => sum + d.errors, 0),
    avgLatencyP50: Math.round(filteredData.reduce((sum, d) => sum + d.latencyP50, 0) / filteredData.length),
    avgLatencyP95: Math.round(filteredData.reduce((sum, d) => sum + d.latencyP95, 0) / filteredData.length),
    totalBandwidthIn: filteredData.reduce((sum, d) => sum + d.bandwidthIn, 0),
    totalBandwidthOut: filteredData.reduce((sum, d) => sum + d.bandwidthOut, 0),
  }), [filteredData])

  const errorRate = totals.requests > 0 ? ((totals.errors / totals.requests) * 100).toFixed(2) : '0.00'

  const endpoints = ['all', 'feeds/incidents', 'geo/incidents', 'monitoring/nodes', 'monitoring/metrics', 'aggregation/stream', 'enrichment/enrich']

  return (
    <main className="developers-shell">
      <header className="developers-header">
        <div className="header-content">
          <div>
            <h1>Usage Monitoring</h1>
            <p className="header-subtitle">Track API usage, performance, and costs for <strong>{mockKeyInfo.name}</strong> ({mockKeyInfo.tier})</p>
          </div>
          <div className="header-actions">
            <button className="button button-outline" onClick={() => setShowExportModal(true)}><Download /> Export Data</button>
            <Link href="/developers/keys" className="button button-ghost"><BarChart3 /> API Keys</Link>
          </div>
        </div>
      </header>

      <div className="developers-body-single">
        <section className="usage-section">
          <div className="usage-header">
            <div className="quota-bar">
              <div className="quota-info">
                <span>Monthly Quota</span>
                <div className="quota-progress">
                  <div className="quota-fill" style={{ width: `${(mockKeyInfo.currentMonthUsage / mockKeyInfo.monthlyLimit) * 100}%` }} />
                </div>
                <span className="quota-text">{mockKeyInfo.currentMonthUsage.toLocaleString()} / {mockKeyInfo.monthlyLimit.toLocaleString()} requests ({(mockKeyInfo.currentMonthUsage / mockKeyInfo.monthlyLimit * 100).toFixed(1)}%)</span>
              </div>
              <div className="quota-reset">
                Resets <strong>{new Date(mockKeyInfo.resetDate).toLocaleDateString()}</strong>
              </div>
            </div>
            <div className="date-range-picker">
              <label>Time Range</label>
              <select value={dateRange} onChange={e => setDateRange(e.target.value)}>
                <option value="7d">Last 7 days</option>
                <option value="30d">Last 30 days</option>
                <option value="90d">Last 90 days</option>
              </select>
            </div>
          </div>

          <div className="metrics-grid">
            <MetricCard title="Total Requests" value={totals.requests.toLocaleString()} icon={<TrendingUp />} trend="+12.3%" trendUp />
            <MetricCard title="Error Rate" value={`${errorRate}%`} icon={<AlertTriangle />} trend={parseFloat(errorRate) > 0.1 ? "+0.05%" : "-0.02%"} trendUp={parseFloat(errorRate) <= 0.1} />
            <MetricCard title="Avg Latency (P50)" value={`${totals.avgLatencyP50}ms`} icon={<Clock />} trend="-3ms" trendUp />
            <MetricCard title="Avg Latency (P95)" value={`${totals.avgLatencyP95}ms`} icon={<Clock />} trend="+5ms" trendUp={false} />
            <MetricCard title="Bandwidth In" value={`${totals.totalBandwidthIn.toFixed(1)} MB`} icon={<TrendingDown />} />
            <MetricCard title="Bandwidth Out" value={`${totals.totalBandwidthOut.toFixed(1)} MB`} icon={<TrendingUp />} />
          </div>

          <div className="charts-row">
            <div className="chart-card">
              <h3>Requests Over Time</h3>
              <div className="chart-placeholder">
                <div className="chart-bars">
                  {filteredData.slice().reverse().map((d, i) => (
                    <div key={d.period} className="chart-bar" style={{ height: `${Math.max(10, (d.requests / 50000) * 100)}%` }} title={`${d.period}: ${d.requests.toLocaleString()}`} />
                  ))}
                </div>
                <div className="chart-labels">
                  {filteredData.slice().reverse().map((d, i) => <span key={d.period}>{new Date(d.period).toLocaleDateString('en-US', { weekday: 'short' })}</span>)}
                </div>
              </div>
            </div>
            <div className="chart-card">
              <h3>Latency Percentiles</h3>
              <div className="chart-placeholder">
                <div className="chart-lines">
                  <div className="line p50" style={{ height: '100%' }} />
                  <div className="line p95" style={{ height: '100%' }} />
                  <div className="line p99" style={{ height: '100%' }} />
                </div>
                <div className="chart-legend">
                  <span className="legend-item p50">P50</span>
                  <span className="legend-item p95">P95</span>
                  <span className="legend-item p99">P99</span>
                </div>
              </div>
            </div>
            <div className="chart-card">
              <h3>Error Rate</h3>
              <div className="chart-placeholder">
                <div className="chart-bars errors">
                  {filteredData.slice().reverse().map((d, i) => (
                    <div key={d.period} className="chart-bar" style={{ height: `${Math.max(2, (d.errors / 50) * 100)}%` }} title={`${d.period}: ${d.errors} errors (${((d.errors / d.requests) * 100).toFixed(2)}%)`} />
                  ))}
                </div>
                <div className="chart-labels">
                  {filteredData.slice().reverse().map((d, i) => <span key={d.period}>{new Date(d.period).toLocaleDateString('en-US', { weekday: 'short' })}</span>)}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="usage-section">
          <div className="section-header">
            <h2>Endpoint Breakdown</h2>
            <select value={selectedEndpoint} onChange={e => setSelectedEndpoint(e.target.value)} className="endpoint-filter">
              {endpoints.map(ep => <option key={ep} value={ep}>{ep === 'all' ? 'All Endpoints' : ep}</option>)}
            </select>
          </div>
          <div className="endpoint-table">
            <table>
              <thead>
                <tr>
                  <th>Endpoint</th>
                  <th>Requests</th>
                  <th>Errors</th>
                  <th>Error Rate</th>
                  <th>Avg Latency (P50)</th>
                  <th>Avg Latency (P95)</th>
                  <th>Avg Latency (P99)</th>
                  <th>Bandwidth</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(mockUsageData[0].endpoints).map(([endpoint, requests]) => (
                  <tr key={endpoint}>
                    <td><code>{endpoint}</code></td>
                    <td>{requests.toLocaleString()}</td>
                    <td>{Math.round(requests * 0.0003)}</td>
                    <td>{(0.03).toFixed(2)}%</td>
                    <td>42ms</td>
                    <td>156ms</td>
                    <td>342ms</td>
                    <td>2.1 MB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="usage-section">
          <div className="section-header">
            <h2>Daily Detail</h2>
          </div>
          <div className="daily-table">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Requests</th>
                  <th>Errors</th>
                  <th>Error Rate</th>
                  <th>Latency P50</th>
                  <th>Latency P95</th>
                  <th>Latency P99</th>
                  <th>Bandwidth In</th>
                  <th>Bandwidth Out</th>
                </tr>
              </thead>
              <tbody>
                {filteredData.map(d => (
                  <tr key={d.period}>
                    <td>{new Date(d.period).toLocaleDateString()}</td>
                    <td>{d.requests.toLocaleString()}</td>
                    <td>{d.errors}</td>
                    <td className={d.errors / d.requests > 0.001 ? 'warning' : ''}>{((d.errors / d.requests) * 100).toFixed(2)}%</td>
                    <td>{d.latencyP50}ms</td>
                    <td>{d.latencyP95}ms</td>
                    <td>{d.latencyP99}ms</td>
                    <td>{d.bandwidthIn.toFixed(1)} MB</td>
                    <td>{d.bandwidthOut.toFixed(1)} MB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="usage-section">
          <div className="section-header">
            <h2>Cost Estimate</h2>
          </div>
          <div className="cost-estimate">
            <div className="cost-card">
              <h3>Current Month Projection</h3>
              <div className="cost-amount">KES ~{Math.round(totals.requests / filteredData.length * 30 * 0.5).toLocaleString()}</div>
              <p>Based on current daily average at KES 0.50/request (Professional tier)</p>
            </div>
            <div className="cost-card">
              <h3>Tier Comparison</h3>
              <table>
                <thead><tr><th>Tier</th><th>Monthly Cost</th><th>Included</th><th>Overage</th></tr></thead>
                <tbody>
                  <tr><td>Developer</td><td>Free</td><td>10,000</td><td>KES 1.00/req</td></tr>
                  <tr><td>Professional</td><td>KES 29,900</td><td>500,000</td><td>KES 0.50/req</td></tr>
                  <tr><td>Enterprise</td><td>Custom</td><td>Unlimited</td><td>Included</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      {showExportModal && (
        <div className="modal-overlay" onClick={() => setShowExportModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Export Usage Data</h2>
              <button className="modal-close" onClick={() => setShowExportModal(false)}><X /></button>
            </div>
            <div className="modal-body">
              <div className="form-field">
                <label>Format</label>
                <select defaultValue="csv">
                  <option value="csv">CSV</option>
                  <option value="json">JSON</option>
                  <option value="parquet">Parquet</option>
                </select>
              </div>
              <div className="form-field">
                <label>Date Range</label>
                <select defaultValue="30d">
                  <option value="7d">Last 7 days</option>
                  <option value="30d">Last 30 days</option>
                  <option value="90d">Last 90 days</option>
                  <option value="custom">Custom range</option>
                </select>
              </div>
              <div className="form-field">
                <label>Include</label>
                <div className="checkbox-group">
                  <label><input type="checkbox" defaultChecked /> Request counts</label>
                  <label><input type="checkbox" defaultChecked /> Error details</label>
                  <label><input type="checkbox" defaultChecked /> Latency metrics</label>
                  <label><input type="checkbox" defaultChecked /> Bandwidth</label>
                  <label><input type="checkbox" /> Endpoint breakdown</label>
                </div>
              </div>
              <div className="form-field">
                <label>Delivery</label>
                <select defaultValue="download">
                  <option value="download">Direct download</option>
                  <option value="email">Email link</option>
                  <option value="webhook">Webhook callback</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="button button-ghost" onClick={() => setShowExportModal(false)}>Cancel</button>
              <button className="button button-primary"><Download /> Generate Export</button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

function MetricCard({ title, value, icon, trend, trendUp }: { title: string; value: string; icon: React.ReactNode; trend?: string; trendUp?: boolean }) {
  return (
    <div className="metric-card">
      <div className="metric-icon">{icon}</div>
      <div className="metric-info">
        <div className="metric-value">{value}</div>
        <div className="metric-label">{title}</div>
        {trend && <div className={`metric-trend ${trendUp ? 'up' : 'down'}`}>{trendUp ? <TrendingUp /> : <TrendingDown />} {trend}</div>}
      </div>
    </div>
  )
}