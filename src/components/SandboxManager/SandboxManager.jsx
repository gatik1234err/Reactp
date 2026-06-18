import NodeActionStrip from './NodeActionStrip.jsx';
import ClusterScoreboard from './ClusterScoreboard.jsx';

export default function SandboxManager() {
  return (
    <div className="sandbox-manager">
      <NodeActionStrip />
      <ClusterScoreboard />
    </div>
  );
}
