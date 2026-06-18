/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useReducer, useRef, useEffect, useCallback } from 'react';
import BroadcastChannelService from '../services/broadcastChannel.js';
import CoordinateTracker from '../services/coordinateTracker.js';
import LeaderElectionService from '../services/leaderElection.js';
import { generateNodeId } from '../utils/id.js';

const MeshContext = createContext(null);

const initialState = {
  nodeId: null,
  isLeader: false,
  leaderId: null,
  nodes: {},
  windowState: { screenX: 0, screenY: 0, outerWidth: 0, outerHeight: 0 },
  cursorGlobal: { x: 0, y: 0 },
  trackedObjects: [],
  eventLog: [],
  messageCount: 0,
  meshStartTime: 0,
  windowCount: 1,
  channelThroughput: 0,
  globalBounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 },
};

function reducer(state, action) {
  switch (action.type) {
    case 'SET_NODE_ID':
      return { ...state, nodeId: action.payload, meshStartTime: Date.now() };

    case 'SET_LEADER':
      return { ...state, isLeader: action.payload.isLeader, leaderId: action.payload.leaderId };

    case 'UPDATE_WINDOW_STATE':
      return { ...state, windowState: action.payload };

    case 'UPDATE_NODE':
      return {
        ...state,
        nodes: { ...state.nodes, [action.payload.id]: { ...state.nodes[action.payload.id], ...action.payload.data, lastSeen: Date.now() } },
        windowCount: Object.keys(state.nodes).length + 1,
      };

    case 'REMOVE_NODE': {
      const rest = {};
      Object.keys(state.nodes).forEach((key) => {
        if (key !== action.payload) rest[key] = state.nodes[key];
      });
      return { ...state, nodes: rest, windowCount: Object.keys(rest).length + 1 };
    }

    case 'SET_CURSOR_GLOBAL':
      return { ...state, cursorGlobal: action.payload };

    case 'ADD_OBJECT':
      return { ...state, trackedObjects: [...state.trackedObjects, action.payload] };

    case 'MOVE_OBJECT':
      return {
        ...state,
        trackedObjects: state.trackedObjects.map((obj) =>
          obj.id === action.payload.id ? { ...obj, ...action.payload } : obj
        ),
      };

    case 'REMOVE_OBJECT':
      return {
        ...state,
        trackedObjects: state.trackedObjects.filter((o) => o.id !== action.payload),
      };

    case 'ADD_EVENT':
      return {
        ...state,
        eventLog: [...state.eventLog.slice(-199), action.payload],
      };

    case 'INCREMENT_MESSAGE_COUNT':
      return { ...state, messageCount: state.messageCount + 1 };

    case 'SET_THROUGHPUT':
      return { ...state, channelThroughput: action.payload };

    case 'UPDATE_GLOBAL_BOUNDS':
      return { ...state, globalBounds: action.payload };

    case 'UPDATE_NODES_FROM_HEARTBEAT':
      return {
        ...state,
        nodes: { ...state.nodes, ...action.payload },
        windowCount: Object.keys(action.payload).length + 1,
      };

    case 'CLEAR_EVENTS':
      return { ...state, eventLog: [] };

    case 'CLEAR_LOCAL_STORAGE':
      localStorage.clear();
      return state;

    default:
      return state;
  }
}

