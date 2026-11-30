import { PE, MX, CL, CO, AR, EC, ES, US } from 'country-flag-icons/react/3x2'

// Only the countries the business asked for (named imports keep the bundle to these 8 flags).
export const COUNTRIES = [
  { code: 'PE', dial: '+51', name: 'Perú', Flag: PE },
  { code: 'MX', dial: '+52', name: 'México', Flag: MX },
  { code: 'CL', dial: '+56', name: 'Chile', Flag: CL },
  { code: 'CO', dial: '+57', name: 'Colombia', Flag: CO },
  { code: 'AR', dial: '+54', name: 'Argentina', Flag: AR },
  { code: 'EC', dial: '+593', name: 'Ecuador', Flag: EC },
  { code: 'ES', dial: '+34', name: 'España', Flag: ES },
  { code: 'US', dial: '+1', name: 'Estados Unidos', Flag: US },
]

/** SVG flag component for an ISO code, or null when not in the list. */
export const flagFor = (code) => COUNTRIES.find((c) => c.code === code)?.Flag || null
