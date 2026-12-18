import React from 'react';
import { ParseSuccess } from '../lib/booleanEngine';
import { ValueFormat } from '../lib/exporters';

interface TruthTableProps {
  parsed: ParseSuccess;
  showIntermediate: boolean;
  valueFormat: ValueFormat;
  selectedRowIndex: number | null;
  onSelectRow: (rowIndex: number) => void;
}

export const TruthTable: React.FC<TruthTableProps> = ({
  parsed,
  showIntermediate,
  valueFormat,
  selectedRowIndex,
  onSelectRow,
}) => {
  const { variables, intermediateColumns, outputColumn, rows } = parsed;
  const visibleIntermediates = showIntermediate ? intermediateColumns : [];

  const formatBool = (val: boolean) =>
    valueFormat === 'FT' ? (val ? 'T' : 'F') : val ? '1' : '0';

  const renderBadge = (val: boolean, isFinalOutput: boolean) => {
    const label = formatBool(val);
    if (val) {
      return (
        <span
          className={`inline-flex items-center justify-center min-w-[1.75rem] h-6 px-1.5 rounded font-mono text-xs font-semibold tabular-nums ${
            isFinalOutput
              ? 'bg-emerald-500/20 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-300 ring-1 ring-emerald-500/40'
              : 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 ring-1 ring-emerald-500/25'
          }`}
        >
          {label}
        </span>
      );
    }

    return (
      <span
        className={`inline-flex items-center justify-center min-w-[1.75rem] h-6 px-1.5 rounded font-mono text-xs font-medium tabular-nums ${
          isFinalOutput
            ? 'bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300 ring-1 ring-rose-500/25'
            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 ring-1 ring-slate-200 dark:ring-slate-700/80'
        }`}
      >
        {label}
      </span>
    );
  };

  return (
    <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80">
        <div className="flex items-center gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Truth Table
          </h2>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            ·
          </span>
          <span className="text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
            {rows.length} {rows.length === 1 ? 'row' : 'rows'} (2^{variables.length})
          </span>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Click any row to highlight active wires in the circuit diagram
        </span>
      </div>

      <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 z-10 shadow-[0_1px_0_0_rgba(226,232,240,1)] dark:shadow-[0_1px_0_0_rgba(30,41,59,1)]">
            <tr>
              {/* Row Index Header */}
              <th
                scope="col"
                className="w-14 px-3 py-2.5 text-center font-mono text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/95 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap"
              >
                m
              </th>

              {/* Input Variable Headers */}
              {variables.map((v, idx) => {
                const isLastInput = idx === variables.length - 1;
                return (
                  <th
                    key={v}
                    scope="col"
                    className={`px-4 py-2.5 text-center font-mono text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800/95 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap ${
                      isLastInput
                        ? 'border-r-2 border-r-slate-300 dark:border-r-slate-600'
                        : ''
                    }`}
                  >
                    {v}
                  </th>
                );
              })}

              {/* Intermediate Sub-expression Headers */}
              {visibleIntermediates.map((col) => (
                <th
                  key={col.id}
                  scope="col"
                  className="px-4 py-2.5 text-center font-mono text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap"
                >
                  {col.label}
                </th>
              ))}

              {/* Final Output Header */}
              <th
                scope="col"
                className="px-4 py-2.5 text-center font-mono text-xs font-bold text-slate-950 dark:text-white bg-emerald-50/70 dark:bg-emerald-950/40 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap"
              >
                {outputColumn.label}
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {rows.map((row) => {
              const isSelected = selectedRowIndex === row.index;
              return (
                <tr
                  key={row.index}
                  onClick={() => onSelectRow(row.index)}
                  className={`cursor-pointer transition-colors duration-100 ${
                    isSelected
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/35'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                  aria-selected={isSelected}
                >
                  {/* Minterm Index */}
                  <td className="px-3 py-2 text-center font-mono text-xs text-slate-400 dark:text-slate-500 tabular-nums bg-slate-50/50 dark:bg-slate-900/40">
                    {row.index}
                  </td>

                  {/* Input Variables */}
                  {variables.map((v, idx) => {
                    const isLastInput = idx === variables.length - 1;
                    return (
                      <td
                        key={v}
                        className={`px-4 py-2 text-center bg-slate-50/40 dark:bg-slate-800/20 ${
                          isLastInput
                            ? 'border-r-2 border-r-slate-300 dark:border-r-slate-700'
                            : ''
                        }`}
                      >
                        {renderBadge(row.inputs[v], false)}
                      </td>
                    );
                  })}

                  {/* Intermediate Columns */}
                  {visibleIntermediates.map((col, colIdx) => (
                    <td key={col.id} className="px-4 py-2 text-center">
                      {renderBadge(row.intermediates[colIdx], false)}
                    </td>
                  ))}

                  {/* Final Output Column */}
                  <td className="px-4 py-2 text-center bg-emerald-50/25 dark:bg-emerald-950/15">
                    {renderBadge(row.output, true)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
