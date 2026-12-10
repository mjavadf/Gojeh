import React from 'react';
import { ResizeEdge } from '../bridge/hostBridge';

interface ResizeHandlesProps {
  onResizeStart: (edge: ResizeEdge) => void;
  showCornerGrip?: boolean;
}

const EDGES: { edge: ResizeEdge; className: string }[] = [
  { edge: 'top', className: 'resize-edge resize-n' },
  { edge: 'bottom', className: 'resize-edge resize-s' },
  { edge: 'left', className: 'resize-edge resize-w' },
  { edge: 'right', className: 'resize-edge resize-e' },
  { edge: 'topLeft', className: 'resize-corner resize-nw' },
  { edge: 'topRight', className: 'resize-corner resize-ne' },
  { edge: 'bottomLeft', className: 'resize-corner resize-sw' },
  { edge: 'bottomRight', className: 'resize-corner resize-se' },
];

export const ResizeHandles: React.FC<ResizeHandlesProps> = ({
  onResizeStart,
  showCornerGrip = true,
}) => {
  const handleMouseDown = (edge: ResizeEdge) => (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    onResizeStart(edge);
  };

  return (
    <>
      {EDGES.map(({ edge, className }) => (
        <div
          key={edge}
          className={className}
          onMouseDown={handleMouseDown(edge)}
          aria-hidden="true"
        >
          {showCornerGrip && edge === 'bottomRight' && <span className="resize-grip" />}
        </div>
      ))}
    </>
  );
};
