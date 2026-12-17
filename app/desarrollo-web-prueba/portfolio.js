// Webs built by Manya, picked from the UX/UI tab of "MANYA - Proyectos realizados y testimonios".
// Screenshots: 1440×900 captures of each live site's first screen (public/desarrollo-web/portafolio).
// Kept out of the CMS: the list only changes when a site is retaken or replaced.
const DIR = '/desarrollo-web/portafolio'

const SITES = [
  { id: 'agama', name: 'Agama', url: 'https://cotiza.agamasolucionesestructurales.com/' },
  { id: 'catorce-seis', name: 'Catorce & Seis', url: 'https://catorceseis.com/' },
  { id: 'dos-socios', name: 'Dos Socios', url: 'https://dossocios.com/' },
  { id: 'mapfre-certivida', name: 'MAPFRE Certivida', url: 'https://www.mapfreseguros.com.pe/seguro-inversion-certivida/' },
  { id: 'dazzler', name: 'Dazzler San Isidro', url: 'https://dazzlersanisidro.com/' },
  { id: 'cumbra', name: 'Cumbra', url: 'https://www.cumbra.com.pe/' },
  { id: 'rovcal', name: 'Rovcal', url: 'https://www.rovcal.com/' },
  { id: 'coopac-san-miguel', name: 'Coopac San Miguel', url: 'https://coopacsanmiguel.pe/' },
  { id: 'wilka-tika', name: 'Willka T’ika', url: 'https://peru.willkatika.com/' },
  { id: 'remedia', name: 'Profonanpe Remedia', url: 'https://remedia.profonanpe.org.pe/' },
  { id: 'capittana', name: 'Capittana', url: 'https://capittana.com/' },
  { id: 'endeavor', name: 'Endeavor Perú', url: 'https://endeavor.org.pe/' },
]

export const PORTFOLIO = SITES.map((s) => ({
  ...s,
  shot: `${DIR}/${s.id}.jpg`,
  icon: `${DIR}/icon-${s.id}.png`,
}))
