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
		const selection = editor.selection;
		const text = document.getText();
		const position = document.offsetAt(selection.active);
		const indent = getIndent(editor);

		const result = spread(text, position, indent);
		if (!result) {
			vscode.window.showInformationMessage('No bracket pair found at cursor position');
			return;
		}

		const startPos = document.positionAt(result.startIndex);
		const endPos = document.positionAt(result.endIndex);

		editor.edit(editBuilder => {
			editBuilder.replace(new vscode.Range(startPos, endPos), result.result);
		});
	});

	const gatherCommand = vscode.commands.registerCommand('spreadGather.gather', () => {
		const editor = vscode.window.activeTextEditor;
		if (!editor) {
			return;
		}

		const document = editor.document;
		const selection = editor.selection;
		const text = document.getText();
		const position = document.offsetAt(selection.active);

		const result = gather(text, position);
		if (!result) {
			vscode.window.showInformationMessage('No bracket pair found at cursor position');
			return;
		}

		const startPos = document.positionAt(result.startIndex);
		const endPos = document.positionAt(result.endIndex);

		editor.edit(editBuilder => {
			editBuilder.replace(new vscode.Range(startPos, endPos), result.result);
		});
	});

	context.subscriptions.push(spreadCommand, gatherCommand);
}

export function deactivate() {}
