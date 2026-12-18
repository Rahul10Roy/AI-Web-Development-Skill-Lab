import React, { useState } from 'react';
import { CanonicalForms } from '../lib/booleanEngine';
import { Check, Copy } from 'lucide-react';

interface CanonicalFormsPanelProps {
  canonical: CanonicalForms;
}

export const CanonicalFormsPanel: React.FC<CanonicalFormsPanelProps> = ({
  canonical,
}) => {
  const [copiedField, setCopiedField] = useState<'sop' | 'pos' | null>(null);

  const handleCopy = async (text: string, field: 'sop' | 'pos') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Fallback ignored if clipboard denied
    }
  };

  return (
    <section
      id="canonical-forms"
      className="grid grid-cols-1 lg:grid-cols-2 gap-4"
    >
      {/* Sum of Products (SOP) */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Sum of Products (SOP / Minterms)
            </h3>
            <p className="mt-0.5 text-xs font-mono text-emerald-700 dark:text-emerald-400">
              {canonical.mintermNotation}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(canonical.sopExpression, 'sop')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedField === 'sop' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy SOP</span>
              </>
            )}
          </button>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 font-mono text-xs sm:text-sm text-slate-800 dark:text-slate-200 break-words leading-relaxed max-h-36 overflow-y-auto">
          {canonical.sopExpression}
        </div>
      </div>

      {/* Product of Sums (POS) */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Product of Sums (POS / Maxterms)
            </h3>
            <p className="mt-0.5 text-xs font-mono text-slate-600 dark:text-slate-400">
              {canonical.maxtermNotation}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(canonical.posExpression, 'pos')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedField === 'pos' ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy POS</span>
              </>
            )}
          </button>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 font-mono text-xs sm:text-sm text-slate-800 dark:text-slate-200 break-words leading-relaxed max-h-36 overflow-y-auto">
          {canonical.posExpression}
        </div>
      </div>
    </section>
  );
};
