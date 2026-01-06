import * as assert from 'assert';
import { findInnermostBracket, parseElements, spread, gather } from '../spreadGather';

suite('SpreadGather Core Tests', () => {
  suite('findInnermostBracket', () => {
    test('finds curly braces', () => {
      const text = '{a, b, c}';
      const result = findInnermostBracket(text, 3);
      assert.ok(result);
      assert.strictEqual(result.open, '{');
      assert.strictEqual(result.close, '}');
      assert.strictEqual(result.openIndex, 0);
      assert.strictEqual(result.closeIndex, 8);
    });

    test('finds square brackets', () => {
      const text = '[1, 2, 3]';
      const result = findInnermostBracket(text, 3);
      assert.ok(result);
      assert.strictEqual(result.open, '[');
      assert.strictEqual(result.close, ']');
    });

    test('finds parentheses', () => {
      const text = '(x, y, z)';
      const result = findInnermostBracket(text, 3);
      assert.ok(result);
      assert.strictEqual(result.open, '(');
      assert.strictEqual(result.close, ')');
    });

    test('finds innermost in nested brackets', () => {
      const text = '{a, [b, c], d}';
      const result = findInnermostBracket(text, 6); // cursor inside [b, c]
      assert.ok(result);
      assert.strictEqual(result.open, '[');
      assert.strictEqual(result.openIndex, 4);
    });

    test('returns null when no bracket found', () => {
      const text = 'no brackets here';
      const result = findInnermostBracket(text, 5);
      assert.strictEqual(result, null);
    });

    test('handles cursor on opening bracket', () => {
      const text = '{a, b}';
      const result = findInnermostBracket(text, 0);
      assert.ok(result);
      assert.strictEqual(result.openIndex, 0);
    });

    // Note: In VS Code, cursor is BETWEEN characters, not ON them.
    // position N means cursor is between text[N-1] and text[N]
    //
    // Rules (matching VS Code bracket pair highlight):
    // 1. If RIGHT side is a bracket [{(])}, target that group
    // 2. Else if LEFT side is a bracket [{(])}, target that group
    // 3. Else target enclosing group

    // Rule 1: RIGHT side is opening bracket -> target that group
    test('right side is opening bracket targets that group', () => {
      // |{a, b, c} -> targets {a, b, c}
      const text = '{a, b, c}';
      const result = findInnermostBracket(text, 0); // cursor at |{
      assert.ok(result);
      assert.strictEqual(result.open, '{');
      assert.strictEqual(result.openIndex, 0);
    });

    test('right side is nested opening bracket targets inner group', () => {
      // {a, |[d, e]} -> targets [d, e]
      const text = '{a, [d, e]}';
      const result = findInnermostBracket(text, 4); // cursor at |[
      assert.ok(result);
      assert.strictEqual(result.open, '[');
      assert.strictEqual(result.openIndex, 4);
    });

    // Rule 1: RIGHT side is closing bracket -> target that group
    test('right side is closing bracket targets that group', () => {
      // {a, b, c, [d, e|]} -> targets [d, e] (cursor at |])
      const text = '{a, b, c, [d, e]}';
      const result = findInnermostBracket(text, 15); // cursor at |]
      assert.ok(result);
      assert.strictEqual(result.open, '[');
      assert.strictEqual(result.openIndex, 10);
    });

    test('right side is outer closing bracket targets outer group', () => {
      // {a, b, c, [d, e]|} -> targets {...} (cursor at |})
      const text = '{a, b, c, [d, e]}';
      const result = findInnermostBracket(text, 16); // cursor at |}
      assert.ok(result);
      assert.strictEqual(result.open, '{');
      assert.strictEqual(result.openIndex, 0);
    });

    // Rule 2: LEFT side is closing bracket -> target that group
    test('left side is closing bracket targets that group', () => {
      // {a, b, c, [d, e]}| -> targets {...}
      const text = '{a, b, c, [d, e]}';
      const result = findInnermostBracket(text, 17); // cursor at }|
      assert.ok(result);
      assert.strictEqual(result.open, '{');
      assert.strictEqual(result.openIndex, 0);
    });

    test('left side is closing bracket with trailing content', () => {
      // foo {a, b, c, [d, e]}| bar -> targets {...}
      const text = 'foo {a, b, c, [d, e]} bar';
      const result = findInnermostBracket(text, 21); // cursor at }|
      assert.ok(result);
      assert.strictEqual(result.open, '{');
      assert.strictEqual(result.openIndex, 4);
    });

    test('left side is closing bracket (past end)', () => {
      // [a, b]| -> targets [...]
      const text = '[a, b]';
      const result = findInnermostBracket(text, 6); // cursor at ]|
      assert.ok(result);
      assert.strictEqual(result.open, '[');
      assert.strictEqual(result.openIndex, 0);
    });

    // Rule 3: No bracket on either side -> target enclosing group
    test('cursor inside inner brackets targets inner group', () => {
      // {a, b, c, [d, |e]} -> targets [d, e]
      const text = '{a, b, c, [d, e]}';
      const result = findInnermostBracket(text, 14); // cursor inside []
      assert.ok(result);
      assert.strictEqual(result.open, '[');
      assert.strictEqual(result.openIndex, 10);
    });

    test('cursor inside outer brackets targets outer group', () => {
      // {a, b|, c, [d, e]} -> targets {...}
      const text = '{a, b, c, [d, e]}';
      const result = findInnermostBracket(text, 5); // cursor inside {} but not near []
      assert.ok(result);
      assert.strictEqual(result.open, '{');
      assert.strictEqual(result.openIndex, 0);
    });
  });

  suite('parseElements', () => {
    test('parses simple elements', () => {
      const result = parseElements('a, b, c');
      assert.deepStrictEqual(result, ['a', 'b', 'c']);
    });

    test('handles nested brackets', () => {
      const result = parseElements('a, {b, c}, d');
      assert.deepStrictEqual(result, ['a', '{b, c}', 'd']);
    });

    test('handles strings with commas', () => {
      const result = parseElements('a, "b, c", d');
      assert.deepStrictEqual(result, ['a', '"b, c"', 'd']);
    });

    test('handles single quotes', () => {
      const result = parseElements("a, 'b, c', d");
      assert.deepStrictEqual(result, ['a', "'b, c'", 'd']);
    });

    test('handles escaped quotes', () => {
      const result = parseElements('a, "b\\"c", d');
      assert.deepStrictEqual(result, ['a', '"b\\"c"', 'd']);
    });

    test('handles empty content', () => {
      const result = parseElements('');
      assert.deepStrictEqual(result, []);
    });

    test('handles single element', () => {
      const result = parseElements('a');
      assert.deepStrictEqual(result, ['a']);
    });

    test('handles deeply nested brackets', () => {
      const result = parseElements('a, {b, [c, d]}, e');
      assert.deepStrictEqual(result, ['a', '{b, [c, d]}', 'e']);
    });
  });

  suite('spread', () => {
    test('spreads simple curly braces', () => {
      const text = '{a, b, c}';
      const result = spread(text, 3, '  ');
      assert.ok(result);
      assert.strictEqual(result.result, '{\n  a,\n  b,\n  c\n}');
    });

    test('spreads with tab indent', () => {
      const text = '{a, b, c}';
      const result = spread(text, 3, '\t');
      assert.ok(result);
      assert.strictEqual(result.result, '{\n\ta,\n\tb,\n\tc\n}');
    });

    test('spreads square brackets', () => {
      const text = '[1, 2, 3]';
      const result = spread(text, 3, '  ');
      assert.ok(result);
      assert.strictEqual(result.result, '[\n  1,\n  2,\n  3\n]');
    });

    test('spreads parentheses', () => {
      const text = 'fn(a, b, c)';
      const result = spread(text, 5, '  ');
      assert.ok(result);
      assert.strictEqual(result.result, '(\n  a,\n  b,\n  c\n)');
    });

    test('preserves nested content', () => {
      const text = '{a, {b, c}, d}';
      const result = spread(text, 3, '  ');
      assert.ok(result);
      assert.strictEqual(result.result, '{\n  a,\n  {b, c},\n  d\n}');
    });

    test('preserves base indentation', () => {
      const text = '  {a, b, c}';
      const result = spread(text, 5, '  ');
      assert.ok(result);
      assert.strictEqual(result.result, '{\n    a,\n    b,\n    c\n  }');
    });

    test('returns null for empty brackets', () => {
      const text = '{}';
      const result = spread(text, 1, '  ');
      assert.strictEqual(result, null);
    });

    test('handles JSON object', () => {
      const text = '{"name": "test", "value": 123}';
      const result = spread(text, 10, '  ');
      assert.ok(result);
      assert.strictEqual(result.result, '{\n  "name": "test",\n  "value": 123\n}');
    });

    test('handles JSON array', () => {
      const text = '[{"a": 1}, {"b": 2}]';
      // Position 10 is at the space between comma and second object, inside []
      const result = spread(text, 10, '  ');
      assert.ok(result);
      assert.strictEqual(result.result, '[\n  {"a": 1},\n  {"b": 2}\n]');
    });
  });

  suite('gather', () => {
    test('gathers simple multiline content', () => {
      const text = '{\n  a,\n  b,\n  c\n}';
      const result = gather(text, 5);
      assert.ok(result);
      assert.strictEqual(result.result, '{a, b, c}');
    });

    test('gathers square brackets', () => {
      const text = '[\n  1,\n  2,\n  3\n]';
      const result = gather(text, 5);
      assert.ok(result);
      assert.strictEqual(result.result, '[1, 2, 3]');
    });

    test('gathers parentheses', () => {
      const text = '(\n  a,\n  b,\n  c\n)';
      const result = gather(text, 5);
      assert.ok(result);
      assert.strictEqual(result.result, '(a, b, c)');
    });

    test('gathers recursively nested content', () => {
      const text = '{\n  a,\n  {\n    b,\n    c\n  },\n  d\n}';
      const result = gather(text, 5);
      assert.ok(result);
      assert.strictEqual(result.result, '{a, {b, c}, d}');
    });

    test('gathers deeply nested content', () => {
      const text = '{\n  a,\n  [\n    {\n      x,\n      y\n    },\n    z\n  ],\n  b\n}';
      const result = gather(text, 5);
      assert.ok(result);
      assert.strictEqual(result.result, '{a, [{x, y}, z], b}');
    });

    test('handles single-line content (no change except normalization)', () => {
      const text = '{a, b, c}';
      const result = gather(text, 3);
      assert.ok(result);
      assert.strictEqual(result.result, '{a, b, c}');
    });

    test('handles JSON multiline object', () => {
      const text = '{\n  "name": "test",\n  "value": 123\n}';
      const result = gather(text, 10);
      assert.ok(result);
      assert.strictEqual(result.result, '{"name": "test", "value": 123}');
    });

    test('handles nested JSON', () => {
      const text = '{\n  "items": [\n    1,\n    2\n  ]\n}';
      const result = gather(text, 10);
      assert.ok(result);
      assert.strictEqual(result.result, '{"items": [1, 2]}');
    });
  });

  suite('round-trip', () => {
    test('spread then gather returns equivalent content', () => {
      const original = '{a, b, c}';
      const spreadResult = spread(original, 3, '  ');
      assert.ok(spreadResult);

      const gatherResult = gather(spreadResult.result, 5);
      assert.ok(gatherResult);
      assert.strictEqual(gatherResult.result, original);
    });

    test('round-trip with nested content', () => {
      const original = '{a, [b, c], d}';
      const spreadResult = spread(original, 3, '  ');
      assert.ok(spreadResult);

      const gatherResult = gather(spreadResult.result, 5);
      assert.ok(gatherResult);
      assert.strictEqual(gatherResult.result, original);
    });
  });
});
