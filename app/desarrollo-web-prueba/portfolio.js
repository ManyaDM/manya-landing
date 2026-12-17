// Webs built by Manya, picked from the UX/UI tab of "MANYA - Proyectos realizados y testimonios".
// Screenshots: 1440×900 captures of each live site's first screen (public/desarrollo-web/portafolio).
// Kept out of the CMS: the list only changes when a site is retaken or replaced.
const DIR = '/desarrollo-web/portafolio'

const SITES = [
  { id: 'agama', name: 'Agama', sector: 'Entretenimiento', url: 'https://cotiza.agamasolucionesestructurales.com/' },
  { id: 'catorce-seis', name: 'Catorce & Seis', sector: 'Entretenimiento', url: 'https://catorceseis.com/' },
  { id: 'dos-socios', name: 'Dos Socios', sector: 'Entretenimiento', url: 'https://dossocios.com/' },
  { id: 'mapfre-certivida', name: 'MAPFRE Certivida', sector: 'Seguros', url: 'https://www.mapfreseguros.com.pe/seguro-inversion-certivida/' },
  { id: 'dazzler', name: 'Dazzler San Isidro', sector: 'Hotelería', url: 'https://dazzlersanisidro.com/' },
  { id: 'cumbra', name: 'Cumbra', sector: 'Construcción', url: 'https://www.cumbra.com.pe/' },
  { id: 'rovcal', name: 'Rovcal', sector: 'Inmobiliaria', url: 'https://www.rovcal.com/' },
  { id: 'coopac-san-miguel', name: 'Coopac San Miguel', sector: 'Finanzas', url: 'https://coopacsanmiguel.pe/' },
  { id: 'wilka-tika', name: 'Willka T’ika', sector: 'Turismo', url: 'https://peru.willkatika.com/' },
  { id: 'remedia', name: 'Profonanpe Remedia', sector: 'ONG', url: 'https://remedia.profonanpe.org.pe/' },
  { id: 'capittana', name: 'Capittana', sector: 'Moda', url: 'https://capittana.com/' },
  { id: 'endeavor', name: 'Endeavor Perú', sector: 'Consultoría', url: 'https://endeavor.org.pe/' },
]

export const PORTFOLIO = SITES.map((s) => ({
  ...s,
  shot: `${DIR}/${s.id}.jpg`,
  icon: `${DIR}/icon-${s.id}.png`,
}))
