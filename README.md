# ChitChat web client

React (plain JavaScript) + Vite. Needs Node 20.19+ or 22.12+.

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

Open http://localhost:5173.

**The backend must be running** on the URL in `VITE_API_URL` (default `http://localhost:5000/api`), with Socket.IO on `VITE_SOCKET_URL`. The backend's `CLIENT_URL` must include the origin this app runs on.

Other scripts: `npm run build`, `npm run preview`, `npm run lint`.

To test two users at once, use a normal window and a private window (or two browsers). Two normal tabs share one login.

## Layout

| Folder | Contents |
|---|---|
| `src/api` | `fetch` wrapper and one function per endpoint |
| `src/socket` | Socket factory |
| `src/context` | Auth and chat providers, chat reducer |
| `src/hooks` | Socket lifecycle, debounce, auto-scroll, people search |
| `src/pages`, `src/components` | Screens and UI |

## Choices made where the spec was silent

- Chat list filter: **Everyone** shows all chats, **Contacts** shows private chats with your contacts.
- **Edit** opens Settings; the API has no way to edit or delete chats from the list.
- The three tabs also sit under the left column on desktop.
- New chat lists your contacts; typing 2+ characters also searches all users (there is no "list all users" endpoint). **Select** turns on multi-select.
- Registration returns no token, so it leads to the login screen.
- If the socket is down, text is sent over REST (guide section 6.1).
- File uploads get a 120 s limit instead of the 10 s used for text.
- Light theme only.

## Trade-offs

- The token is kept in `localStorage`, so any script injected into the page could read it. An httpOnly cookie would need backend support.
- Attachment URLs carry the token in the query string (the API's option for `<img>`), so it can appear in server logs and browser history.
- White text on the accent `#0A7CFF` is about 3.9:1, below the WCAG AA 4.5:1 for normal text. Change `--accent` to `#0071EB` to pass.
