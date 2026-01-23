import * as vscode from 'vscode';
import { spread, gather } from './spreadGather';

function getIndent(editor: vscode.TextEditor): string {
	const options = editor.options;
	const tabSize = typeof options.tabSize === 'number' ? options.tabSize : 2;
	const insertSpaces = options.insertSpaces !== false;

	if (insertSpaces) {
		return ' '.repeat(tabSize);
	} else {
		return '\t';
	}
}

export function activate(context: vscode.ExtensionContext) {
	const spreadCommand = vscode.commands.registerCommand('spreadGather.spread', () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}

		const document = editor.document;
		const text = document.getText();
		const indent = getIndent(editor);

		// 各セレクションに対して spread 結果を計算
		const results = editor.selections
			.map(selection => {
				const position = document.offsetAt(selection.active);
				return spread(text, position, indent);
			})
			.filter((r): r is NonNullable<typeof r> => r !== null);

		if (results.length === 0) {
			vscode.window.showInformationMessage('No bracket pair found at cursor position');
			return;
		}

		// 重複する括弧ペアを排除（startIndex が同じものは1つだけ）
		const uniqueResults = results.filter((r, i, arr) =>
			arr.findIndex(x => x.startIndex === r.startIndex) === i
		);

		editor.edit(editBuilder => {
			for (const result of uniqueResults) {
				const startPos = document.positionAt(result.startIndex);
				const endPos = document.positionAt(result.endIndex);
				editBuilder.replace(new vscode.Range(startPos, endPos), result.result);
			}
		});
	});

	const gatherCommand = vscode.commands.registerCommand('spreadGather.gather', () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}

		const document = editor.document;
		const text = document.getText();

		// 各セレクションに対して gather 結果を計算
		const results = editor.selections
			.map(selection => {
				const position = document.offsetAt(selection.active);
				return gather(text, position);
			})
			.filter((r): r is NonNullable<typeof r> => r !== null);

		if (results.length === 0) {
			vscode.window.showInformationMessage('No bracket pair found at cursor position');
			return;
		}

		// 重複する括弧ペアを排除（startIndex が同じものは1つだけ）
		const uniqueResults = results.filter((r, i, arr) =>
			arr.findIndex(x => x.startIndex === r.startIndex) === i
		);

		editor.edit(editBuilder => {
			for (const result of uniqueResults) {
				const startPos = document.positionAt(result.startIndex);
				const endPos = document.positionAt(result.endIndex);
				editBuilder.replace(new vscode.Range(startPos, endPos), result.result);
			}
		});
	});

	context.subscriptions.push(spreadCommand, gatherCommand);
}

export function deactivate() {}
