import * as assert from 'assert';
import * as vscode from 'vscode';

async function createTestDocument(content: string): Promise<vscode.TextEditor> {
	const doc = await vscode.workspace.openTextDocument({
		content,
		language: 'plaintext',
	});
	return vscode.window.showTextDocument(doc);
}

function setSelections(editor: vscode.TextEditor, positions: Array<{ line: number; char: number }>) {
	editor.selections = positions.map(
		pos => new vscode.Selection(pos.line, pos.char, pos.line, pos.char)
	);
}

function waitForEdit(): Promise<void> {
	return new Promise(resolve => setTimeout(resolve, 100));
}

suite('Extension Test Suite', () => {
	test('Commands are registered', async () => {
		// Activate the extension first
		const ext = vscode.extensions.getExtension('statiolake.vscode-spread-gather');
		if (ext && !ext.isActive) {
			await ext.activate();
		}

		const commands = await vscode.commands.getCommands(true);
		assert.ok(commands.includes('spreadGather.spread'), 'spread command should be registered');
		assert.ok(commands.includes('spreadGather.gather'), 'gather command should be registered');
	});

	suite('Multi-cursor support', () => {
		test('spread with single cursor', async () => {
			const editor = await createTestDocument('{a, b, c}');
			setSelections(editor, [{ line: 0, char: 1 }]);

			await vscode.commands.executeCommand('spreadGather.spread');
			await waitForEdit();

			const result = editor.document.getText();
			// VS Code デフォルトは 4 スペースインデント
			assert.strictEqual(result, '{\n    a,\n    b,\n    c\n}');
		});

		test('spread with multiple cursors on different brackets', async () => {
			const editor = await createTestDocument('{a, b} [1, 2]');
			// カーソルを { と [ の両方に配置
			setSelections(editor, [
				{ line: 0, char: 1 },  // {a, b} の中
				{ line: 0, char: 8 },  // [1, 2] の中
			]);

			await vscode.commands.executeCommand('spreadGather.spread');
			await waitForEdit();

			const result = editor.document.getText();
			// 両方の括弧が spread される（4スペースインデント）
			assert.ok(result.includes('{\n    a,\n    b\n}'), 'curly braces should be spread');
			assert.ok(result.includes('[\n    1,\n    2\n]'), 'square brackets should be spread');
		});

		test('spread with multiple cursors on same bracket', async () => {
			const editor = await createTestDocument('{a, b, c}');
			// 同じ括弧内に複数カーソル
			setSelections(editor, [
				{ line: 0, char: 1 },  // a の位置
				{ line: 0, char: 4 },  // b の位置
			]);

			await vscode.commands.executeCommand('spreadGather.spread');
			await waitForEdit();

			const result = editor.document.getText();
			// 1回だけ spread される（4スペースインデント）
			assert.strictEqual(result, '{\n    a,\n    b,\n    c\n}');
		});

		test('spread with cursor outside bracket does not fail', async () => {
			const editor = await createTestDocument('hello {a, b}');
			setSelections(editor, [
				{ line: 0, char: 0 },  // hello の位置（括弧外）
				{ line: 0, char: 7 },  // {a, b} の中
			]);

			await vscode.commands.executeCommand('spreadGather.spread');
			await waitForEdit();

			const result = editor.document.getText();
			// 括弧内のカーソルだけ処理される（4スペースインデント）
			assert.ok(result.includes('{\n    a,\n    b\n}'), 'bracket should be spread');
		});

		test('gather with multiple cursors on different brackets', async () => {
			const editor = await createTestDocument('{\n    a,\n    b\n} [\n    1,\n    2\n]');
			setSelections(editor, [
				{ line: 1, char: 4 },  // a の位置
				{ line: 4, char: 4 },  // 1 の位置
			]);

			await vscode.commands.executeCommand('spreadGather.gather');
			await waitForEdit();

			const result = editor.document.getText();
			assert.strictEqual(result, '{a, b} [1, 2]');
		});

		test('gather with multiple cursors on same bracket', async () => {
			const editor = await createTestDocument('{\n    a,\n    b,\n    c\n}');
			setSelections(editor, [
				{ line: 1, char: 4 },  // a の位置
				{ line: 2, char: 4 },  // b の位置
			]);

			await vscode.commands.executeCommand('spreadGather.gather');
			await waitForEdit();

			const result = editor.document.getText();
			assert.strictEqual(result, '{a, b, c}');
		});
	});
});
