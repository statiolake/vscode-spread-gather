export interface BracketPair {
  open: string;
  close: string;
  openIndex: number;
  closeIndex: number;
}

const BRACKET_PAIRS: { [key: string]: string } = {
  '{': '}',
  '[': ']',
  '(': ')',
};

const CLOSE_TO_OPEN: { [key: string]: string } = {
  '}': '{',
  ']': '[',
  ')': '(',
};

/**
 * Find the innermost bracket pair containing the given position.
 *
 * Rules (matching VS Code bracket pair highlight - RIGHT side priority):
 * 1. If RIGHT side is a bracket [{(])}, target that group
 * 2. Else if LEFT side is a bracket [{(])}, target that group
 * 3. Else target enclosing group
 */
export function findInnermostBracket(text: string, position: number): BracketPair | null {
  const charAtPos = position < text.length ? text[position] : undefined;
  const charBeforePos = position > 0 ? text[position - 1] : undefined;

  // Rule 1: Check RIGHT side first (priority)
  if (charAtPos) {
    // Right side is opening bracket [{(
    if (BRACKET_PAIRS[charAtPos]) {
      const open = charAtPos;
      const close = BRACKET_PAIRS[open];
      const pair = findMatchingBracketsFromOpen(text, position, open, close);
      if (pair) {
        return pair;
      }
    }
    // Right side is closing bracket ]})
    if (CLOSE_TO_OPEN[charAtPos]) {
      const close = charAtPos;
      const open = CLOSE_TO_OPEN[close];
      const pair = findMatchingBracketsFromClose(text, position, open, close);
      if (pair) {
        return pair;
      }
    }
  }

  // Rule 2: Check LEFT side
  if (charBeforePos) {
    // Left side is opening bracket [{(
    if (BRACKET_PAIRS[charBeforePos]) {
      const open = charBeforePos;
      const close = BRACKET_PAIRS[open];
      const pair = findMatchingBracketsFromOpen(text, position - 1, open, close);
      if (pair) {
        return pair;
      }
    }
    // Left side is closing bracket ]})
    if (CLOSE_TO_OPEN[charBeforePos]) {
      const close = charBeforePos;
      const open = CLOSE_TO_OPEN[close];
      const pair = findMatchingBracketsFromClose(text, position - 1, open, close);
      if (pair) {
        return pair;
      }
    }
  }

  // Rule 3: Cursor is inside - find innermost enclosing bracket
  let bestPair: BracketPair | null = null;
  for (const [open, close] of Object.entries(BRACKET_PAIRS)) {
    const pair = findMatchingBrackets(text, position, open, close);
    if (pair) {
      if (!bestPair || (pair.openIndex > bestPair.openIndex)) {
        bestPair = pair;
      }
    }
  }

  return bestPair;
}

/**
 * Find bracket pair starting from a known closing bracket position.
 * Used when cursor is right after a closing bracket.
 */
function findMatchingBracketsFromClose(
  text: string,
  closeIndex: number,
  open: string,
  close: string
): BracketPair | null {
  // Find the matching opening bracket
  let depth = 0;
  for (let i = closeIndex; i >= 0; i--) {
    const char = text[i];
    if (char === close) {
      depth++;
    } else if (char === open) {
      depth--;
      if (depth === 0) {
        return { open, close, openIndex: i, closeIndex };
      }
    }
  }
  return null;
}

/**
 * Find bracket pair starting from a known opening bracket position.
 * Used when cursor is at left of an opening bracket.
 */
function findMatchingBracketsFromOpen(
  text: string,
  openIndex: number,
  open: string,
  close: string
): BracketPair | null {
  // Find the matching closing bracket
  let depth = 0;
  for (let i = openIndex; i < text.length; i++) {
    const char = text[i];
    if (char === open) {
      depth++;
    } else if (char === close) {
      depth--;
      if (depth === 0) {
        return { open, close, openIndex, closeIndex: i };
      }
    }
  }
  return null;
}

/**
 * Find bracket pair containing the given position (cursor inside).
 */
function findMatchingBrackets(
  text: string,
  position: number,
  open: string,
  close: string
): BracketPair | null {
  // Find opening bracket to the left
  let openIndex = -1;
  let depth = 0;

  for (let i = position - 1; i >= 0; i--) {
    const char = text[i];
    if (char === close) {
      depth++;
    } else if (char === open) {
      if (depth === 0) {
        openIndex = i;
        break;
      }
      depth--;
    }
  }

  if (openIndex === -1) {
    return null;
  }

  // Find matching closing bracket
  depth = 0;
  for (let i = openIndex; i < text.length; i++) {
    const char = text[i];
    if (char === open) {
      depth++;
    } else if (char === close) {
      depth--;
      if (depth === 0) {
        return { open, close, openIndex, closeIndex: i };
      }
    }
  }

  return null;
}

