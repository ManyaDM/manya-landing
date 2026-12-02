# A/B test: /mapa-de-fugas

Short note for tracking. No analytics events were added or changed for this test.

## Routes

| URL | What it serves |
| --- | --- |
| `/mapa-de-fugas` | Variant A (`app/mapa-de-fugas/MapaDeFugas.jsx`). With the test on, half the visitors get B here (same URL). |
| `/mapa-de-fugas/b` | Variant B (`app/mapa-de-fugas/b/`), always reachable directly. `noindex`, canonical and `og:url` point to `https://go.manya.pe/mapa-de-fugas`. |
| `/mapa-de-fugas/lab` | Untouched; never part of the split. |

## Switch and assignment (`middleware.js`)

- Env `AB_MAPA_ENABLED`. Anything other than the string `true` means off: the middleware passes every request through and everyone gets A, as before. It is read at runtime (a Railway variable change plus a restart is enough; verified with `next start`).
- Cookie `ab_mapa` = `a` | `b`, 30 days, `Path=/`, `SameSite=Lax`. Missing or invalid cookie → 50/50 random assignment.
- B is a rewrite (no redirect): the address bar stays `/mapa-de-fugas`.
- QA: `?variant=a` or `?variant=b` forces that variant and overwrites the cookie.
- While on, `/mapa-de-fugas` answers `Cache-Control: private, no-store` (one URL, two pages: Cloudflare must not cache it).
- In GTM, `page_path` is `/mapa-de-fugas` for both variants. Read the variant from the `ab_mapa` cookie (1st-party cookie variable) or from the lead's `variant`.

## What reaches Make

Both variants post to the same endpoints (`/api/agenda/lead`, `/api/agenda/book`) and Make receives the same event types (`mapa_de_fugas_lead`, `mapa_de_fugas_booking`).

- `lead.variant`: `'A'` or `'B'`. It is new for A too (leads from older cached pages arrive without it: treat as A).
- B sends `lead.recorrido` with A's labels (`En reunión`, `Por chat`, `Tienda online`), `lead.etapa` (stage key the form was opened from: `medios`, `mensaje`, `pagina`, `antes`, `reunion`, `seguimiento`; absent when opened from the hero/header) and `lead.negocio` (free text "¿A qué se dedica tu empresa?", optional).
- B does **not** send: `empresa` (arrives as `''`), `ruc` (absent), `pauta` (`''`, so `lead_labels.pauta` is `''`), `fugas` (absent). `fit.level` is always `precalificado` for B because there is no investment question to qualify on.
- "Prefiero que me llamen" (B only) re-sends `mapa_de_fugas_lead` with the same `lead_id` and `event_id` plus a top-level `choice: 'llamada'`. Make should branch on `choice` so it does not create a second lead/deal. A never sends `choice`.
- The calendar event of a B booking adds `Negocio:` and `Etapa:` lines; A's description is unchanged.

## Events you may want in B (not implemented)

All in `app/mapa-de-fugas/b/variant-b.js`; B keeps everything in one closure, so a `dataLayer.push` goes right at these points:

| Event | Where |
| --- | --- |
| Form open | `route()`, branch `if (isForm)` just before `dialog.showModal()` (`intent` = stage or `null`) |
| Lead submitted OK | `form` submit handler, after `if (!res.ok) {...}` (the lead is in `lead`, id in `lead.lead_id`) |
| Lead failed | same handler, inside `if (!res.ok)` |
| Slot selected | `choiceButton(...)` callback in `renderTimes()` |
| Booking confirmed | `confirm-slot` click handler, inside `if (res.ok)` (`receipt.booking` has day, time, format) |
| Booking failed / slot taken | same handler, after `const code = errorCode(res)` |
| Callback requested | `callback` click handler, inside `if (res.ok)` |

For CAPI/Ads deduplication, A pushes `eventIds(lead_id).lead` / `.booking` from `lib/tracking.js`; B sends the same server events, so using the same ids in B's pushes keeps dedup working.

## Change in `lib/agenda`

`validateLead` (`lib/agenda/validation.js`) accepts `variant: 'A' | 'B'`. Only `'B'` makes `empresa` optional (still validated if sent) and forwards `negocio` / `etapa`. A lead with no variant, `'A'` or anything else is validated exactly as before. `cleanChoice` only lets `choice: 'llamada'` through for variant B leads. Tests: `tests/agenda/variant.test.mjs`.