export function MeshProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const broadcastRef = useRef(null);
  const trackerRef = useRef(null);
  const leaderElectionRef = useRef(null);
  const throughputIntervalRef = useRef(null);
  const throughputCounterRef = useRef(0);

  const addEvent = useCallback((message, type = 'info') => {
    dispatch({
      type: 'ADD_EVENT',
      payload: { id: generateNodeId(), timestamp: Date.now(), message, type },
    });
  }, []);

  const log = useCallback((msg, type) => {
    addEvent(msg, type);
  }, [addEvent]);

  useEffect(() => {
    const nodeId = generateNodeId();
    dispatch({ type: 'SET_NODE_ID', payload: nodeId });

    const isLeader = !window.location.search.includes('satellite');
    dispatch({ type: 'SET_LEADER', payload: { isLeader, leaderId: isLeader ? nodeId : null } });

    const channel = new BroadcastChannelService();
    broadcastRef.current = channel;

    const tracker = new CoordinateTracker((winState) => {
      dispatch({ type: 'UPDATE_WINDOW_STATE', payload: winState });
      channel.postMessage({
        type: 'WINDOW_STATE',
        id: nodeId,
        ...winState,
      });
    });
    trackerRef.current = tracker;
    tracker.start();

    const election = new LeaderElectionService(nodeId, (data) => channel.postMessage(data), (newLeaderId) => {
      dispatch({ type: 'SET_LEADER', payload: { isLeader: newLeaderId === nodeId, leaderId: newLeaderId } });
      log(`Leader elected: ${newLeaderId}`, 'election');
    });
    leaderElectionRef.current = election;
    election.start(isLeader);

    dispatch({ type: 'UPDATE_NODE', payload: { id: nodeId, data: { isLeader, isSelf: true, screenX: window.screenX, screenY: window.screenY, outerWidth: window.outerWidth, outerHeight: window.outerHeight } } });

    const unsubscribe = channel.subscribe((data) => {
      dispatch({ type: 'INCREMENT_MESSAGE_COUNT' });
      throughputCounterRef.current += 1;

      switch (data.type) {
        case 'HEARTBEAT':
          election.receiveHeartbeat(data);
          if (data.nodeIds) {
            const nodesUpdate = {};
            data.nodeIds.forEach((id) => {
              if (id !== nodeId) {
                nodesUpdate[id] = { id, lastSeen: Date.now() };
              }
            });
            dispatch({ type: 'UPDATE_NODES_FROM_HEARTBEAT', payload: nodesUpdate });
          }
          break;

        case 'WINDOW_STATE':
          dispatch({
            type: 'UPDATE_NODE',
            payload: { id: data.id, data: { screenX: data.screenX, screenY: data.screenY, outerWidth: data.outerWidth, outerHeight: data.outerHeight } },
          });
          break;

        case 'MOVE':
          dispatch({ type: 'SET_CURSOR_GLOBAL', payload: { x: data.coords.x, y: data.coords.y } });
          dispatch({
            type: 'MOVE_OBJECT',
            payload: { id: data.objectId, x: data.coords.x, y: data.coords.y, sourceWindow: data.id },
          });
          break;

        case 'LEADER_ELECT':
          dispatch({
            type: 'SET_LEADER',
            payload: { isLeader: data.newLeaderId === nodeId, leaderId: data.newLeaderId },
          });
          if (data.newLeaderId === nodeId) {
            election.promoteToLeader();
          }
          log(`Leadership change: ${data.previousLeaderId} → ${data.newLeaderId}`, 'election');
          break;

        case 'NODE_JOIN':
          election.addNodeId(data.id);
          dispatch({ type: 'UPDATE_NODE', payload: { id: data.id, data: { id: data.id, lastSeen: Date.now() } } });
          log(`Node joined: ${data.id}`, 'join');
          break;

        case 'NODE_EXIT':
          election.removeNodeId(data.id);
          dispatch({ type: 'REMOVE_NODE', payload: data.id });
          log(`Node exited: ${data.id} (code: ${data.exitCode})`, 'exit');
          break;

        case 'CANVAS_SYNC':
          dispatch({ type: 'MOVE_OBJECT', payload: { id: data.objectId, ...data } });
          break;

        default:
          break;
      }
    });

    election.announceNodeJoin();

    throughputIntervalRef.current = setInterval(() => {
      dispatch({ type: 'SET_THROUGHPUT', payload: throughputCounterRef.current });
      throughputCounterRef.current = 0;
    }, 1000);

    return () => {
      election.announceNodeExit();
      tracker.stop();
      election.destroy();
      channel.destroy();
      if (throughputIntervalRef.current) clearInterval(throughputIntervalRef.current);
      unsubscribe();
    };
  }, [log]);

  useEffect(() => {
    if (!state.nodeId) return;
    const allNodes = { ...state.nodes, [state.nodeId]: { ...state.windowState, isSelf: true, id: state.nodeId } };
    const entries = Object.values(allNodes);
    if (entries.length === 0) return;
    const bounds = {
      minX: Math.min(...entries.map((n) => n.screenX ?? 0)),
      minY: Math.min(...entries.map((n) => n.screenY ?? 0)),
      maxX: Math.max(...entries.map((n) => (n.screenX ?? 0) + (n.outerWidth ?? 1024))),
      maxY: Math.max(...entries.map((n) => (n.screenY ?? 0) + (n.outerHeight ?? 768))),
    };
    dispatch({ type: 'UPDATE_GLOBAL_BOUNDS', payload: bounds });
  }, [state.nodes, state.windowState, state.nodeId]);

  const spawnSatellite = useCallback(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('satellite', Date.now().toString());
    const w = window.open(url.toString(), '_blank', 'width=800,height=600,left=200,top=200');
    if (w) {
      log(`Satellite window spawned`, 'join');
    } else {
      log('Popup blocked - please allow popups for this site', 'error');
    }
  }, [log]);

  const reElectLeader = useCallback(() => {
    if (leaderElectionRef.current) {
      leaderElectionRef.current.promoteToLeader();
      log('Manual re-election triggered', 'election');
    }
  }, [log]);

  const purgeChannels = useCallback(() => {
    if (broadcastRef.current) {
      localStorage.clear();
      log('Message bus channels purged', 'info');
    }
  }, [log]);

  const clearLog = useCallback(() => {
    dispatch({ type: 'CLEAR_EVENTS' });
  }, []);

  const clearLocalStorage = useCallback(() => {
    dispatch({ type: 'CLEAR_LOCAL_STORAGE' });
    log('Local storage cleared', 'info');
  }, [log]);

  const addTrackedObject = useCallback((obj) => {
    dispatch({ type: 'ADD_OBJECT', payload: obj });
  }, []);

  const moveObject = useCallback((id, x, y) => {
    dispatch({ type: 'MOVE_OBJECT', payload: { id, x, y } });
    if (broadcastRef.current) {
      broadcastRef.current.postMessage({
        type: 'MOVE',
        id: state.nodeId,
        objectId: id,
        coords: { x, y },
      });
    }
  }, [state.nodeId]);

  const getGlobalCoords = useCallback((viewportX, viewportY) => {
    return {
      x: state.windowState.screenX + viewportX,
      y: state.windowState.screenY + viewportY,
    };
  }, [state.windowState]);

  const getLocalCoords = useCallback((globalX, globalY, targetNode) => {
    const node = state.nodes[targetNode] || state.nodes[state.leaderId];
    if (!node) return null;
    return {
      x: globalX - (node.screenX || 0),
      y: globalY - (node.screenY || 0),
    };
  }, [state.nodes, state.leaderId]);

  const exportTopology = useCallback(() => {
    const topology = {
      exportedAt: new Date().toISOString(),
      nodeId: state.nodeId,
      isLeader: state.isLeader,
      leaderId: state.leaderId,
      windowCount: state.windowCount,
      globalBounds: state.globalBounds,
      nodes: state.nodes,
      localWindow: state.windowState,
    };
    const blob = new Blob([JSON.stringify(topology, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mesh-topology-${state.nodeId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    log('Network topology exported to JSON', 'info');
  }, [state, log]);

  const getViewportOverlap = useCallback(() => {
    const a = state.windowState;
    const overlaps = {};
    Object.entries(state.nodes).forEach(([id, b]) => {
      if (!b.screenX && b.screenX !== 0) return;
      const ax1 = a.screenX, ay1 = a.screenY;
      const ax2 = a.screenX + a.outerWidth, ay2 = a.screenY + a.outerHeight;
      const bx1 = b.screenX, by1 = b.screenY;
      const bx2 = b.screenX + b.outerWidth, by2 = b.screenY + b.outerHeight;
      const ox1 = Math.max(ax1, bx1), oy1 = Math.max(ay1, by1);
      const ox2 = Math.min(ax2, bx2), oy2 = Math.min(ay2, by2);
      const owidth = Math.max(0, ox2 - ox1);
      const oheight = Math.max(0, oy2 - oy1);
      const aArea = a.outerWidth * a.outerHeight;
      const oArea = owidth * oheight;
      overlaps[id] = aArea > 0 ? (oArea / aArea) * 100 : 0;
    });
    return overlaps;
  }, [state.windowState, state.nodes]);

  const value = {
    state,
    dispatch,
    spawnSatellite,
    reElectLeader,
    purgeChannels,
    clearLog,
    clearLocalStorage,
    addTrackedObject,
    moveObject,
    getGlobalCoords,
    getLocalCoords,
    exportTopology,
    getViewportOverlap,
    addEvent,
  };

  return <MeshContext.Provider value={value}>{children}</MeshContext.Provider>;
}

export function useMesh() {
  const ctx = useContext(MeshContext);
  if (!ctx) throw new Error('useMesh must be used within MeshProvider');
  return ctx;
}
