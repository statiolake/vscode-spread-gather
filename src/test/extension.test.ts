import * as assert from 'assert';
import * as vscode from 'vscode';

suite('Extension Test Suite', () => {
	test('Commands are registered', async () => {
		// Activate the extension first
		const ext = vscode.extensions.getExtension('undefined_publisher.vscode-spread-gather');
		if (ext && !ext.isActive) {
			await ext.activate();
		}

		const commands = await vscode.commands.getCommands(true);
		assert.ok(commands.includes('spreadGather.spread'), 'spread command should be registered');
		assert.ok(commands.includes('spreadGather.gather'), 'gather command should be registered');
	});
});
