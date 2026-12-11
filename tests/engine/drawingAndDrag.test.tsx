import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import {
  getDrawingBounds,
  hitTestDrawing,
  expandSelectionWithGroups,
  translateDrawing,
} from '../../src/engine/drawing';
import { useCanvasDrag } from '../../src/hooks/useCanvasDrag';
import type { DrawingObject, Layer } from '../../src/types/campaign';

describe('drawing engine', () => {
  it('ignores hidden layers during hit-testing and expands grouped selections', () => {
    const layers = [
      { id: 'l1', name: 'A', kind: 'drawing' as const, visible: false, locked: false, order: 0 },
      { id: 'l2', name: 'B', kind: 'drawing' as const, visible: true, locked: false, order: 1 },
    ];
    const drawings = [
      { id: 'd1', type: 'rect' as const, layerId: 'l1', x: 0, y: 0, width: 100, height: 100, color: '#000', lineWidth: 2, locked: false },
      { id: 'd2', type: 'rect' as const, layerId: 'l2', x: 0, y: 0, width: 100, height: 100, color: '#000', lineWidth: 2, locked: false, groupId: 'g1' },
      { id: 'd3', type: 'circle' as const, layerId: 'l2', x: 200, y: 200, radius: 20, color: '#000', lineWidth: 2, locked: false, groupId: 'g1' },
    ];
    expect(hitTestDrawing(drawings, layers, 50, 50, 1)?.id).toBe('d2');
    expect(expandSelectionWithGroups(['d2'], drawings)).toEqual(['d2', 'd3']);
    const moved = translateDrawing(drawings[1]!, 10, -5);
    expect(moved.type === 'rect' && { x: moved.x, y: moved.y }).toEqual({ x: 10, y: -5 });
  });

  it('computes accurate bounds for pen, line, rect, circle, and text', () => {
    const pen: DrawingObject = {
      id: 'p1',
      type: 'pen',
      layerId: 'l1',
      points: [
        { x: 10, y: 20 },
        { x: 30, y: 5 },
        { x: 25, y: 40 },
      ],
      color: '#fff',
      lineWidth: 4,
      locked: false,
    };
    expect(getDrawingBounds(pen)).toEqual({ minX: 8, minY: 3, maxX: 32, maxY: 42 });

    const emptyPen: DrawingObject = { ...pen, id: 'p0', points: [] };
    expect(getDrawingBounds(emptyPen)).toEqual({ minX: 0, minY: 0, maxX: 0, maxY: 0 });

    const line: DrawingObject = {
      id: 'ln1',
      type: 'line',
      layerId: 'l1',
      x1: 50,
      y1: 40,
      x2: 10,
      y2: 20,
      color: '#fff',
      lineWidth: 2,
      locked: false,
    };
    expect(getDrawingBounds(line)).toEqual({ minX: 9, minY: 19, maxX: 51, maxY: 41 });

    const negRect: DrawingObject = {
      id: 'r1',
      type: 'rect',
      layerId: 'l1',
      x: 100,
      y: 80,
      width: -40,
      height: -30,
      color: '#fff',
      lineWidth: 2,
      locked: false,
    };
    expect(getDrawingBounds(negRect)).toEqual({ minX: 60, minY: 50, maxX: 100, maxY: 80 });

    const circle: DrawingObject = {
      id: 'c1',
      type: 'circle',
      layerId: 'l1',
      x: 20,
      y: 30,
      radius: 15,
      color: '#fff',
      lineWidth: 2,
      locked: false,
    };
    expect(getDrawingBounds(circle)).toEqual({ minX: 5, minY: 15, maxX: 35, maxY: 45 });

    const text: DrawingObject = {
      id: 't1',
      type: 'text',
      layerId: 'l1',
      x: 100,
      y: 200,
      text: 'Hello',
      fontSize: 20,
      color: '#fff',
      lineWidth: 1,
      locked: false,
    };
    const tBounds = getDrawingBounds(text);
    // width = 5 * 20 * 0.6 = 60
    expect(tBounds.minX).toBe(100);
    expect(tBounds.maxX).toBe(160);
    expect(tBounds.minY).toBeLessThan(200);
    expect(tBounds.maxY).toBeGreaterThanOrEqual(200);
    expect(tBounds.maxY - tBounds.minY).toBeCloseTo(20, 5);
  });

  it('hit-tests pen, line, negative rect, circle, text, and z-order across visible layers', () => {
    const layers: Layer[] = [
      { id: 'low', name: 'Low', kind: 'map', visible: true, locked: false, order: 0 },
      { id: 'high', name: 'High', kind: 'overlay', visible: true, locked: false, order: 2 },
    ];
    const drawings: DrawingObject[] = [
      {
        id: 'pen1',
        type: 'pen',
        layerId: 'low',
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
        ],
        color: '#000',
        lineWidth: 2,
        locked: false,
      },
      {
        id: 'line1',
        type: 'line',
        layerId: 'low',
        x1: 0,
        y1: 50,
        x2: 100,
        y2: 50,
        color: '#000',
        lineWidth: 2,
        locked: false,
      },
      {
        id: 'high-rect',
        type: 'rect',
        layerId: 'high',
        x: 300,
        y: 300,
        width: -50,
        height: -50,
        color: '#000',
        lineWidth: 2,
        locked: false,
      },
      {
        id: 'low-rect-later',
        type: 'rect',
        layerId: 'low',
        x: 240,
        y: 240,
        width: 80,
        height: 80,
        color: '#000',
        lineWidth: 2,
        locked: false,
      },
      {
        id: 'text1',
        type: 'text',
        layerId: 'low',
        x: 400,
        y: 100,
        text: 'Orc',
        fontSize: 20,
        color: '#000',
        lineWidth: 1,
        locked: false,
      },
      {
        id: 'circle1',
        type: 'circle',
        layerId: 'low',
        x: 500,
        y: 500,
        radius: 25,
        color: '#000',
        lineWidth: 2,
        locked: false,
      },
    ];

    // Pen & line hit-test near segment and respect scale tolerance
    expect(hitTestDrawing(drawings, layers, 50, 3, 1)?.id).toBe('pen1');
    expect(hitTestDrawing(drawings, layers, 50, 20, 1)).toBeNull();
    expect(hitTestDrawing(drawings, layers, 50, 53, 2)?.id).toBe('line1');
    expect(hitTestDrawing(drawings, layers, 50, 55, 2)).toBeNull();

    // Higher layer order wins even when placed earlier in drawings array
    expect(hitTestDrawing(drawings, layers, 275, 275, 1)?.id).toBe('high-rect');

    // Same layer order: later item in drawings array wins
    const sameLayerDrawings: DrawingObject[] = [
      { id: 'first', type: 'rect', layerId: 'low', x: 0, y: 0, width: 40, height: 40, color: '#000', lineWidth: 2, locked: false },
      { id: 'second', type: 'rect', layerId: 'low', x: 10, y: 10, width: 40, height: 40, color: '#000', lineWidth: 2, locked: false },
    ];
    expect(hitTestDrawing(sameLayerDrawings, layers, 20, 20, 1)?.id).toBe('second');

    // Single-point pen hit-test
    const dotPen: DrawingObject[] = [
      { id: 'dot', type: 'pen', layerId: 'low', points: [{ x: 10, y: 10 }], color: '#000', lineWidth: 4, locked: false },
    ];
    expect(hitTestDrawing(dotPen, layers, 12, 10, 1)?.id).toBe('dot');
    expect(hitTestDrawing(dotPen, layers, 25, 10, 1)).toBeNull();

    // Text approx bounds: width = 3 * 20 * 0.6 = 36 -> [400..436]
    expect(hitTestDrawing(drawings, layers, 420, 95, 1)?.id).toBe('text1');
    expect(hitTestDrawing(drawings, layers, 450, 95, 1)).toBeNull();

    // Circle distance
    expect(hitTestDrawing(drawings, layers, 515, 515, 1)?.id).toBe('circle1');
    expect(hitTestDrawing(drawings, layers, 525, 525, 1)).toBeNull();

    // Degenerate scale / coordinates do not throw or return NaN hits
    expect(hitTestDrawing(drawings, layers, 500, 500, 0)?.id).toBe('circle1');
    expect(hitTestDrawing(drawings, layers, Number.NaN, 0, 1)).toBeNull();
  });

  it('expands groups without merging ungrouped drawings and translates immutably across all shapes', () => {
    const drawings: DrawingObject[] = [
      { id: 'u1', type: 'rect', layerId: 'l1', x: 0, y: 0, width: 10, height: 10, color: '#000', lineWidth: 1, locked: false },
      { id: 'u2', type: 'rect', layerId: 'l1', x: 20, y: 0, width: 10, height: 10, color: '#000', lineWidth: 1, locked: false, groupId: '' },
      { id: 'g1a', type: 'pen', layerId: 'l1', points: [{ x: 1, y: 2 }, { x: 3, y: 4 }], color: '#000', lineWidth: 1, locked: false, groupId: 'grp' },
      { id: 'g1b', type: 'line', layerId: 'l1', x1: 5, y1: 6, x2: 7, y2: 8, color: '#000', lineWidth: 1, locked: false, groupId: 'grp' },
      { id: 't1', type: 'text', layerId: 'l1', x: 10, y: 20, text: 'hi', fontSize: 12, color: '#000', lineWidth: 1, locked: false },
    ];

    expect(expandSelectionWithGroups([], drawings)).toEqual([]);
    expect(expandSelectionWithGroups(['u1', 'u2'], drawings)).toEqual(['u1', 'u2']);
    expect(expandSelectionWithGroups(['g1b', 'g1a'], drawings)).toEqual(['g1a', 'g1b']);

    const penOrig = drawings[2]! as Extract<DrawingObject, { type: 'pen' }>;
    const penMoved = translateDrawing(penOrig, 5, -3) as Extract<DrawingObject, { type: 'pen' }>;
    expect(penMoved).not.toBe(penOrig);
    expect(penMoved.points).toEqual([{ x: 6, y: -1 }, { x: 8, y: 1 }]);
    expect(penOrig.points).toEqual([{ x: 1, y: 2 }, { x: 3, y: 4 }]);

    const lineOrig = drawings[3]! as Extract<DrawingObject, { type: 'line' }>;
    const lineMoved = translateDrawing(lineOrig, -2, 4) as Extract<DrawingObject, { type: 'line' }>;
    expect(lineMoved).toMatchObject({ x1: 3, y1: 10, x2: 5, y2: 12 });
    expect(lineOrig).toMatchObject({ x1: 5, y1: 6, x2: 7, y2: 8 });

    const textMoved = translateDrawing(drawings[4]!, 10, 15);
    expect(textMoved).toMatchObject({ x: 20, y: 35 });
  });
});

