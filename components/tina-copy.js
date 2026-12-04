import { tinaField } from 'tinacms/dist/tina-field'
import pageDefaults from '@/content/marketing-page.json'

// Current copy of the marketing page, used when the CMS field is missing
export const PAGE_DEFAULTS = pageDefaults

// Click-to-edit attribute; omitted when the object has no Tina metadata (static fallback)
export const tf = (obj, name, index) => tinaField(obj, name, index) || undefined

// Fills null/undefined fields from defaults so an empty CMS field never breaks the page
export function withDefaults(data, defaults) {
  const out = { ...defaults }
  if (!data) return out
  for (const key of Object.keys(defaults)) {
    if (data[key] != null) out[key] = data[key]
  }
  return out
}
