import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileCode2,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import {
  evaluateAst,
  MAX_VARIABLES,
  parseAndEvaluateBoolean,
} from './lib/booleanEngine';
import {
  buildCsvContent,
  buildLatexTable,
  buildMarkdownTable,
  downloadCsvFile,
  ValueFormat,
} from './lib/exporters';
import { CircuitDiagram } from './components/CircuitDiagram';
import { TruthTable } from './components/TruthTable';
import { CanonicalFormsPanel } from './components/CanonicalFormsPanel';

const PRESET_EXPRESSIONS = [
  'A AND (B OR NOT C)',
  '(A XOR B) AND C',
  'NOT (A AND B) OR (B AND C)',
  '(A NAND B) XNOR C',
];

const QUICK_OPERATORS = [
  { label: 'NOT', insert: 'NOT ' },
  { label: 'AND', insert: ' AND ' },
  { label: 'OR', insert: ' OR ' },
  { label: 'XOR', insert: ' XOR ' },
  { label: 'NAND', insert: ' NAND ' },
  { label: 'NOR', insert: ' NOR ' },
  { label: 'XNOR', insert: ' XNOR ' },
  { label: '¬', insert: '¬' },
  { label: '∧', insert: ' ∧ ' },
  { label: '∨', insert: ' ∨ ' },
  { label: '⊕', insert: ' ⊕ ' },
];

