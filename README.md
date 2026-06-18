# Multi-Screen Sync Sandbox

A React-based sandbox for experimenting with cross-window mesh networking. Multiple browser windows/tabs synchronize state in real time using the **BroadcastChannel API** (with a localStorage fallback), forming a peer-to-peer mesh without a central server.

## Features

- **Mesh Networking** – Windows discover each other and communicate over `BroadcastChannel`, falling back to `localStorage` events when unavailable.
- **Leader Election** – Automatic leader election with heartbeat-based failure detection. If the leader disappears, remaining nodes elect a new one.
- **Coordinate Tracking** – Each window tracks its screen position and dimensions via `requestAnimationFrame` and broadcasts changes to the mesh.
- **Distributed Canvas** – An SVG canvas synchronized across all windows. Click to create objects, drag to move them — positions are shared across the entire mesh in global screen coordinates.
- **Satellite Spawning** – Spawn new browser windows that automatically join the mesh.
- **Debug Console** – Real-time event log, cluster metrics (throughput, uptime, peer count), network topology export (JSON), and viewport overlap detection.

## Getting Started

```bash
npm install
npm run dev
```

Open the app in multiple browser windows (or use **Spawn Satellite Window**) to see the mesh form.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with HMR |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |

## Architecture

```
src/
├── context/
│   └── MeshContext.jsx        # Global state & mesh coordination
├── components/
│   ├── SandboxManager/        # Cluster controls & scoreboard
│   ├── SyncStage/             # Distributed canvas
│   └── ClusterConsole/        # Debug event log & observability
├── services/
│   ├── broadcastChannel.js    # Cross-window messaging layer
│   ├── leaderElection.js      # Leader election with heartbeat
│   └── coordinateTracker.js   # Window position tracking
└── utils/
    └── id.js                  # UUID generation
```

## How It Works

1. **Discovery** – Each window generates a unique node ID and announces itself on the mesh via `NODE_JOIN`.
2. **Heartbeats** – The leader broadcasts heartbeats every 500ms containing the known node list. If no heartbeat is received for 2s, a new leader is elected.
3. **State Sync** – Window position, cursor movement, and canvas objects are broadcast as messages. Each node updates its local state and re-renders.
4. **Global Coordinates** – Objects are positioned using screen-absolute coordinates, allowing seamless interaction across windows on multi-monitor setups.

## Tech Stack

- **React 19** with Hooks
- **Vite** for development and build
- **BroadcastChannel API** for inter-window communication
