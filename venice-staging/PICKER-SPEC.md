# Picker addition spec — Venice provider entry

Goal: the Settings model picker gains a **Venice** provider entry alongside
the three Gemini models, labelled honestly. Everything below is client-side
(`src-project/`) and lands at merge time — see MERGE-NOTES.md for the full
file list and order.

## 1. `src/types.ts` — model entries gain a provider

`AVAILABLE_MODELS` entries today are `{ id, name, tag, description }` and are
all Gemini. Add an optional field so existing entries need no edits:

```ts
provider?: 'gemini' | 'venice'; // omitted = 'gemini'
```

Append ONE Venice entry:

```ts
{
  id: 'venice:auto',
  provider: 'venice',
  name: 'Venice',
  tag: 'Private / Open Models',
  description:
    "Private, uncensored-leaning open models, running on the owner's Venice balance. Web search built in; answers cost Venice credits.",
},
```

Honesty rules for this entry (do not soften them in the UI):

- The label must make clear these are **Venice's open models**, not Gemini
  and not a local model.
- The description must disclose that usage **burns the owner's Venice
  balance/credits** — no "free" or "unlimited" wording.
- `venice:auto` means "first model in the owner's live Venice catalog"
  (resolved server-side from `GET /models`; the catalog is dynamic, so no
  concrete Venice model name is baked into the client).

Optional later step (only after the key is connected and `GET /models` has
been run once): add pinned entries for specific catalog models the owner
likes, same shape — `id: 'venice:<model-id>'`, `provider: 'venice'`. The
server branch strips the `venice:` prefix and passes the rest through.

## 2. `src/App.tsx` — forward provider + web toggle

The chat POST to `/api/chat/stream` already sends `{ persona, model }`.
At merge it must also send:

```ts
provider: (AVAILABLE_MODELS.find((m) => m.id === settings.model)?.provider ?? 'gemini'),
webSearch: settings.webSearch,
```

`webSearch` already exists on `AppSettings` (the Web toggle); if the body
does not already forward it, add it — the Venice branch uses it to switch
Venice's web search / scraping / citations on, and the Gemini path may use
it for its own grounding.

No change to the stream reader: the Venice branch answers in the identical
SSE wire format (`data: {"text": ...}` frames + `[DONE]`).

## 3. `src/components/Modals/SettingsModal.tsx` — rendering

The modal renders `AVAILABLE_MODELS` generically, so the Venice entry
appears with no structural change. Optional polish at merge, only if trivial:

- Group or caption entries by provider ("Google Gemini" / "Venice") so the
  balance disclosure sits next to the Venice entry.
- Nothing else: no new settings fields, no key input anywhere in the UI.
  The API key is server-side only (Netlify env), never typed into the app.
