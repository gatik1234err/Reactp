import { useState, useCallback, useRef } from 'react';
import { useMesh } from '../../context/MeshContext.jsx';
import { generateNodeId } from '../../utils/id.js';

export default function DistributedCanvas() {
  const { state, moveObject, getGlobalCoords, getLocalCoords, addTrackedObject } = useMesh();
  const [dragging, setDragging] = useState(null);
  const [localCursor, setLocalCursor] = useState({ x: 0, y: 0 });
  const [dragHistory, setDragHistory] = useState([]);
  const canvasRef = useRef(null);

  const objects = state.trackedObjects;

  const handleMouseDown = useCallback((e, objId) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    setDragging(objId);
    const global = getGlobalCoords(localX, localY);
    addTrackedObject({ id: objId, x: global.x, y: global.y, color: '#e06c75' });
    setDragHistory([{ x: global.x, y: global.y }]);
  }, [getGlobalCoords, addTrackedObject]);

  const handleMouseMove = useCallback((e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    setLocalCursor({ x: localX, y: localY });

    if (dragging) {
      const global = getGlobalCoords(localX, localY);
      moveObject(dragging, global.x, global.y);
      setDragHistory((prev) => {
        const next = [...prev, { x: global.x, y: global.y }];
        return next.slice(-50);
      });
    }
  }, [dragging, getGlobalCoords, moveObject]);

  const handleMouseUp = useCallback(() => {
    setDragging(null);
  }, []);

  const handleCanvasClick = useCallback((e) => {
    if (dragging) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const id = generateNodeId();
    const global = getGlobalCoords(localX, localY);
    addTrackedObject({ id, x: global.x, y: global.y, color: '#61afef' });
  }, [dragging, getGlobalCoords, addTrackedObject]);

  const renderHistoryLines = () => {
    if (dragHistory.length < 2) return null;
    const path = dragHistory.map((p) => {
      const local = getLocalCoords(p.x, p.y, state.nodeId) || { x: 0, y: 0 };
      return `${local.x},${local.y}`;
    }).join(' ');
    return <polyline points={path} fill="none" stroke="#e06c75" strokeWidth="1.5" strokeDasharray="4,2" opacity="0.6" />;
  };

  return (
    <div className="distributed-canvas-wrapper">
      <div className="canvas-info-row">
        <span>Cursor: global({state.cursorGlobal.x}, {state.cursorGlobal.y}) local({localCursor.x}, {localCursor.y})</span>
        <span>Objects: {objects.length}</span>
      </div>
      <svg
        ref={canvasRef}
        className="distributed-canvas"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onClick={handleCanvasClick}
      >
        <rect width="100%" height="100%" fill="#1a1a2e" />
        {renderHistoryLines()}
        {objects.map((obj) => {
          const local = getLocalCoords(obj.x, obj.y, state.nodeId);
          if (!local) return null;
          return (
            <g key={obj.id}>
              <circle
                cx={local.x}
                cy={local.y}
                r={8}
                fill={obj.color || '#61afef'}
                stroke="#fff"
                strokeWidth="1.5"
                style={{ cursor: 'grab' }}
                onMouseDown={(e) => handleMouseDown(e, obj.id)}
              />
              <text x={local.x + 12} y={local.y + 4} fill="#abb2bf" fontSize="10" fontFamily="Times New Roman">
                {obj.id.slice(0, 6)} ({Math.round(obj.x)},{Math.round(obj.y)})
              </text>
            </g>
          );
        })}
        {!objects.length && (
          <text x="50%" y="50%" textAnchor="middle" fill="#4a4a6a" fontSize="12" fontFamily="Times New Roman">
            Click to add nodes · Drag to move them across windows
          </text>
        )}
      </svg>
    </div>
  );
}