/**
 * Parse elements from content, respecting nested brackets and strings.
 */
export function parseElements(content: string): string[] {
  const elements: string[] = [];
  let current = '';
  let depth = 0;
  let inString: string | null = null;
  let escape = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];

    if (escape) {
      current += char;
      escape = false;
      continue;
    }

    if (char === '\\' && inString) {
      current += char;
      escape = true;
      continue;
    }

    if ((char === '"' || char === "'" || char === '`') && !inString) {
      inString = char;
      current += char;
      continue;
    }

    if (char === inString) {
      inString = null;
      current += char;
      continue;
    }

    if (inString) {
      current += char;
      continue;
    }

    if (char === '{' || char === '[' || char === '(') {
      depth++;
      current += char;
      continue;
    }

    if (char === '}' || char === ']' || char === ')') {
      depth--;
      current += char;
      continue;
    }

    if (char === ',' && depth === 0) {
      elements.push(current.trim());
      current = '';
      continue;
    }

    current += char;
  }

  if (current.trim()) {
    elements.push(current.trim());
  }

  return elements;
}

/**
 * Spread: Convert single-line bracket content to multi-line.
 * {a, b, c} -> {\n  a,\n  b,\n  c\n}
 */
export function spread(text: string, position: number, indent: string): { result: string; startIndex: number; endIndex: number } | null {
  const pair = findInnermostBracket(text, position);
  if (!pair) {
    return null;
  }

  const content = text.slice(pair.openIndex + 1, pair.closeIndex);
  const elements = parseElements(content);

  if (elements.length === 0) {
    return null;
  }

  // Get the indentation of the line containing the opening bracket
  let lineStart = pair.openIndex;
  while (lineStart > 0 && text[lineStart - 1] !== '\n') {
    lineStart--;
  }
  const linePrefix = text.slice(lineStart, pair.openIndex);
  const baseIndent = linePrefix.match(/^(\s*)/)?.[1] ?? '';

  const newContent = elements
    .map((el, i) => `${baseIndent}${indent}${el}${i < elements.length - 1 ? ',' : ''}`)
    .join('\n');

  const result = `${pair.open}\n${newContent}\n${baseIndent}${pair.close}`;

  return {
    result,
    startIndex: pair.openIndex,
    endIndex: pair.closeIndex + 1,
  };
}

/**
 * Gather: Convert multi-line bracket content to single-line, recursively.
 * {\n  a,\n  b,\n  c\n} -> {a, b, c}
 */
export function gather(text: string, position: number): { result: string; startIndex: number; endIndex: number } | null {
  const pair = findInnermostBracket(text, position);
  if (!pair) {
    return null;
  }

  const content = text.slice(pair.openIndex + 1, pair.closeIndex);

  // Recursively gather nested content
  const gatheredContent = gatherRecursive(content);

  // Clean up: remove newlines, collapse multiple spaces
  const singleLine = gatheredContent
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length > 0)
    .join(' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ', ')
    .trim();

  const result = `${pair.open}${singleLine}${pair.close}`;

  return {
    result,
    startIndex: pair.openIndex,
    endIndex: pair.closeIndex + 1,
  };
}

function gatherRecursive(text: string): string {
  let result = text;
  let changed = true;

  while (changed) {
    changed = false;
    // Find any multi-line bracket content and flatten it
    for (let i = 0; i < result.length; i++) {
      const char = result[i];
      if (char === '{' || char === '[' || char === '(') {
        const pair = findMatchingBracketsFromOpen(result, i, char, BRACKET_PAIRS[char]);
        if (pair) {
          const innerContent = result.slice(pair.openIndex + 1, pair.closeIndex);
          if (innerContent.includes('\n')) {
            const gatheredInner = gatherRecursive(innerContent);
            const singleLineInner = gatheredInner
              .split('\n')
              .map(line => line.trim())
              .filter(line => line.length > 0)
              .join(' ')
              .replace(/\s+/g, ' ')
              .replace(/\s*,\s*/g, ', ')
              .trim();
            const replacement = `${pair.open}${singleLineInner}${pair.close}`;
            result = result.slice(0, pair.openIndex) + replacement + result.slice(pair.closeIndex + 1);
            changed = true;
            break;
          }
        }
      }
    }
  }

  return result;
}
