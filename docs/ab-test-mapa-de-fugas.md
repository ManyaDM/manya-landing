# A/B test: /mapa-de-fugas

Short note for tracking. Both variants push the same `mdf_*` dataLayer events, each tagged with
`ab_variant`, plus one event added for this test: `mdf_ab_conversion` (see "dataLayer events" below).

## Routes

| URL | What it serves |
| --- | --- |
| `/mapa-de-fugas` | Variant A (`app/mapa-de-fugas/MapaDeFugas.jsx`). With the test on, half the visitors get B here (same URL). |
| `/mapa-de-fugas/b` | Variant B (`app/mapa-de-fugas/b/`), always reachable directly. Canonical and `og:url` point to `https://go.manya.pe/mapa-de-fugas`. **Not** `noindex`: the middleware serves B at `/mapa-de-fugas` to crawlers too, so a `noindex` would reach the real URL. A declares the same canonical. |
| `/mapa-de-fugas/lab` | Untouched; never part of the split. |

## Switch and assignment (`middleware.js`)

- Env `AB_MAPA_ENABLED`. Anything other than the string `true` means off: the middleware passes every request through and everyone gets A, as before. It is read at runtime (a Railway variable change plus a restart is enough; verified with `next start`).
- Cookie `ab_mapa` = `a` | `b`, 30 days, `Path=/`, `SameSite=Lax`. Missing or invalid cookie → 50/50 random assignment.
- B is a rewrite (no redirect): the address bar stays `/mapa-de-fugas`.
- QA: `?variant=a` or `?variant=b` forces that variant and overwrites the cookie.
- While on, `/mapa-de-fugas` answers `Cache-Control: private, no-store` (one URL, two pages: Cloudflare must not cache it).
- In GTM, `page_path` is `/mapa-de-fugas` for both variants. Read the variant from the `ab_variant` key of any `mdf_*` event, from the `ab_mapa` cookie (1st-party cookie variable, e.g. for page views) or from the lead's `variant`.

## What reaches Make

Both variants post to the same endpoints (`/api/agenda/lead`, `/api/agenda/book`) and Make receives the same event types (`mapa_de_fugas_lead`, `mapa_de_fugas_booking`).

- `lead.variant`: `'A'` or `'B'`. It is new for A too (leads from older cached pages arrive without it: treat as A).
- B sends `lead.recorrido` with A's labels (`En reunión`, `Por chat`, `Tienda online`), `lead.etapa` (stage key the form was opened from: `medios`, `mensaje`, `pagina`, `antes`, `reunion`, `seguimiento`; absent when opened from the hero/header) and `lead.negocio` (free text "¿A qué se dedica tu empresa?", optional).
- B does **not** send: `empresa` (arrives as `''`), `ruc` (absent), `pauta` (`''`, so `lead_labels.pauta` is `''`), `fugas` (absent). `fit.level` is always `precalificado` for B because there is no investment question to qualify on.
- Neither variant offers a call request: the only exit after the form is booking a slot. The `/api/agenda/lead` route still accepts a top-level `choice: 'llamada'` for variant B, but no page sends it, so Make needs no branch for it.
- The calendar event of a B booking adds `Negocio:` and `Etapa:` lines; A's description is unchanged.

## dataLayer events

Both variants push through `createTracker(variant)` (`lib/mdf-analytics.js`): `{ event: 'mdf_<name>', ...data, ab_variant: 'A' | 'B' }`.
Names and fields are the same in A and B, so existing GTM triggers and tags now also fire for B.

| Event | Data | A | B |
| --- | --- | --- | --- |
| `mdf_cta_click` | `location`: `hero`, `header`, `sticky` (A only), `fuga` | yes | yes |
| `mdf_form_step` | `step`: 1 form open, 2 lead sent, 3 booked, 0 not qualified (A only) | yes | yes |
| `mdf_stage_tab_view` | `stage` (stage key; B's keys are `medios`, `mensaje`, …) | yes | yes |
| `mdf_form_qualified` | `level`, `event_id`, `user_data` (hashed) | yes | yes, `level` always `precalificado` |
| `mdf_slots_loaded` | `days`, `slots` | yes | yes |
| `mdf_slot_selected` | `date`, `time` | yes | yes |
| `mdf_booking_success` | `date`, `time`, `level`, `event_id`, `user_data` | yes | yes |
| `mdf_booking_error` | `reason` | yes | yes |
| `mdf_ab_conversion` | `conversion`: `lead` / `booking`, `level`, `event_id` | yes | yes |

`mdf_ab_conversion` is the only event added for the test: one per lead and one per booking, pushed together with
`mdf_form_qualified` / `mdf_booking_success`. In GTM: Custom Event trigger `mdf_ab_conversion` + Data Layer
Variables `ab_variant` and `conversion` → e.g. a GA4 event `ab_conversion` with both as parameters. Do not attach
ad conversion tags to it: those already fire on `mdf_form_qualified` / `mdf_booking_success`.

Both variants push the lead events only after `/api/agenda/lead` answers `{ ok: true }`; on a rejection
(`invalid_lead` with `fields`, `rate_limited`, network error or 15 s timeout in A) they show the error and push nothing.
`event_id` is `eventIds(lead_id).lead` / `.booking` (`lib/tracking.js`) in both, the same ids Make sends server side,
so CAPI/Ads deduplication keeps working.

## Change in `lib/agenda`

`validateLead` (`lib/agenda/validation.js`) accepts `variant: 'A' | 'B'`. Only `'B'` makes `empresa` optional (still validated if sent) and forwards `negocio` / `etapa`. A lead with no variant, `'A'` or anything else is validated exactly as before. `cleanChoice` only lets `choice: 'llamada'` through for variant B leads (unused since B's call-request option was removed). Tests: `tests/agenda/variant.test.mjs`.
