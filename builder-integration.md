# Builder.io integration notes

This workspace is now configured for the Builder.io VS Code extension.

## What was set up
- Added the Builder.io extension recommendation in .vscode/extensions.json
- Enabled Builder-related workspace settings in .vscode/settings.json
- Added a Builder config file at builder.config.json

## Next steps
1. Install the Builder.io extension from the VS Code Marketplace.
2. Open the Command Palette and run the Builder commands.
3. Sign in to your Builder.io account and connect this project.
4. Open the Builder editor and start editing content for your app.

## Notes
- This setup prepares the workspace for the extension; the actual Builder account connection still happens inside the extension UI.
- If you want, the next step can be to wire Builder content into a real screen in this app.
