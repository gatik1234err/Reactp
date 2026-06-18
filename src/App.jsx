import { MeshProvider } from './context/MeshContext.jsx';
import SandboxManager from './components/SandboxManager/SandboxManager.jsx';
import SyncStage from './components/SyncStage/SyncStage.jsx';
import ClusterConsole from './components/ClusterConsole/ClusterConsole.jsx';

export default function App() {
  return (
    <MeshProvider>
      <div className="app">
        <header className="app-header">
          <h1>Multi-Screen Sync Sandbox</h1>
        </header>
        <main className="app-main">
          <SandboxManager />
          <SyncStage />
          <ClusterConsole />
        </main>
      </div>
    </MeshProvider>
  );
}
