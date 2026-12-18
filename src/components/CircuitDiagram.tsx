import React, { useMemo, useState } from 'react';
import { AstNode, GateOp } from '../lib/booleanEngine';
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

interface CircuitDiagramProps {
  ast: AstNode;
  variables: string[];
  activeInputs: Record<string, boolean>;
  activeNodeValues: Record<string, boolean>;
  valueFormat: '01' | 'FT';
  selectedRowIndex: number | null;
  onToggleInputVariable?: (variable: string) => void;
}

interface PositionedNode {
  node: AstNode;
  x: number;
  y: number;
  inTopX: number;
  inTopY: number;
  inBotX: number;
  inBotY: number;
  outX: number;
  outY: number;
}

interface WireSegment {
  id: string;
  d: string;
  active: boolean;
  label: string;
  sourceValue: boolean;
}

interface JunctionPoint {
  x: number;
  y: number;
  active: boolean;
}

const ROW_HEIGHT = 64;
const COL_WIDTH = 132;
const TOP_PAD = 44;
const BOTTOM_PAD = 44;

function getGateGeometry(op: GateOp) {
  switch (op) {
    case 'NOT':
      return {
        inOffsetX: 0,
        outOffsetX: 43,
      };
    case 'AND':
      return {
        inOffsetX: 0,
        outOffsetX: 44,
      };
    case 'NAND':
      return {
        inOffsetX: 0,
        outOffsetX: 53,
      };
    case 'OR':
      return {
        inOffsetX: 5,
        outOffsetX: 44,
      };
    case 'NOR':
      return {
        inOffsetX: 5,
        outOffsetX: 53,
      };
    case 'XOR':
      return {
        inOffsetX: -1,
        outOffsetX: 44,
      };
    case 'XNOR':
      return {
        inOffsetX: -1,
        outOffsetX: 53,
      };
  }
}

