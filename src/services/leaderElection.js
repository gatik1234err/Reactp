const HEARTBEAT_INTERVAL = 500;
const LEADER_TIMEOUT = 2000;

class LeaderElectionService {
  constructor(nodeId, broadcast, onLeaderElected) {
    this.nodeId = nodeId;
    this.broadcast = broadcast;
    this.onLeaderElected = onLeaderElected;
    this.isLeader = false;
    this.heartbeatInterval = null;
    this.lastLeaderHeartbeat = 0;
    this.currentLeaderId = null;
    this.knownNodeIds = [];
    this._checkInterval = null;
  }

  start(asLeader) {
    this.isLeader = asLeader;
    if (asLeader) {
      this._startHeartbeat();
    }
    this._startLeaderCheck();
  }

  receiveHeartbeat(data) {
    if (data.isLeader) {
      this.lastLeaderHeartbeat = Date.now();
      this.currentLeaderId = data.id;
    }
    if (data.nodeIds) {
      const existing = new Set(this.knownNodeIds);
      data.nodeIds.forEach((id) => existing.add(id));
      existing.add(this.nodeId);
      this.knownNodeIds = Array.from(existing);
    }
  }

  _startHeartbeat() {
    this._stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      this.broadcast({
        type: 'HEARTBEAT',
        id: this.nodeId,
        timestamp: Date.now(),
        isLeader: true,
        nodeIds: this.knownNodeIds,
      });
    }, HEARTBEAT_INTERVAL);
  }

  _stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  _startLeaderCheck() {
    this._checkInterval = setInterval(() => {
      if (!this.isLeader && this.currentLeaderId) {
        const elapsed = Date.now() - this.lastLeaderHeartbeat;
        if (elapsed > LEADER_TIMEOUT) {
          this._electNewLeader();
        }
      }
    }, 500);
  }

  _electNewLeader() {
    const candidates = [this.nodeId, ...this.knownNodeIds.filter((id) => id !== this.currentLeaderId)];
    candidates.sort();
    const newLeader = candidates[0];
    this.currentLeaderId = newLeader;
    this.isLeader = newLeader === this.nodeId;
    if (this.isLeader) {
      this._startHeartbeat();
    }
    this.onLeaderElected(newLeader);
    this.broadcast({
      type: 'LEADER_ELECT',
      newLeaderId: newLeader,
      previousLeaderId: this.currentLeaderId,
      timestamp: Date.now(),
    });
  }

  announceNodeJoin() {
    this.broadcast({
      type: 'NODE_JOIN',
      id: this.nodeId,
      timestamp: Date.now(),
    });
  }

  announceNodeExit() {
    this.broadcast({
      type: 'NODE_EXIT',
      id: this.nodeId,
      timestamp: Date.now(),
      exitCode: 0,
    });
  }

  addNodeId(id) {
    if (!this.knownNodeIds.includes(id) && id !== this.nodeId) {
      this.knownNodeIds.push(id);
    }
  }

  removeNodeId(id) {
    this.knownNodeIds = this.knownNodeIds.filter((n) => n !== id);
  }

  promoteToLeader() {
    this.isLeader = true;
    this.currentLeaderId = this.nodeId;
    this._startHeartbeat();
    this.broadcast({
      type: 'LEADER_ELECT',
      newLeaderId: this.nodeId,
      previousLeaderId: null,
      timestamp: Date.now(),
    });
  }

  destroy() {
    this._stopHeartbeat();
    if (this._checkInterval) {
      clearInterval(this._checkInterval);
    }
  }
}

export default LeaderElectionService;
