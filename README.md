# manya-landing

TinaCMS implementado
Lo que se hizo
34 archivos creados/modificados:


tina/config.js              ← Schema completo de 9 colecciones
lib/content.js              ← Capa de datos (JSON directo, swappable a TinaCloud)
content/
├── hero.json               ← Hero: textos, stats, CTAs
├── contact.json            ← Sección contacto: trust items, objetivos
├── services/               ← 6 servicios (home grid)
├── testimonials/           ← 4 testimonios
├── pain-cards/             ← 6 pain cards
├── results/                ← 4 resultados
├── tech-cards/             ← 6 tech cards
├── sistema-cards/          ← 6 sistema cards
└── proceso-steps/          ← 4 pasos del proceso
.env.example                ← Variables para TinaCloud
Componentes actualizados para recibir datos como props (sin contenido hardcodeado): Hero, PainSection, ResultsSection, TestimonialsSection, TechGrid, TechSection, SistemaSection, ContactSection, ProcesoSection.

### Cómo usar ahora (modo local)

npm run dev
Luego abrir: http://localhost:3000/admin/index.html

El admin te dejará editar cualquier colección. Al guardar, TinaCMS escribe el JSON directamente en content/, que es lo que leen los componentes.

## Contact form → Make → Kommo

Component: `components/ContactSection.jsx` (used on `/marketing-de-performance`).

### Flow

1. **Step 1 – Tus datos:** name, WhatsApp, email, company. Pushes `form_step1_complete` to the dataLayer.
2. **Step 2 – Tu proyecto:** monthly ad spend, objective, terms, Bitácora opt-in.
3. **Submit:** POSTs the payload below to the Make webhook (scenario *Manya_Go_Kommo [Leads Whatsapp - Landing Marketing]*).
   - Every lead, whatever the budget, opens WhatsApp and pushes `whatsapp_form_submit` (Ads conversion).
   - The Kommo Salesbot can only message contacts who wrote first, so the lead must send that WhatsApp message for the bot to reply.

### Webhook payload

| Field | Type | Notes |
|---|---|---|
| `nombre` | string | First and last name required |
| `whatsapp` | string | `+51` + 9 digits starting with 9 |
| `email` | string | |
| `emailCorporativo` | boolean | `false` for free providers (gmail, hotmail, outlook, yahoo, live, icloud, msn) |
| `empresa` | string | Junk values ("no tengo", "independiente", "-", …) are rejected client-side |
| `presupuesto` | string | One of the exact values below |
| `segmento` | `"calificado"` | Always `"calificado"`; kept so existing Make filters keep passing |
| `objetivo` | string | One of the options in `content/contact.json`; must match the Kommo Salesbot conditions exactly |
| `sitioWeb` | string? | Only for the ecommerce objective |
| `bitacora` | boolean | Newsletter opt-in |
| `timestamp` | ISO string | |
| `utm_source`, `utm_medium`, `utm_campaign`, `utm_term`, `utm_content` | string | Last non-direct touch (30 days), see below |
| `gclid`, `gbraid`, `wbraid`, `fbclid`, `ttclid` | string | Ad click IDs from the landing URL, kept 90 days (last click); `""` when none |
| `fbc`, `fbp`, `ttp` | string | Meta / TikTok pixel cookies (`_fbc`, `_fbp`, `_ttp`); `fbc` is built from `fbclid` when the cookie is missing |
| `page_url` | string | Page the form was sent from (without `#…`); tells the `/[slug]` landings apart |
| `referrer` | string | Origin and path of the page that sent the visitor (no query), `android-app://<package>`, or `""` |

### How `utm_source` / `utm_medium` are set (`lib/utm.js`)

Also used by `/mapa-de-fugas` (A and B), inside its `utms` object. Source and medium are lowercased.

| Landing | `utm_source` / `utm_medium` |
|---|---|
| URL with `utm_*` | As tagged; a missing source/medium is filled by the rows below |
| `gclid`, `gbraid` or `wbraid` | `google` / `cpc` |
| `ttclid` | `tiktok` / `paid_social` |
| `fbclid` without UTMs | `facebook` or `instagram` / `social`: Meta adds `fbclid` to organic clicks too, so **Meta ads need UTMs in their URL parameters to count as paid** |
| Referrer from a search engine | `google`, `bing`, `yahoo`, `duckduckgo`… / `organic` |
| Referrer from a social network | `facebook`, `instagram`, `linkedin`, `x`, `tiktok`, `youtube`… / `social` |
| Gmail Android app | `gmail` / `email` |
| Any other site | its domain (e.g. `clutch.co`) / `referral` |
| No referrer, or one from this site | the stored touch if any, else `(direct)` / `(none)` |

Every non-direct landing is stored for 30 days and replaces the previous one (as in GA4): an ad visit followed
by a Google search is attributed to `google / organic`; followed by a direct visit, it stays with the ad. The
referrer is read only on the first page of a visit: after in-site navigation `document.referrer` still names
the original site.

### `presupuesto` values (exact strings)

The separator is an **en dash `–` (U+2013)**, not a hyphen `-`. Make filters and Kommo field options must match byte for byte.

- `Menos de US$500`
- `US$500 – US$1,500`
- `US$1,500 – US$3,000`
- `US$3,000 – US$9,000`
- `Más de US$9,000`

### Testing locally

Local submissions hit the **production** webhook and fire real GTM tags. Use obvious test data (e.g. "Manya Prueba") and delete it from Kommo, Sheets, Brevo and Bitácora afterwards.

### Cómo migrar a TinaCloud cuando sea necesario

Crear cuenta en app.tina.io y conectar el repositorio GitHub
Copiar .env.example → .env.local y rellenar los dos tokens
En lib/content.js hay comentarios que muestran exactamente cómo reemplazar cada función con el client de TinaCloud — es un cambio de ~5 líneas por función