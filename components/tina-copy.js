import { tinaField } from 'tinacms/dist/tina-field'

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
