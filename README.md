# ChatGPT ↔ Claude Bridge

A minimal Node.js web app that sends prompts to either the OpenAI API or the Anthropic Messages API.

## Important distinction

This project uses provider API keys. It does not log in to chatgpt.com or claude.ai, reuse browser cookies, or provide access to consumer subscriptions. API usage is billed separately from ChatGPT and Claude subscriptions.

## Requirements

- Node.js 20 or newer
- An OpenAI API key, an Anthropic API key, or both
- A long random app password

## Run locally

1. Run `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `APP_PASSWORD` and the provider API key(s) in `.env`.
4. Run `npm start`.
5. Open `http://localhost:3000`.

## Authentication and request flow

1. The browser sends `POST /api/chat` with the app password in the `x-app-password` header.
2. The server compares it with `APP_PASSWORD` using a constant-time comparison.
3. The server validates the provider, message, and optional history.
4. The server reads the selected provider key from environment variables and calls that provider's API.
5. The server returns the model response to the browser.

The app password is a simple shared-password gate, not a user-account system. Provider API keys remain on the server and are never sent to the browser.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port, default 3000 |
| `APP_PASSWORD` | Required shared password |
| `OPENAI_API_KEY` | OpenAI API credential |
| `ANTHROPIC_API_KEY` | Anthropic API credential |
| `OPENAI_MODEL` | Optional OpenAI model override |
| `ANTHROPIC_MODEL` | Optional Anthropic model override |

## Security

- Never commit `.env`, API keys, tokens, or cookies.
- Use HTTPS when deployed.
- Use a long, unique app password.
- Add per-user authentication, rate limiting, quotas, and monitoring before public deployment.
- Do not expose this server publicly without those protections.

## API

### `GET /api/health`

Returns whether provider keys are configured, without revealing their values.

### `POST /api/chat`

Header: `x-app-password: <APP_PASSWORD>`

Body example:

```json
{
  "provider": "openai",
  "message": "Hello"
}
```

Set provider to `openai` or `anthropic`. Optional `history` accepts up to 20 user/assistant messages.

## Provider documentation

- [OpenAI Chat Completions API](https://platform.openai.com/docs/api-reference/chat)
- [Anthropic Messages API](https://docs.anthropic.com/en/api/messages)
- [Node.js](https://nodejs.org/en/docs)
