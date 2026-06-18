import { useState, useEffect } from 'react';
import { useMesh } from '../../context/MeshContext.jsx';

export default function ClusterScoreboard() {
  const { state } = useMesh();
  const [uptime, setUptime] = useState('0s');

  useEffect(() => {
    if (!state.meshStartTime) return;
    const id = setInterval(() => {
      setUptime(`${Math.floor((Date.now() - state.meshStartTime) / 1000)}s`);
    }, 1000);
    return () => clearInterval(id);
  }, [state.meshStartTime]);

  const metrics = [
    { label: 'Node Identity', value: `${state.isLeader ? 'Leader' : 'Follower'} (${state.nodeId || '...'})` },
    { label: 'Channel Throughput', value: `${state.channelThroughput} msgs/sec` },
    { label: 'Global Bounds', value: `X:[${state.globalBounds.minX},${state.globalBounds.maxX}] Y:[${state.globalBounds.minY},${state.globalBounds.maxY}]` },
    { label: 'Mesh Uptime', value: uptime },
  ];

  return (
    <div className="cluster-scoreboard">
      <span className="strip-label">Cluster Metrics</span>
      {metrics.map((m, i) => (
        <div key={i} className="metric-row">
          <span className="metric-label">{m.label}</span>
          <span className="metric-value">{m.value}</span>
        </div>
      ))}
    </div>
  );
}
