import { useMesh } from '../../context/MeshContext.jsx';

export default function NodeActionStrip() {
  const { spawnSatellite, reElectLeader, purgeChannels, state } = useMesh();

  const count = state.windowCount;

  return (
    <div className="node-action-strip">
      <span className="strip-label">Node Controls</span>
      <div className="strip-buttons">
        <button onClick={spawnSatellite} className="action-btn" title="Open a new synchronized browser window">
          + Spawn Satellite Window
        </button>
        <button onClick={reElectLeader} className="action-btn" title="Trigger manual leader election">
          ↻ Re-Elect Cluster Leader
        </button>
        <button onClick={purgeChannels} className="action-btn" title="Clear and reset the BroadcastChannel">
          ⊘ Purge Message Bus
        </button>
      </div>
      <div className="connectivity-indicator">
        <span className={`indicator-dot ${count > 0 ? 'active' : ''}`} />
        <span className="indicator-text">{count} peer{count !== 1 ? 's' : ''} connected</span>
      </div>
    </div>
  );
}
