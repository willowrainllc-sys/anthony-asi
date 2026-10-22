# Venice provider — merge notes

Everything in `venice-staging/` is **staging only**. Nothing here is wired
into the live app yet. Merge when (a) the concurrent web-tools edit of the
app has settled, and (b) an operator is ready to do the Netlify env step.
The merge is safe to land *before* the Venice key exists: without
`VENICE_API_KEY` the Venice picker entry returns a friendly "Venice isn't
connected yet" assistant message, and every other path is untouched.

## Files the merge touches

New files (copy from this folder, unchanged — both type-check clean against
the project's toolchain):

1. `functions-src/lib-venice.ts` ← `venice-staging/lib-venice.ts`
   Key access (`getVeniceKey`), dynamic model resolution from `GET /models`,
   message mapping, `venice_parameters` builder.
2. `functions-src/chat-stream-venice-branch.ts` ← `venice-staging/chat-stream-venice-branch.ts`
   `handleVeniceChat(body)` — streaming Venice branch in the app's exact
   SSE wire format, with the 401/402/not-connected behaviours.

Edits to existing files:

3. `functions-src/chat-stream.ts` — two additions only:
   - Import: `import { handleVeniceChat } from './chat-stream-venice-branch';`
   - Immediately after the request body is parsed, before the Gemini stream
     is built:
     ```ts
     if (body.provider === 'venice') {
       return handleVeniceChat(body);
     }
     ```
4. `functions-src/health.ts` — recommended one-liner so connection state is
   visible: add `hasVeniceKey: Boolean(process.env.VENICE_API_KEY),` next to
   the existing `hasApiKey`.
5. `src-project/src/types.ts` — `AVAILABLE_MODELS`: add the optional
   `provider` field + the Venice entry, exactly as specified in
   `PICKER-SPEC.md` (same folder).
6. `src-project/src/App.tsx` — the `/api/chat/stream` POST body gains
   `provider` and `webSearch` (see `PICKER-SPEC.md` §2).
7. `src-project/src/components/Modals/SettingsModal.tsx` — optional provider
   caption only (see `PICKER-SPEC.md` §3). Skip if it risks conflicts.

Nothing else changes: no edits to the deploy zip by hand (rebuild through
the normal project build so `functions-src/` changes are bundled), no new
client dependencies, no key material in any file.

## The one operator step: Netlify env var

Performed by the owner/operator at merge time — never by editing code:

1. Netlify dashboard → site **anthony-asi** → Site configuration →
   Environment variables → Add: key `VENICE_API_KEY`, value = the owner's
   Venice API key, exactly as issued (the same key the rig uses; it arrives
   via the Secure Vault flow — it is never committed to the repo, the zip,
   or chat).
2. Trigger a redeploy (or merge-deploy) so warm functions pick up the new
   variable.
3. Until this step is done, `/api/health` reports `hasVeniceKey: false` and
   the Venice picker entry serves its not-connected message. Both are
   correct pre-key states, not errors.

## Post-merge verification checklist

- [ ] `GET /api/health` → `hasApiKey` unchanged; `hasVeniceKey: true` once
      the env var is set and the site has redeployed.
- [ ] Settings → model picker shows the Venice entry with the balance
      disclosure text intact.
- [ ] Chat with Venice selected streams an answer; with the Web toggle ON,
      an answer that used search ends with a Sources list.
- [ ] Chat with a Gemini model selected still streams normally (no
      regression on the existing path or its fallback engine).
- [ ] First-call error reading, if any: 401 = key mistyped in the env var;
      402 = the owner's Venice balance is empty (top-up is the owner's call).

## Known limits to state plainly

- Venice calls burn the owner's Venice balance per token; rates vary by
  model. There is no client-side spend cap in this branch.
- Image messages are mapped to OpenAI `image_url` parts. Not every Venice
  catalog model is vision-capable; a text-only model may reject image input,
  and that upstream error surfaces as a chat error frame.
- `venice:auto` resolves to the first model in the key's `GET /models`
  catalog and is cached per warm function instance; pin a specific model
  (PICKER-SPEC §1) if the owner wants a fixed choice.
- The app persona is sent as the system message and Venice's own system
  prompt is disabled (`include_venice_system_prompt: false`), so Anthony
  Asi's voice stays in charge on this provider too.
