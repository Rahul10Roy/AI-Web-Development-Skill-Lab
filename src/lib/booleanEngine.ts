export type GateOp = 'NOT' | 'AND' | 'NAND' | 'OR' | 'NOR' | 'XOR' | 'XNOR';

export type AstNode =
  | {
      id: string;
      type: 'VAR';
      name: string;
      label: string;
      depth: number;
    }
  | {
      id: string;
      type: 'CONST';
      value: boolean;
      label: string;
      depth: number;
    }
  | {
      id: string;
      type: 'NOT';
      operand: AstNode;
      label: string;
      depth: number;
    }
  | {
      id: string;
      type: Exclude<GateOp, 'NOT'>;
      left: AstNode;
      right: AstNode;
      label: string;
      depth: number;
    };

export interface SubExpressionColumn {
  id: string;
  label: string;
  node: AstNode;
}

export interface TruthTableRow {
  index: number;
  binary: string;
  inputs: Record<string, boolean>;
  nodeValues: Record<string, boolean>;
  intermediates: boolean[];
  output: boolean;
}

export interface CanonicalForms {
  mintermIndices: number[];
  maxtermIndices: number[];
  mintermNotation: string;
  maxtermNotation: string;
  sopExpression: string;
  posExpression: string;
}

export interface ParseSuccess {
  ok: true;
  ast: AstNode;
  formattedExpression: string;
  variables: string[];
  exceedsVariableLimit: boolean;
  intermediateColumns: SubExpressionColumn[];
  outputColumn: SubExpressionColumn;
  rows: TruthTableRow[];
  canonical: CanonicalForms | null;
  gateCount: number;
}

export interface ParseError {
  ok: false;
  error: string;
  position?: number;
}

export type ParseResult = ParseSuccess | ParseError;

export const MAX_VARIABLES = 8;

type TokenType =
  | 'LPAREN'
  | 'RPAREN'
  | 'OP'
  | 'VAR'
  | 'CONST';

interface Token {
  type: TokenType;
  value: string;
  op?: GateOp;
  constValue?: boolean;
  start: number;
  end: number;
}

const KEYWORD_OPS: Record<string, GateOp> = {
  NOT: 'NOT',
  AND: 'AND',
  NAND: 'NAND',
  OR: 'OR',
  NOR: 'NOR',
  XOR: 'XOR',
  XNOR: 'XNOR',
};

class SyntaxValidationError extends Error {
  position?: number;
  constructor(message: string, position?: number) {
    super(message);
    this.name = 'SyntaxValidationError';
    this.position = position;
  }
}

