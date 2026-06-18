import { useRef, useEffect } from 'react';
import { useMesh } from '../../context/MeshContext.jsx';

export default function ClusterConsole() {
  const { state, exportTopology, clearLog, clearLocalStorage, getViewportOverlap } = useMesh();
  const logEndRef = useRef(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.eventLog]);

  const overlaps = getViewportOverlap();

  return (
    <div className="cluster-console">
      <div className="console-header">
        <span className="strip-label">Cluster Console</span>
        <span className="console-stats">
          Events: {state.eventLog.length} | Msgs: {state.messageCount}
        </span>
      </div>
      <div className="console-log">
        {state.eventLog.length === 0 && (
          <div className="log-entry log-info">[System] Console initialized — waiting for events...</div>
        )}
        {state.eventLog.map((entry) => (
          <div key={entry.id} className={`log-entry log-${entry.type}`}>
            <span className="log-time">{new Date(entry.timestamp).toLocaleTimeString()}</span>
            <span className="log-msg">{entry.message}</span>
          </div>
        ))}
        <div ref={logEndRef} />
      </div>
      <div className="console-actions">
        <button onClick={exportTopology} className="action-btn">Export Network Topology to JSON</button>
        <button onClick={clearLog} className="action-btn">Clear Event Log</button>
        <button onClick={clearLocalStorage} className="action-btn danger">Clear Local Storage Configs</button>
      </div>
      {Object.keys(overlaps).length > 0 && (
        <div className="console-overlaps">
          <span className="strip-label">Viewport Overlaps</span>
          {Object.entries(overlaps).map(([id, pct]) => (
            <div key={id} className="metric-row">
              <span className="metric-label">{id.slice(0, 8)}...</span>
              <span className="metric-value">{pct.toFixed(1)}%</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