export const CircuitDiagram: React.FC<CircuitDiagramProps> = ({
  ast,
  variables,
  activeInputs,
  activeNodeValues,
  valueFormat,
  selectedRowIndex,
  onToggleInputVariable,
}) => {
  const [zoom, setZoom] = useState(1);
  const [hoveredInfo, setHoveredInfo] = useState<{
    label: string;
    value: boolean;
    kind: string;
  } | null>(null);

  const formatVal = (val: boolean) => {
    if (valueFormat === 'FT') return val ? 'T' : 'F';
    return val ? '1' : '0';
  };

  const layout = useMemo(() => {
    const varPinX = 24;
    const varPinWidth = 56;
    const busStartX = varPinX + varPinWidth + 24;
    const busSpacing = 18;
    const busWidth = Math.max(variables.length, 1) * busSpacing;
    const gateAreaStartX = busStartX + busWidth + 42;

    // 1. Count leaves and assign leaf row Y coordinates in-order
    let leafCursor = 0;
    const nodePositions = new Map<string, PositionedNode>();
    const varTapPoints = new Map<string, { x: number; y: number }[]>();
    variables.forEach((v) => varTapPoints.set(v, []));

    const maxDepth = Math.max(ast.depth, 1);

    function assignPositions(node: AstNode): PositionedNode {
      if (node.type === 'VAR' || node.type === 'CONST') {
        const y = TOP_PAD + leafCursor * ROW_HEIGHT;
        leafCursor++;

        if (node.type === 'VAR') {
          const vIdx = Math.max(0, variables.indexOf(node.name));
          const busX = busStartX + vIdx * busSpacing;
          const pos: PositionedNode = {
            node,
            x: busX,
            y,
            inTopX: busX,
            inTopY: y,
            inBotX: busX,
            inBotY: y,
            outX: busX,
            outY: y,
          };
          nodePositions.set(node.id, pos);
          varTapPoints.get(node.name)?.push({ x: busX, y });
          return pos;
        } else {
          // Constant 0 or 1 source block just before first gate column
          const constX = gateAreaStartX - 46;
          const pos: PositionedNode = {
            node,
            x: constX,
            y,
            inTopX: constX,
            inTopY: y,
            inBotX: constX,
            inBotY: y,
            outX: constX + 24,
            outY: y,
          };
          nodePositions.set(node.id, pos);
          return pos;
        }
      }

      if (node.type === 'NOT') {
        const childPos = assignPositions(node.operand);
        const gateX = gateAreaStartX + (node.depth - 1) * COL_WIDTH;
        const gateY = childPos.y;
        const geom = getGateGeometry('NOT');
        const pos: PositionedNode = {
          node,
          x: gateX,
          y: gateY,
          inTopX: gateX + geom.inOffsetX,
          inTopY: gateY,
          inBotX: gateX + geom.inOffsetX,
          inBotY: gateY,
          outX: gateX + geom.outOffsetX,
          outY: gateY,
        };
        nodePositions.set(node.id, pos);
        return pos;
      }

      const leftPos = assignPositions(node.left);
      const rightPos = assignPositions(node.right);
      const gateX = gateAreaStartX + (node.depth - 1) * COL_WIDTH;
      const gateY = (leftPos.y + rightPos.y) / 2;
      const geom = getGateGeometry(node.type);

      const pos: PositionedNode = {
        node,
        x: gateX,
        y: gateY,
        inTopX: gateX + geom.inOffsetX,
        inTopY: gateY - 10,
        inBotX: gateX + geom.inOffsetX,
        inBotY: gateY + 10,
        outX: gateX + geom.outOffsetX,
        outY: gateY,
      };
      nodePositions.set(node.id, pos);
      return pos;
    }

    const rootPos = assignPositions(ast);

    const outputX =
      ast.depth === 0
        ? gateAreaStartX + 40
        : gateAreaStartX + (maxDepth - 1) * COL_WIDTH + 116;

    // Input terminal pin positions on left rail
    const varPinSpacing = 54;
    const totalLeafHeight = Math.max(leafCursor - 1, 0) * ROW_HEIGHT;
    const totalVarHeight = Math.max(variables.length - 1, 0) * varPinSpacing;
    const contentHeight = Math.max(totalLeafHeight, totalVarHeight);
    const svgHeight = Math.max(200, TOP_PAD + contentHeight + BOTTOM_PAD);

    // Center variable pins vertically relative to canvas if shorter
    const varRailStartY = TOP_PAD + Math.max(0, (totalLeafHeight - totalVarHeight) / 2);

    const varRails = variables.map((name, idx) => {
      const pinY = varRailStartY + idx * varPinSpacing;
      const busX = busStartX + idx * busSpacing;
      const taps = varTapPoints.get(name) ?? [];
      const active = Boolean(activeInputs[name]);
      return {
        name,
        pinX: varPinX,
        pinY,
        busX,
        taps,
        active,
      };
    });

    // Build wires and junction dots
    const wires: WireSegment[] = [];
    const junctions: JunctionPoint[] = [];

    // 1. Variable bus horizontal leads & vertical trunks
    varRails.forEach((rail) => {
      const allYs = [rail.pinY, ...rail.taps.map((t) => t.y)];
      const minY = Math.min(...allYs);
      const maxY = Math.max(...allYs);

      // Lead from pin right edge to busX
      wires.push({
        id: `var-lead-${rail.name}`,
        d: `M ${rail.pinX + varPinWidth} ${rail.pinY} H ${rail.busX}`,
        active: rail.active,
        label: rail.name,
        sourceValue: rail.active,
      });

      // Vertical bus trunk if spans vertically
      if (maxY > minY) {
        wires.push({
          id: `var-trunk-${rail.name}`,
          d: `M ${rail.busX} ${minY} V ${maxY}`,
          active: rail.active,
          label: rail.name,
          sourceValue: rail.active,
        });
      }

      // Junction dots at taps when trunk splits or meets multiple points
      if (rail.taps.length > 1 || (rail.taps.length === 1 && rail.taps[0].y !== rail.pinY && maxY > minY)) {
        rail.taps.forEach((tap) => {
          // Only draw junction dot if wire continues past tap on trunk
          if (tap.y > minY && tap.y < maxY) {
            junctions.push({ x: tap.x, y: tap.y, active: rail.active });
          }
        });
        if (rail.pinY > minY && rail.pinY < maxY) {
          junctions.push({ x: rail.busX, y: rail.pinY, active: rail.active });
        }
      }
    });

    // 2. Gate-to-gate and leaf-to-gate connections
    function buildWires(node: AstNode) {
      if (node.type === 'VAR' || node.type === 'CONST') return;
      const parentPos = nodePositions.get(node.id)!;

      if (node.type === 'NOT') {
        const childPos = nodePositions.get(node.operand.id)!;
        const active = Boolean(activeNodeValues[node.operand.id]);
        const d =
          childPos.outY === parentPos.inTopY
            ? `M ${childPos.outX} ${childPos.outY} H ${parentPos.inTopX}`
            : `M ${childPos.outX} ${childPos.outY} H ${parentPos.x - 24} V ${parentPos.inTopY} H ${parentPos.inTopX}`;
        wires.push({
          id: `w-${node.operand.id}-${node.id}`,
          d,
          active,
          label: node.operand.label,
          sourceValue: active,
        });
        buildWires(node.operand);
        return;
      }

      const leftPos = nodePositions.get(node.left.id)!;
      const rightPos = nodePositions.get(node.right.id)!;
      const leftActive = Boolean(activeNodeValues[node.left.id]);
      const rightActive = Boolean(activeNodeValues[node.right.id]);

      const leftElbowX =
        node.left.type === 'VAR' || node.left.type === 'CONST'
          ? parentPos.x - 24
          : leftPos.outX + (parentPos.x - leftPos.outX) * 0.45;
      const rightElbowX =
        node.right.type === 'VAR' || node.right.type === 'CONST'
          ? parentPos.x - 24
          : rightPos.outX + (parentPos.x - rightPos.outX) * 0.45;

      wires.push({
        id: `w-${node.left.id}-${node.id}`,
        d: `M ${leftPos.outX} ${leftPos.outY} H ${leftElbowX} V ${parentPos.inTopY} H ${parentPos.inTopX}`,
        active: leftActive,
        label: node.left.label,
        sourceValue: leftActive,
      });

      wires.push({
        id: `w-${node.right.id}-${node.id}`,
        d: `M ${rightPos.outX} ${rightPos.outY} H ${rightElbowX} V ${parentPos.inBotY} H ${parentPos.inBotX}`,
        active: rightActive,
        label: node.right.label,
        sourceValue: rightActive,
      });

      buildWires(node.left);
      buildWires(node.right);
    }

    buildWires(ast);

    // 3. Final output wire
    const rootActive = Boolean(activeNodeValues[ast.id]);
    wires.push({
      id: `w-root-output`,
      d: `M ${rootPos.outX} ${rootPos.outY} H ${outputX}`,
      active: rootActive,
      label: ast.label,
      sourceValue: rootActive,
    });

    const gates = Array.from(nodePositions.values()).filter(
      (p) => p.node.type !== 'VAR'
    );

    const svgWidth = outputX + 96;

    return {
      svgWidth,
      svgHeight,
      varRails,
      varPinWidth,
      wires,
      junctions,
      gates,
      rootPos,
      outputX,
      rootActive,
    };
  }, [ast, variables, activeInputs, activeNodeValues]);

  const renderGateShape = (pos: PositionedNode, active: boolean) => {
    const { node, x, y } = pos;

    if (node.type === 'CONST') {
      return (
        <g
          key={node.id}
          transform={`translate(${x}, ${y - 12})`}
          onMouseEnter={() =>
            setHoveredInfo({
              label: `Constant ${node.label}`,
              value: node.value,
              kind: 'Constant',
            })
          }
          onMouseLeave={() => setHoveredInfo(null)}
          className="cursor-default"
        >
          <rect
            width="24"
            height="24"
            rx="5"
            className={
              node.value
                ? 'fill-emerald-500/15 stroke-emerald-600 dark:stroke-emerald-400'
                : 'fill-slate-100 stroke-slate-400 dark:fill-slate-800 dark:stroke-slate-600'
            }
            strokeWidth="1.75"
          />
          <text
            x="12"
            y="16"
            textAnchor="middle"
            className={`font-mono text-xs font-bold ${
              node.value
                ? 'fill-emerald-700 dark:fill-emerald-300'
                : 'fill-slate-600 dark:fill-slate-300'
            }`}
          >
            {formatVal(node.value)}
          </text>
        </g>
      );
    }

    if (node.type === 'VAR') return null;

    const strokeClass = active
      ? 'stroke-emerald-600 dark:stroke-emerald-400'
      : 'stroke-slate-500 dark:stroke-slate-400';
    const fillClass = active
      ? 'fill-emerald-50 dark:fill-emerald-950/60'
      : 'fill-white dark:fill-slate-900';
    const labelFillClass = active
      ? 'fill-emerald-700 dark:fill-emerald-300'
      : 'fill-slate-600 dark:fill-slate-300';

    const top = y - 20;

    return (
      <g
        key={node.id}
        transform={`translate(${x}, ${top})`}
        onMouseEnter={() =>
          setHoveredInfo({
            label: node.label,
            value: active,
            kind: `${node.type} Gate`,
          })
        }
        onMouseLeave={() => setHoveredInfo(null)}
        className="cursor-pointer transition-opacity"
      >
        {(node.type === 'AND' || node.type === 'NAND') && (
          <>
            <path
              d="M 0,0 H 24 A 20,20 0 0 1 24,40 H 0 Z"
              className={`${fillClass} ${strokeClass} transition-colors duration-150`}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {node.type === 'NAND' && (
              <circle
                cx="48.5"
                cy="20"
                r="4.5"
                className={`${fillClass} ${strokeClass} transition-colors duration-150`}
                strokeWidth="2"
              />
            )}
            <text
              x="18"
              y="23.5"
              textAnchor="middle"
              className={`font-mono text-[9px] font-bold tracking-tight select-none ${labelFillClass}`}
            >
              {node.type}
            </text>
          </>
        )}

        {(node.type === 'OR' || node.type === 'NOR') && (
          <>
            <path
              d="M 0,0 Q 14,20 0,40 Q 28,40 44,20 Q 28,0 0,0 Z"
              className={`${fillClass} ${strokeClass} transition-colors duration-150`}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {node.type === 'NOR' && (
              <circle
                cx="48.5"
                cy="20"
                r="4.5"
                className={`${fillClass} ${strokeClass} transition-colors duration-150`}
                strokeWidth="2"
              />
            )}
            <text
              x="22"
              y="23.5"
              textAnchor="middle"
              className={`font-mono text-[9px] font-bold tracking-tight select-none ${labelFillClass}`}
            >
              {node.type}
            </text>
          </>
        )}

        {(node.type === 'XOR' || node.type === 'XNOR') && (
          <>
            <path
              d="M -6,0 Q 8,20 -6,40"
              fill="none"
              className={`${strokeClass} transition-colors duration-150`}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M 0,0 Q 14,20 0,40 Q 28,40 44,20 Q 28,0 0,0 Z"
              className={`${fillClass} ${strokeClass} transition-colors duration-150`}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            {node.type === 'XNOR' && (
              <circle
                cx="48.5"
                cy="20"
                r="4.5"
                className={`${fillClass} ${strokeClass} transition-colors duration-150`}
                strokeWidth="2"
              />
            )}
            <text
              x="22"
              y="23.5"
              textAnchor="middle"
              className={`font-mono text-[8.5px] font-bold tracking-tight select-none ${labelFillClass}`}
            >
              {node.type}
            </text>
          </>
        )}

        {node.type === 'NOT' && (
          <>
            <path
              d="M 0,4 L 34,20 L 0,36 Z"
              className={`${fillClass} ${strokeClass} transition-colors duration-150`}
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle
              cx="38.5"
              cy="20"
              r="4.5"
              className={`${fillClass} ${strokeClass} transition-colors duration-150`}
              strokeWidth="2"
            />
            <text
              x="12"
              y="23"
              textAnchor="middle"
              className={`font-mono text-[8px] font-bold select-none ${labelFillClass}`}
            >
              1
            </text>
          </>
        )}
      </g>
    );
  };

  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
      {/* Diagram Toolbar & Probe Readout */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
            Logic Circuit Schematic
          </h2>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>
          {hoveredInfo ? (
            <div className="flex items-center gap-2 text-xs font-mono text-slate-700 dark:text-slate-300 truncate max-w-md">
              <span className="text-slate-500 dark:text-slate-400">
                {hoveredInfo.kind}:
              </span>
              <span className="font-semibold truncate">{hoveredInfo.label}</span>
              <span
                className={
                  hoveredInfo.value
                    ? 'font-bold text-emerald-600 dark:text-emerald-400'
                    : 'font-bold text-slate-500 dark:text-slate-400'
                }
              >
                = {formatVal(hoveredInfo.value)}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              {selectedRowIndex !== null ? (
                <span>
                  Simulating Row{' '}
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-200">
                    #{selectedRowIndex}
                  </span>{' '}
                  — click any row below or input terminal to change signals
                </span>
              ) : (
                <span>Click input terminals on the left to toggle signal states</span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Signal Legend */}
          <div className="hidden sm:flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 mr-1">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-3.5 h-0.5 bg-emerald-500 inline-block" />
              <span>HIGH ({formatVal(true)})</span>
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="w-3.5 h-0.5 bg-slate-400 dark:bg-slate-600 inline-block" />
              <span>LOW ({formatVal(false)})</span>
            </span>
          </div>

          {/* Zoom Controls */}
          <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 p-0.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
              className="p-1.5 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              aria-label="Zoom out schematic"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-xs font-mono text-slate-600 dark:text-slate-300 select-none min-w-[3rem] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
              className="p-1.5 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
              aria-label="Zoom in schematic"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            {zoom !== 1 && (
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="p-1.5 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                aria-label="Reset zoom"
                title="Reset zoom"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Scrollable Schematic Canvas */}
      <div className="circuit-canvas-grid overflow-x-auto p-4 sm:p-6">
        <div className="min-w-fit flex justify-center">
          <svg
            width={layout.svgWidth * zoom}
            height={layout.svgHeight * zoom}
            viewBox={`0 0 ${layout.svgWidth} ${layout.svgHeight}`}
            className="select-none overflow-visible"
            role="img"
            aria-label={`Logic gate schematic for ${ast.label}`}
          >
            {/* Wires Layer */}
            <g fill="none">
              {layout.wires.map((w) => (
                <path
                  key={w.id}
                  d={w.d}
                  strokeWidth={w.active ? 2.5 : 1.75}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`transition-colors duration-150 ${
                    w.active
                      ? 'stroke-emerald-500 dark:stroke-emerald-400'
                      : 'stroke-slate-300 dark:stroke-slate-600'
                  }`}
                  onMouseEnter={() =>
                    setHoveredInfo({
                      label: w.label,
                      value: w.sourceValue,
                      kind: 'Signal Wire',
                    })
                  }
                  onMouseLeave={() => setHoveredInfo(null)}
                />
              ))}
            </g>

            {/* Solder Junction Dots */}
            <g>
              {layout.junctions.map((j, idx) => (
                <circle
                  key={`j-${idx}`}
                  cx={j.x}
                  cy={j.y}
                  r="3.5"
                  className={
                    j.active
                      ? 'fill-emerald-500 dark:fill-emerald-400'
                      : 'fill-slate-400 dark:fill-slate-500'
                  }
                />
              ))}
            </g>

            {/* Input Variable Terminals */}
            <g>
              {layout.varRails.map((rail) => {
                const interactive = Boolean(onToggleInputVariable);
                return (
                  <g
                    key={`in-${rail.name}`}
                    transform={`translate(${rail.pinX}, ${rail.pinY - 15})`}
                    onClick={() => onToggleInputVariable?.(rail.name)}
                    onMouseEnter={() =>
                      setHoveredInfo({
                        label: `Input ${rail.name}`,
                        value: rail.active,
                        kind: 'Input Terminal',
                      })
                    }
                    onMouseLeave={() => setHoveredInfo(null)}
                    className={interactive ? 'cursor-pointer' : 'cursor-default'}
                  >
                    <rect
                      width={layout.varPinWidth}
                      height="30"
                      rx="6"
                      strokeWidth="1.75"
                      className={`transition-colors duration-150 ${
                        rail.active
                          ? 'fill-emerald-500/15 stroke-emerald-600 dark:stroke-emerald-400'
                          : 'fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-600'
                      }`}
                    />
                    <text
                      x={layout.varPinWidth / 2 - 7}
                      y="19"
                      textAnchor="middle"
                      className="font-mono text-xs font-semibold fill-slate-800 dark:fill-slate-100"
                    >
                      {rail.name.length > 4 ? rail.name.slice(0, 4) : rail.name}
                    </text>
                    <text
                      x={layout.varPinWidth - 11}
                      y="19"
                      textAnchor="middle"
                      className={`font-mono text-xs font-bold ${
                        rail.active
                          ? 'fill-emerald-700 dark:fill-emerald-300'
                          : 'fill-slate-400 dark:fill-slate-500'
                      }`}
                    >
                      {formatVal(rail.active)}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* Gates Layer */}
            <g>
              {layout.gates.map((g) =>
                renderGateShape(g, Boolean(activeNodeValues[g.node.id]))
              )}
            </g>

            {/* Output Terminal */}
            <g
              transform={`translate(${layout.outputX}, ${layout.rootPos.outY - 16})`}
              onMouseEnter={() =>
                setHoveredInfo({
                  label: ast.label,
                  value: layout.rootActive,
                  kind: 'Output Terminal',
                })
              }
              onMouseLeave={() => setHoveredInfo(null)}
              className="cursor-default"
            >
              <rect
                width="68"
                height="32"
                rx="6"
                strokeWidth="2"
                className={`transition-colors duration-150 ${
                  layout.rootActive
                    ? 'fill-emerald-600 stroke-emerald-700 dark:fill-emerald-500 dark:stroke-emerald-400'
                    : 'fill-slate-100 stroke-slate-400 dark:fill-slate-800 dark:stroke-slate-600'
                }`}
              />
              <text
                x="22"
                y="20"
                textAnchor="middle"
                className={`font-mono text-[11px] font-bold tracking-wider ${
                  layout.rootActive
                    ? 'fill-white dark:fill-slate-950'
                    : 'fill-slate-600 dark:fill-slate-300'
                }`}
              >
                OUT
              </text>
              <text
                x="52"
                y="20"
                textAnchor="middle"
                className={`font-mono text-xs font-bold ${
                  layout.rootActive
                    ? 'fill-white dark:fill-slate-950'
                    : 'fill-slate-700 dark:fill-slate-200'
                }`}
              >
                {formatVal(layout.rootActive)}
              </text>
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
};