export function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Skip whitespace
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Parentheses
    if (ch === '(') {
      tokens.push({ type: 'LPAREN', value: '(', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'RPAREN', value: ')', start: i, end: i + 1 });
      i++;
      continue;
    }

    // Multi-character symbolic operators
    if (input.slice(i, i + 2) === '&&') {
      tokens.push({ type: 'OP', value: '&&', op: 'AND', start: i, end: i + 2 });
      i += 2;
      continue;
    }
    if (input.slice(i, i + 2) === '||') {
      tokens.push({ type: 'OP', value: '||', op: 'OR', start: i, end: i + 2 });
      i += 2;
      continue;
    }

    // Single-character symbolic operators
    if (ch === '!' || ch === '~' || ch === '¬') {
      tokens.push({ type: 'OP', value: ch, op: 'NOT', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === '&' || ch === '·' || ch === '∧') {
      tokens.push({ type: 'OP', value: ch, op: 'AND', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === '|' || ch === '+' || ch === '∨') {
      tokens.push({ type: 'OP', value: ch, op: 'OR', start: i, end: i + 1 });
      i++;
      continue;
    }
    if (ch === '^' || ch === '⊕') {
      tokens.push({ type: 'OP', value: ch, op: 'XOR', start: i, end: i + 1 });
      i++;
      continue;
    }

    // Identifiers & Keywords
    if (/[A-Za-z]/.test(ch)) {
      const start = i;
      while (i < input.length && /[A-Za-z0-9_]/.test(input[i])) {
        i++;
      }
      const raw = input.slice(start, i);
      const upper = raw.toUpperCase();

      if (upper in KEYWORD_OPS) {
        tokens.push({
          type: 'OP',
          value: raw,
          op: KEYWORD_OPS[upper],
          start,
          end: i,
        });
      } else if (upper === 'TRUE') {
        tokens.push({
          type: 'CONST',
          value: raw,
          constValue: true,
          start,
          end: i,
        });
      } else if (upper === 'FALSE') {
        tokens.push({
          type: 'CONST',
          value: raw,
          constValue: false,
          start,
          end: i,
        });
      } else {
        tokens.push({
          type: 'VAR',
          value: raw,
          start,
          end: i,
        });
      }
      continue;
    }

    // Numeric constants (0 or 1)
    if (/[0-9]/.test(ch)) {
      const start = i;
      while (i < input.length && /[0-9A-Za-z_]/.test(input[i])) {
        i++;
      }
      const raw = input.slice(start, i);
      if (raw === '0') {
        tokens.push({ type: 'CONST', value: '0', constValue: false, start, end: i });
      } else if (raw === '1') {
        tokens.push({ type: 'CONST', value: '1', constValue: true, start, end: i });
      } else {
        throw new SyntaxValidationError(
          `Invalid token '${raw}' at position ${start + 1}. Variables must start with a letter, and only Boolean constants 0 or 1 are supported.`,
          start
        );
      }
      continue;
    }

    throw new SyntaxValidationError(
      `Unrecognized symbol '${ch}' at position ${i + 1}. Supported symbols: !, ~, ¬, &, &&, ·, ∧, |, ||, +, ∨, ^, ⊕, (, ).`,
      i
    );
  }

  return tokens;
}

function getPrecedence(node: AstNode): number {
  switch (node.type) {
    case 'OR':
    case 'NOR':
      return 1;
    case 'XOR':
    case 'XNOR':
      return 2;
    case 'AND':
    case 'NAND':
      return 3;
    case 'NOT':
      return 4;
    case 'VAR':
    case 'CONST':
      return 5;
  }
}

function getOpPrecedence(op: GateOp): number {
  switch (op) {
    case 'OR':
    case 'NOR':
      return 1;
    case 'XOR':
    case 'XNOR':
      return 2;
    case 'AND':
    case 'NAND':
      return 3;
    case 'NOT':
      return 4;
  }
}

function isNonAssociative(op: GateOp): boolean {
  return op === 'NAND' || op === 'NOR' || op === 'XNOR';
}

function formatBinaryLabel(
  op: Exclude<GateOp, 'NOT'>,
  left: AstNode,
  right: AstNode
): string {
  const opPrec = getOpPrecedence(op);
  const leftPrec = getPrecedence(left);
  const rightPrec = getPrecedence(right);

  const wrapLeft =
    leftPrec < opPrec ||
    (leftPrec === opPrec && left.type !== op && (isNonAssociative(op) || (left.type !== 'VAR' && left.type !== 'CONST' && isNonAssociative(left.type as GateOp))));

  const wrapRight =
    rightPrec < opPrec ||
    (rightPrec === opPrec && (isNonAssociative(op) || right.type !== op));

  const leftStr = wrapLeft ? `(${left.label})` : left.label;
  const rightStr = wrapRight ? `(${right.label})` : right.label;
  return `${leftStr} ${op} ${rightStr}`;
}

function formatNotLabel(operand: AstNode): string {
  if (operand.type === 'VAR' || operand.type === 'CONST') {
    return `NOT ${operand.label}`;
  }
  return `NOT (${operand.label})`;
}

class Parser {
  private tokens: Token[];
  private pos = 0;
  private nextId = 1;

  constructor(tokens: Token[]) {
    this.tokens = tokens;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private previous(): Token | undefined {
    return this.pos > 0 ? this.tokens[this.pos - 1] : undefined;
  }

  private advance(): Token {
    return this.tokens[this.pos++];
  }

  private genId(): string {
    return `n${this.nextId++}`;
  }

  public parse(): AstNode {
    if (this.tokens.length === 0) {
      throw new SyntaxValidationError('Enter a Boolean expression to evaluate.');
    }

    const expr = this.parseOr();

    const leftover = this.peek();
    if (leftover) {
      if (leftover.type === 'RPAREN') {
        throw new SyntaxValidationError(
          `Mismatched closing parenthesis ')' at position ${leftover.start + 1} with no matching '('.`,
          leftover.start
        );
      }
      const prev = this.previous();
      throw new SyntaxValidationError(
        `Unexpected '${leftover.value}' after '${prev?.value ?? ''}' at position ${leftover.start + 1} — expected a binary operator (AND, OR, XOR, etc.).`,
        leftover.start
      );
    }

    return expr;
  }

  // Lowest binary precedence: OR / NOR
  private parseOr(): AstNode {
    let left = this.parseXor();

    while (true) {
      const tok = this.peek();
      if (tok && tok.type === 'OP' && (tok.op === 'OR' || tok.op === 'NOR')) {
        const opToken = this.advance();
        const op = opToken.op as 'OR' | 'NOR';
        const right = this.parseRightOperand(opToken, () => this.parseXor());
        left = {
          id: this.genId(),
          type: op,
          left,
          right,
          label: formatBinaryLabel(op, left, right),
          depth: Math.max(left.depth, right.depth) + 1,
        };
      } else {
        break;
      }
    }

    return left;
  }

  // Middle binary precedence: XOR / XNOR
  private parseXor(): AstNode {
    let left = this.parseAnd();

    while (true) {
      const tok = this.peek();
      if (tok && tok.type === 'OP' && (tok.op === 'XOR' || tok.op === 'XNOR')) {
        const opToken = this.advance();
        const op = opToken.op as 'XOR' | 'XNOR';
        const right = this.parseRightOperand(opToken, () => this.parseAnd());
        left = {
          id: this.genId(),
          type: op,
          left,
          right,
          label: formatBinaryLabel(op, left, right),
          depth: Math.max(left.depth, right.depth) + 1,
        };
      } else {
        break;
      }
    }

    return left;
  }

  // Highest binary precedence: AND / NAND
  private parseAnd(): AstNode {
    let left = this.parseNot();

    while (true) {
      const tok = this.peek();
      if (tok && tok.type === 'OP' && (tok.op === 'AND' || tok.op === 'NAND')) {
        const opToken = this.advance();
        const op = opToken.op as 'AND' | 'NAND';
        const right = this.parseRightOperand(opToken, () => this.parseNot());
        left = {
          id: this.genId(),
          type: op,
          left,
          right,
          label: formatBinaryLabel(op, left, right),
          depth: Math.max(left.depth, right.depth) + 1,
        };
      } else {
        break;
      }
    }

    return left;
  }

  private parseRightOperand(opToken: Token, nextRule: () => AstNode): AstNode {
    const next = this.peek();
    if (!next) {
      throw new SyntaxValidationError(
        `Trailing operator '${opToken.value}' at position ${opToken.start + 1} is missing a right-hand operand.`,
        opToken.start
      );
    }
    if (next.type === 'RPAREN') {
      throw new SyntaxValidationError(
        `Operator '${opToken.value}' at position ${opToken.start + 1} is missing an operand before ')'.`,
        next.start
      );
    }
    if (next.type === 'OP' && next.op !== 'NOT') {
      throw new SyntaxValidationError(
        `Consecutive binary operators '${opToken.value}' and '${next.value}' at position ${next.start + 1}.`,
        next.start
      );
    }
    return nextRule();
  }

  // Unary NOT
  private parseNot(): AstNode {
    const tok = this.peek();
    if (tok && tok.type === 'OP' && tok.op === 'NOT') {
      const notToken = this.advance();
      const next = this.peek();
      if (!next) {
        throw new SyntaxValidationError(
          `Trailing operator '${notToken.value}' at position ${notToken.start + 1} is missing an operand.`,
          notToken.start
        );
      }
      if (next.type === 'RPAREN') {
        throw new SyntaxValidationError(
          `Operator '${notToken.value}' at position ${notToken.start + 1} is missing an operand before ')'.`,
          next.start
        );
      }
      if (next.type === 'OP' && next.op !== 'NOT') {
        throw new SyntaxValidationError(
          `Unexpected operator '${next.value}' immediately after '${notToken.value}' at position ${next.start + 1}.`,
          next.start
        );
      }
      const operand = this.parseNot();
      return {
        id: this.genId(),
        type: 'NOT',
        operand,
        label: formatNotLabel(operand),
        depth: operand.depth + 1,
      };
    }

    return this.parsePrimary();
  }

  // Parentheses, variables, constants
  private parsePrimary(): AstNode {
    const tok = this.peek();
    if (!tok) {
      throw new SyntaxValidationError('Unexpected end of expression.');
    }

    if (tok.type === 'LPAREN') {
      const openParen = this.advance();
      const next = this.peek();
      if (!next) {
        throw new SyntaxValidationError(
          `Unclosed '(' opened at position ${openParen.start + 1}.`,
          openParen.start
        );
      }
      if (next.type === 'RPAREN') {
        throw new SyntaxValidationError(
          `Empty parentheses '()' at position ${openParen.start + 1}.`,
          openParen.start
        );
      }

      const inner = this.parseOr();
      const close = this.peek();
      if (!close) {
        throw new SyntaxValidationError(
          `Unclosed '(' opened at position ${openParen.start + 1} — expected a matching ')'.`,
          openParen.start
        );
      }
      if (close.type !== 'RPAREN') {
        throw new SyntaxValidationError(
          `Unexpected '${close.value}' at position ${close.start + 1} — expected a binary operator or ')'.`,
          close.start
        );
      }
      this.advance();
      return inner;
    }

    if (tok.type === 'VAR') {
      this.advance();
      return {
        id: this.genId(),
        type: 'VAR',
        name: tok.value,
        label: tok.value,
        depth: 0,
      };
    }

    if (tok.type === 'CONST') {
      this.advance();
      const val = Boolean(tok.constValue);
      return {
        id: this.genId(),
        type: 'CONST',
        value: val,
        label: val ? '1' : '0',
        depth: 0,
      };
    }

    if (tok.type === 'RPAREN') {
      throw new SyntaxValidationError(
        `Unexpected closing parenthesis ')' at position ${tok.start + 1}.`,
        tok.start
      );
    }

    if (tok.type === 'OP') {
      throw new SyntaxValidationError(
        `Missing left-hand operand before operator '${tok.value}' at position ${tok.start + 1}.`,
        tok.start
      );
    }

    throw new SyntaxValidationError(
      `Unexpected token '${tok.value}' at position ${tok.start + 1}.`,
      tok.start
    );
  }
}

function collectVariables(node: AstNode, set: Set<string>): void {
  switch (node.type) {
    case 'VAR':
      set.add(node.name);
      return;
    case 'CONST':
      return;
    case 'NOT':
      collectVariables(node.operand, set);
      return;
    default:
      collectVariables(node.left, set);
      collectVariables(node.right, set);
  }
}

function countGates(node: AstNode): number {
  switch (node.type) {
    case 'VAR':
    case 'CONST':
      return 0;
    case 'NOT':
      return 1 + countGates(node.operand);
    default:
      return 1 + countGates(node.left) + countGates(node.right);
  }
}

function collectSubExpressions(
  node: AstNode,
  seenLabels: Set<string>,
  result: SubExpressionColumn[]
): void {
  if (node.type === 'VAR' || node.type === 'CONST') {
    return;
  }
  if (node.type === 'NOT') {
    collectSubExpressions(node.operand, seenLabels, result);
  } else {
    collectSubExpressions(node.left, seenLabels, result);
    collectSubExpressions(node.right, seenLabels, result);
  }

  if (!seenLabels.has(node.label)) {
    seenLabels.add(node.label);
    result.push({
      id: node.id,
      label: node.label,
      node,
    });
  }
}

export function evaluateAst(
  node: AstNode,
  inputs: Record<string, boolean>,
  nodeValues: Record<string, boolean>
): boolean {
  let result: boolean;
  switch (node.type) {
    case 'VAR':
      result = Boolean(inputs[node.name]);
      break;
    case 'CONST':
      result = node.value;
      break;
    case 'NOT':
      result = !evaluateAst(node.operand, inputs, nodeValues);
      break;
    case 'AND':
      result =
        evaluateAst(node.left, inputs, nodeValues) &&
        evaluateAst(node.right, inputs, nodeValues);
      break;
    case 'NAND':
      result = !(
        evaluateAst(node.left, inputs, nodeValues) &&
        evaluateAst(node.right, inputs, nodeValues)
      );
      break;
    case 'OR':
      result =
        evaluateAst(node.left, inputs, nodeValues) ||
        evaluateAst(node.right, inputs, nodeValues);
      break;
    case 'NOR':
      result = !(
        evaluateAst(node.left, inputs, nodeValues) ||
        evaluateAst(node.right, inputs, nodeValues)
      );
      break;
    case 'XOR':
      result =
        evaluateAst(node.left, inputs, nodeValues) !==
        evaluateAst(node.right, inputs, nodeValues);
      break;
    case 'XNOR':
      result =
        evaluateAst(node.left, inputs, nodeValues) ===
        evaluateAst(node.right, inputs, nodeValues);
      break;
  }
  nodeValues[node.id] = result;
  return result;
}

function buildCanonicalForms(
  variables: string[],
  rows: TruthTableRow[]
): CanonicalForms | null {
  if (variables.length === 0) {
    return null;
  }

  const mintermIndices: number[] = [];
  const maxtermIndices: number[] = [];

  for (const row of rows) {
    if (row.output) {
      mintermIndices.push(row.index);
    } else {
      maxtermIndices.push(row.index);
    }
  }

  const mintermNotation =
    mintermIndices.length > 0 ? `Σm(${mintermIndices.join(', ')})` : 'Σm()';
  const maxtermNotation =
    maxtermIndices.length > 0 ? `ΠM(${maxtermIndices.join(', ')})` : 'ΠM()';

  let sopExpression: string;
  if (mintermIndices.length === 0) {
    sopExpression = '0 (Contradiction)';
  } else {
    const terms = mintermIndices.map((idx) => {
      const row = rows[idx];
      const literals = variables.map((v) => (row.inputs[v] ? v : `¬${v}`));
      return variables.length > 1 ? `(${literals.join(' · ')})` : literals[0];
    });
    sopExpression = terms.join(' + ');
  }

  let posExpression: string;
  if (maxtermIndices.length === 0) {
    posExpression = '1 (Tautology)';
  } else {
    const terms = maxtermIndices.map((idx) => {
      const row = rows[idx];
      const literals = variables.map((v) => (row.inputs[v] ? `¬${v}` : v));
      return variables.length > 1 ? `(${literals.join(' + ')})` : literals[0];
    });
    posExpression = terms.join(' · ');
  }

  return {
    mintermIndices,
    maxtermIndices,
    mintermNotation,
    maxtermNotation,
    sopExpression,
    posExpression,
  };
}

export function parseAndEvaluateBoolean(expression: string): ParseResult {
  const trimmed = expression.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'Enter a Boolean expression to evaluate.',
    };
  }

  try {
    const tokens = tokenize(trimmed);
    const parser = new Parser(tokens);
    const ast = parser.parse();

    const varSet = new Set<string>();
    collectVariables(ast, varSet);
    const variables = Array.from(varSet).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }) ||
      a.localeCompare(b)
    );

    const subCols: SubExpressionColumn[] = [];
    collectSubExpressions(ast, new Set<string>(), subCols);

    let intermediateColumns: SubExpressionColumn[] = [];
    let outputColumn: SubExpressionColumn;

    if (subCols.length === 0) {
      // Single variable or constant expression
      outputColumn = {
        id: ast.id,
        label: ast.label,
        node: ast,
      };
    } else {
      intermediateColumns = subCols.slice(0, -1);
      outputColumn = subCols[subCols.length - 1];
    }

    const exceedsVariableLimit = variables.length > MAX_VARIABLES;
    const rows: TruthTableRow[] = [];

    if (!exceedsVariableLimit) {
      const totalRows = 1 << variables.length;
      for (let i = 0; i < totalRows; i++) {
        const inputs: Record<string, boolean> = {};
        const bits: string[] = [];
        for (let vIdx = 0; vIdx < variables.length; vIdx++) {
          const bit = Boolean((i >> (variables.length - 1 - vIdx)) & 1);
          inputs[variables[vIdx]] = bit;
          bits.push(bit ? '1' : '0');
        }
        const nodeValues: Record<string, boolean> = {};
        const output = evaluateAst(ast, inputs, nodeValues);
        const intermediates = intermediateColumns.map(
          (col) => nodeValues[col.id]
        );
        rows.push({
          index: i,
          binary: bits.join(''),
          inputs,
          nodeValues,
          intermediates,
          output,
        });
      }
    }

    const canonical = !exceedsVariableLimit
      ? buildCanonicalForms(variables, rows)
      : null;

    return {
      ok: true,
      ast,
      formattedExpression: ast.label,
      variables,
      exceedsVariableLimit,
      intermediateColumns,
      outputColumn,
      rows,
      canonical,
      gateCount: countGates(ast),
    };
  } catch (err) {
    if (err instanceof SyntaxValidationError) {
      return {
        ok: false,
        error: err.message,
        position: err.position,
      };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Invalid Boolean expression.',
    };
  }
}