describe('useCanvasDrag', () => {
  it('divides pointer deltas by scale and cleanly terminates on pointercancel', () => {
    const onMove = vi.fn();
    const onEnd = vi.fn();
    function Harness() {
      const { onPointerDown } = useCanvasDrag({ scale: 2, onMove, onEnd });
      return <div data-testid="handle" onPointerDown={onPointerDown} />;
    }
    const { getByTestId } = render(<Harness />);
    const el = getByTestId('handle');
    el.setPointerCapture = vi.fn();
    el.releasePointerCapture = vi.fn();

    fireEvent.pointerDown(el, { pointerId: 1, button: 0, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 140, clientY: 120 });
    expect(onMove).toHaveBeenCalledWith(20, 10);

    fireEvent.pointerCancel(window, { pointerId: 1 });
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith(20, 10);
    onMove.mockClear();
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 200, clientY: 200 });
    expect(onMove).not.toHaveBeenCalled();
  });

  it('calls onStart/onEnd once with final delta on pointerup, ignores other pointers & non-primary buttons, and does not stopPropagation', () => {
    const onStart = vi.fn();
    const onMove = vi.fn();
    const onEnd = vi.fn();
    const parentDown = vi.fn();

    function Harness() {
      const { onPointerDown } = useCanvasDrag({ scale: 2, onStart, onMove, onEnd });
      return (
        <div onPointerDown={parentDown}>
          <div data-testid="handle" onPointerDown={onPointerDown} />
        </div>
      );
    }

    const { getByTestId } = render(<Harness />);
    const el = getByTestId('handle');
    el.setPointerCapture = vi.fn();
    el.releasePointerCapture = vi.fn();

    // Secondary button must not start drag
    fireEvent.pointerDown(el, { pointerId: 1, button: 2, clientX: 100, clientY: 100 });
    expect(onStart).not.toHaveBeenCalled();
    expect(el.setPointerCapture).not.toHaveBeenCalled();

    // Primary button starts drag and does not stopPropagation
    fireEvent.pointerDown(el, { pointerId: 1, button: 0, clientX: 100, clientY: 100 });
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(el.setPointerCapture).toHaveBeenCalledWith(1);
    expect(parentDown).toHaveBeenCalled();

    // Ignore secondary pointer while pointer 1 is active
    fireEvent.pointerDown(el, { pointerId: 2, button: 0, clientX: 50, clientY: 50 });
    fireEvent.pointerMove(window, { pointerId: 2, clientX: 300, clientY: 300 });
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onMove).not.toHaveBeenCalled();

    // Move active pointer twice -> cumulative deltas
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 120, clientY: 110 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 160, clientY: 140 });
    expect(onMove).toHaveBeenNthCalledWith(1, 10, 5);
    expect(onMove).toHaveBeenNthCalledWith(2, 30, 20);

    // Ignore pointerUp from pointer 2
    fireEvent.pointerUp(window, { pointerId: 2 });
    expect(onEnd).not.toHaveBeenCalled();

    // End active pointer 1
    fireEvent.pointerUp(window, { pointerId: 1 });
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith(30, 20);
    expect(el.releasePointerCapture).toHaveBeenCalledWith(1);
  });

  it('prevents starting when disabled and cleans up on window blur and unmount without leaking listeners', () => {
    const onStart = vi.fn();
    const onMove = vi.fn();
    const onEnd = vi.fn();

    function Harness({ disabled = false }: { disabled?: boolean }) {
      const { onPointerDown } = useCanvasDrag({ scale: 1, disabled, onStart, onMove, onEnd });
      return <div data-testid="handle" onPointerDown={onPointerDown} />;
    }

    const { getByTestId, rerender, unmount } = render(<Harness disabled />);
    const el = getByTestId('handle');
    el.setPointerCapture = vi.fn();
    el.releasePointerCapture = vi.fn();

    fireEvent.pointerDown(el, { pointerId: 1, button: 0, clientX: 10, clientY: 10 });
    expect(onStart).not.toHaveBeenCalled();
    expect(el.setPointerCapture).not.toHaveBeenCalled();

    rerender(<Harness disabled={false} />);
    fireEvent.pointerDown(el, { pointerId: 1, button: 0, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 35, clientY: 25 });
    fireEvent.blur(window);

    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith(25, 15);
    onMove.mockClear();
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 100, clientY: 100 });
    expect(onMove).not.toHaveBeenCalled();

    // Unmount mid-drag should clean up listeners and terminate cleanly
    fireEvent.pointerDown(el, { pointerId: 3, button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(window, { pointerId: 3, clientX: 12, clientY: -8 });
    unmount();
    expect(onEnd).toHaveBeenCalledTimes(2);
    expect(onEnd).toHaveBeenLastCalledWith(12, -8);

    onMove.mockClear();
    fireEvent.pointerMove(window, { pointerId: 3, clientX: 200, clientY: 200 });
    expect(onMove).not.toHaveBeenCalled();
  });

  it('calls preventDefault only when starting a drag, handles re-renders mid-drag, and guards degenerate scale', () => {
    const onEnd = vi.fn();
    let latestVersion = 0;

    function StatefulHarness({ scale }: { scale: number }) {
      const [version, setVersion] = useState(0);
      latestVersion = version;
      const { onPointerDown } = useCanvasDrag({
        scale,
        onMove: () => setVersion((v) => v + 1),
        onEnd: (dx, dy) => onEnd(dx, dy, version),
      });
      return <div data-testid="handle" data-version={version} onPointerDown={onPointerDown} />;
    }

    const { getByTestId } = render(<StatefulHarness scale={0} />);
    const el = getByTestId('handle');
    el.setPointerCapture = vi.fn();
    el.releasePointerCapture = vi.fn();

    // Non-primary button does not call preventDefault
    const rightDown = new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      button: 2,
      clientX: 0,
      clientY: 0,
    });
    el.dispatchEvent(rightDown);
    expect(rightDown.defaultPrevented).toBe(false);

    // Primary button calls preventDefault and falls back to scale 1 when scale is 0
    const leftDown = new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      button: 0,
      clientX: 10,
      clientY: 20,
    });
    el.dispatchEvent(leftDown);
    expect(leftDown.defaultPrevented).toBe(true);

    fireEvent.pointerMove(window, { pointerId: 1, clientX: 25, clientY: 50 });
    expect(latestVersion).toBe(1);

    fireEvent.pointerUp(window, { pointerId: 1 });
    expect(onEnd).toHaveBeenCalledWith(15, 30, 1);
  });
});
