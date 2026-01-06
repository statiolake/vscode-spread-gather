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
 */
export function findInnermostBracket(text: string, position: number): BracketPair | null {
  let bestPair: BracketPair | null = null;

  // Check if cursor is on or just after any closing bracket
  const charAtPos = position < text.length ? text[position] : undefined;
  const charBeforePos = position > 0 ? text[position - 1] : undefined;
  const skipCloseType = CLOSE_TO_OPEN[charAtPos as string] ? charAtPos :
                        CLOSE_TO_OPEN[charBeforePos as string] ? charBeforePos : undefined;

  for (const [open, close] of Object.entries(BRACKET_PAIRS)) {
    // Skip this bracket type if cursor is on/after its closing bracket
    if (skipCloseType === close) {
      continue;
    }
    const pair = findMatchingBrackets(text, position, open, close);
    if (pair) {
      if (!bestPair || (pair.openIndex > bestPair.openIndex)) {
        bestPair = pair;
      }
    }
  }

  // If no pair found and we skipped a type, try finding the outer pair of that type
  if (!bestPair && skipCloseType) {
    const open = CLOSE_TO_OPEN[skipCloseType];
    const pair = findMatchingBrackets(text, position, open, skipCloseType);
    if (pair) {
      bestPair = pair;
    }
  }

  return bestPair;
}

function findMatchingBrackets(
  text: string,
  position: number,
  open: string,
  close: string
): BracketPair | null {
  // VS Code-like bracket matching behavior:
  // - If cursor is ON a closing bracket, treat it as being outside (match the outer pair)
  // - If cursor is AFTER all content (past end), look left for the nearest bracket pair
  // - If cursor is INSIDE brackets, match the innermost pair

  let searchStart = position;

  // If position is at or past end, start from last character
  if (position >= text.length) {
    searchStart = text.length - 1;
    // If last character is a closing bracket, search from before it
    if (text[searchStart] === close) {
      searchStart = searchStart - 1;
    }
  }
  // Check if we're on a closing bracket - if so, search from position - 1
  else if (text[position] === close) {
    searchStart = position - 1;
  }
  // Check if previous character is a closing bracket (cursor just after it)
  else if (position > 0 && text[position - 1] === close) {
    searchStart = position - 2;
  }

  if (searchStart < 0) {
    return null;
  }

  // Find opening bracket to the left (including searchStart)
  let openIndex = -1;
  let depth = 0;

  for (let i = searchStart; i >= 0; i--) {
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
        const pair = findMatchingBrackets(result, i, char, BRACKET_PAIRS[char]);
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