export default function App() {
  const [expression, setExpression] = useState<string>('A AND (B OR NOT C)');
  const [showIntermediate, setShowIntermediate] = useState<boolean>(true);
  const [valueFormat, setValueFormat] = useState<ValueFormat>('01');
  const [selectedRowIndex, setSelectedRowIndex] = useState<number>(0);
  const [manualInputs, setManualInputs] = useState<Record<string, boolean>>({});
  const [copiedType, setCopiedType] = useState<'markdown' | 'latex' | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem('lgtb-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('lgtb-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('lgtb-theme', 'light');
    }
  }, [isDark]);

  const parsed = useMemo(
    () => parseAndEvaluateBoolean(expression),
    [expression]
  );

  // Keep selected row index within bounds when expression changes
  useEffect(() => {
    if (parsed.ok && parsed.rows.length > 0) {
      setSelectedRowIndex((prev) =>
        prev >= 0 && prev < parsed.rows.length ? prev : 0
      );
    }
  }, [parsed]);

  // Compute active simulation inputs and node values for the SVG circuit
  const simulationState = useMemo(() => {
    if (!parsed.ok) {
      return null;
    }

    if (!parsed.exceedsVariableLimit && parsed.rows.length > 0) {
      const safeIndex =
        selectedRowIndex >= 0 && selectedRowIndex < parsed.rows.length
          ? selectedRowIndex
          : 0;
      const row = parsed.rows[safeIndex];
      return {
        rowIndex: row.index,
        inputs: row.inputs,
        nodeValues: row.nodeValues,
      };
    }

    // Fallback evaluation when > 8 variables (circuit simulation still works!)
    const inputs: Record<string, boolean> = {};
    parsed.variables.forEach((v) => {
      inputs[v] = Boolean(manualInputs[v]);
    });
    const nodeValues: Record<string, boolean> = {};
    evaluateAst(parsed.ast, inputs, nodeValues);
    return {
      rowIndex: null,
      inputs,
      nodeValues,
    };
  }, [parsed, selectedRowIndex, manualInputs]);

  const handleToggleCircuitInput = (variable: string) => {
    if (!parsed.ok) return;

    if (parsed.exceedsVariableLimit) {
      setManualInputs((prev) => ({
        ...prev,
        [variable]: !prev[variable],
      }));
      return;
    }

    const varIndex = parsed.variables.indexOf(variable);
    if (varIndex === -1 || parsed.rows.length === 0) return;

    const bitPosition = parsed.variables.length - 1 - varIndex;
    const currentIndex =
      selectedRowIndex >= 0 && selectedRowIndex < parsed.rows.length
        ? selectedRowIndex
        : 0;
    const nextIndex = currentIndex ^ (1 << bitPosition);
    setSelectedRowIndex(nextIndex);
  };

  const handleInsertOperator = (snippet: string) => {
    const el = inputRef.current;
    if (!el) {
      setExpression((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? expression.length;
    const end = el.selectionEnd ?? expression.length;
    const next = expression.slice(0, start) + snippet + expression.slice(end);
    setExpression(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + snippet.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleCopyMarkdown = async () => {
    if (!parsed.ok || parsed.exceedsVariableLimit) return;
    const md = buildMarkdownTable(parsed, showIntermediate, valueFormat);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedType('markdown');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleCopyLatex = async () => {
    if (!parsed.ok || parsed.exceedsVariableLimit) return;
    const latex = buildLatexTable(parsed, showIntermediate, valueFormat);
    try {
      await navigator.clipboard.writeText(latex);
      setCopiedType('latex');
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadCsv = () => {
    if (!parsed.ok || parsed.exceedsVariableLimit) return;
    const csv = buildCsvContent(parsed, showIntermediate, valueFormat);
    const slug =
      parsed.formattedExpression
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || 'truth-table';
    downloadCsvFile(`${slug}.csv`, csv);
  };

  const canExportTable = parsed.ok && !parsed.exceedsVariableLimit;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors duration-150">
      {/* Top Bar: 3-zone contract */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#expression"
            className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            Logic Gate Truth Table Builder
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            <a
              href="#expression"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Expression
            </a>
            <a
              href="#circuit"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Circuit
            </a>
            <a
              href="#truth-table"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Truth Table
            </a>
            <a
              href="#canonical-forms"
              className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Canonical Forms
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadCsv}
              disabled={!canExportTable}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Section 1: Expression Input & Controls */}
        <section
          id="expression"
          className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                Boolean Expression Workbench
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Precedence: Parentheses &rarr; NOT &rarr; AND / NAND &rarr; XOR / XNOR &rarr; OR / NOR
              </p>
            </div>

            {parsed.ok && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                <span>
                  {parsed.variables.length}{' '}
                  {parsed.variables.length === 1 ? 'variable' : 'variables'}
                  {parsed.variables.length > 0
                    ? ` (${parsed.variables.join(', ')})`
                    : ''}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {parsed.gateCount} {parsed.gateCount === 1 ? 'gate' : 'gates'}
                </span>
                {!parsed.exceedsVariableLimit && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {parsed.rows.length}{' '}
                      {parsed.rows.length === 1 ? 'row' : 'rows'}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Monospace Expression Input */}
          <div className="space-y-2.5">
            <label htmlFor="boolean-expression-input" className="sr-only">
              Boolean algebra expression
            </label>
            <div className="relative flex items-center">
              <input
                ref={inputRef}
                id="boolean-expression-input"
                type="text"
                value={expression}
                onChange={(e) => setExpression(e.target.value)}
                placeholder="e.g. A AND (B OR NOT C)"
                spellCheck={false}
                autoComplete="off"
                className={`w-full rounded-xl border bg-slate-50 dark:bg-slate-950 px-4 py-3.5 pr-11 font-mono text-base sm:text-lg text-slate-950 dark:text-slate-50 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:ring-2 transition-colors ${
                  parsed.ok
                    ? 'border-slate-300 dark:border-slate-700 focus:border-emerald-600 focus:ring-emerald-500/20 dark:focus:border-emerald-400'
                    : 'border-rose-400 dark:border-rose-500/80 focus:border-rose-500 focus:ring-rose-500/20'
                }`}
              />
              {expression.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setExpression('');
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear expression"
                  className="absolute right-3 p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Real-time Validation Error or Variable Limit Warning */}
            {!parsed.ok && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-rose-200 dark:border-rose-900/70 bg-rose-50/80 dark:bg-rose-950/30 px-3.5 py-2.5 text-sm text-rose-800 dark:text-rose-300"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>{parsed.error}</span>
              </div>
            )}

            {parsed.ok && parsed.exceedsVariableLimit && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/30 px-3.5 py-2.5 text-sm text-amber-900 dark:text-amber-300"
              >
                <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  This expression uses {parsed.variables.length} unique variables (
                  {Math.pow(2, parsed.variables.length).toLocaleString()} rows).
                  Truth table generation is capped at {MAX_VARIABLES} variables
                  (256 rows) to keep the browser responsive. You can still inspect
                  and interact with the circuit schematic below.
                </span>
              </div>
            )}
          </div>

          {/* Presets & Quick-Insert Symbols */}
          <div className="flex flex-col gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
                Examples:
              </span>
              {PRESET_EXPRESSIONS.map((preset) => {
                const isActive = expression.trim() === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setExpression(preset)}
                    className={`px-3 py-1.5 rounded-lg font-mono text-xs transition-colors whitespace-nowrap shrink-0 border ${
                      isActive
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-emerald-600 dark:text-white dark:border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-800'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1.5">
                Insert operator:
              </span>
              {QUICK_OPERATORS.map((op) => (
                <button
                  key={op.label}
                  type="button"
                  onClick={() => handleInsertOperator(op.insert)}
                  className="px-2 py-1 rounded-md font-mono text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                >
                  {op.label}
                </button>
              ))}
              <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">
                Also supports <code className="font-mono">!</code>,{' '}
                <code className="font-mono">~</code>,{' '}
                <code className="font-mono">&amp;&amp;</code>,{' '}
                <code className="font-mono">·</code>,{' '}
                <code className="font-mono">||</code>,{' '}
                <code className="font-mono">+</code>,{' '}
                <code className="font-mono">^</code>
              </span>
            </div>
          </div>

          {/* Workspace Controls Toolbar */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              {/* Show/Hide Intermediate Columns Toggle */}
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <button
                  type="button"
                  role="switch"
                  aria-checked={showIntermediate}
                  onClick={() => setShowIntermediate((v) => !v)}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                    showIntermediate
                      ? 'bg-emerald-600 dark:bg-emerald-500'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                      showIntermediate ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                  Intermediate Steps
                </span>
              </label>

              {/* Format Toggle: 0 / 1 vs F / T */}
              <div
                className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                role="group"
                aria-label="Truth value format"
              >
                <button
                  type="button"
                  onClick={() => setValueFormat('01')}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    valueFormat === '01'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  0 / 1
                </button>
                <button
                  type="button"
                  onClick={() => setValueFormat('FT')}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    valueFormat === 'FT'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  F / T
                </button>
              </div>

              {/* Theme Toggle: Light / Dark */}
              <button
                type="button"
                onClick={() => setIsDark((d) => !d)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {isDark ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span>Light Mode</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-slate-600" />
                    <span>Dark Mode</span>
                  </>
                )}
              </button>
            </div>

            {/* Export & Copy Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyMarkdown}
                disabled={!canExportTable}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
              >
                {copiedType === 'markdown' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Copied Markdown</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy as Markdown Table</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyLatex}
                disabled={!canExportTable}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
              >
                {copiedType === 'latex' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Copied LaTeX</span>
                  </>
                ) : (
                  <>
                    <FileCode2 className="w-3.5 h-3.5" />
                    <span>Copy as LaTeX</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Section 2: Interactive SVG Logic Circuit Diagram */}
        {parsed.ok && simulationState && (
          <section id="circuit">
            <CircuitDiagram
              ast={parsed.ast}
              variables={parsed.variables}
              activeInputs={simulationState.inputs}
              activeNodeValues={simulationState.nodeValues}
              valueFormat={valueFormat}
              selectedRowIndex={simulationState.rowIndex}
              onToggleInputVariable={handleToggleCircuitInput}
            />
          </section>
        )}

        {/* Section 3: Truth Table */}
        {parsed.ok && !parsed.exceedsVariableLimit && (
          <section id="truth-table">
            <TruthTable
              parsed={parsed}
              showIntermediate={showIntermediate}
              valueFormat={valueFormat}
              selectedRowIndex={selectedRowIndex}
              onSelectRow={(idx) => setSelectedRowIndex(idx)}
            />
          </section>
        )}

        {/* Section 4: Canonical Boolean Forms (SOP & POS) */}
        {parsed.ok && !parsed.exceedsVariableLimit && parsed.canonical && (
          <CanonicalFormsPanel canonical={parsed.canonical} />
        )}
      </main>
    </div>
  );
}
