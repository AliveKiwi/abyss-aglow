# Abyss Aglow

This practice game currently has a browser shell and a local Node server.
The browser tab shows **Abyss Aglow**. The game area is still blank.

## Set up

Use Node.js 26 with npm. The project was tested with Node.js 26.13.0 and
npm 11.20.0. Run these commands from the repository root after cloning.
No studio files or separate assets are required.

```sh
npm ci
npm run check
```

## Before each commit

Run `npm run check`. It runs the boot test, the Vitest suite (including
import boundaries), strict TypeScript checks for the client, server and
tools, then the Vite production build. It stops at the first failed step.
The HTTP test uses a temporary loopback port. Both development servers
can stay stopped.

## Run locally

Start the API in one terminal.

```sh
npm run server
```

Start Vite in a second terminal.

```sh
npm run dev
```

Open the local URL printed by Vite, usually <http://localhost:5173/>.
Append `/api/health` to the origin to check the connection to the API.
You should see `{"ok":true}`. The API itself listens on
<http://127.0.0.1:3000/health>.

Press Ctrl+C in each terminal to stop the servers.
