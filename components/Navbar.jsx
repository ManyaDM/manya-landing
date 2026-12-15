'use client'
import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { captureUtms } from '@/lib/utm'
import './site-header.css'

const services = [
  { name: 'Marketing de Performance', href: '/marketing-de-performance' },
  { name: 'Branding', href: '/branding' },
  { name: 'Desarrollo Web', href: '/desarrollo-web' },
  { name: 'Posicionamiento Web', href: '/posicionamiento-web' },
  { name: 'Automatizaciones', href: '/automatizaciones' },
  { name: 'Trazabilidad Comercial', href: '/trazabilidad-comercial' },
]

function ManyaLogo() {
  return (
    <svg role="img" aria-label="Manya" xmlns="http://www.w3.org/2000/svg" width="120" height="40" viewBox="0 0 120 40" fill="none">
      <g clipPath="url(#site-head-logo-clip)">
        <path fill="currentColor" d="M7.51933 15.5905C7.24991 16.8635 5.60889 26.6215 8.35698 33.1074C8.49414 33.4317 8.25411 33.7948 7.89652 33.8093C5.98608 33.8964 1.05813 33.8286 0.186187 30.9438C-0.896395 27.3475 3.03715 15.4743 5.13373 5.09195C5.13373 5.09195 4.45773 4.08034 4.99167 2.65246C5.52562 1.22458 6.75026 0.58082 7.93081 0.624382C9.11136 0.667945 9.96861 1.51499 10.4879 4.03193C11.0071 6.54887 12.9371 17.8606 13.3535 19.1771C13.3535 19.1771 16.4543 15.2226 17.4683 7.46369C17.4683 7.46369 16.758 5.08227 18.1247 4.41915C19.4914 3.75604 22.6216 4.81606 23.4788 5.47433C24.3361 6.13261 24.1205 8.16068 24.1254 10.1016C24.1303 12.0426 24.6594 23.9012 25.3501 28.3011C26.0506 32.7831 28.6468 35.4066 31.3753 32.7589C33.8638 30.3436 38.3068 25.1694 41.4468 24.9419C44.5867 24.7144 44.9884 26.8538 44.9492 27.7783C44.9149 28.5431 44.6553 30.0097 44.381 30.8809C44.3075 31.1084 44.0528 31.2246 43.8275 31.1278C43.0927 30.7938 41.4027 30.1888 39.4432 30.605C36.8225 31.1665 34.9611 33.3349 33.7609 34.6031C33.2074 35.1839 29.4845 39.5934 26.2955 39.5934C24.9729 39.5934 21.975 39.4482 20.6328 35.242C19.271 30.9729 18.4284 20.3485 18.3109 18.756C18.306 18.7125 18.2472 18.7028 18.2325 18.7464C17.9337 19.758 16.5915 24.4918 15.7538 30.8132C15.6803 31.3553 15.2493 31.7861 14.6957 31.849C13.9462 31.9313 12.8833 31.8974 11.9966 31.3214C11.7664 31.1713 11.5949 30.939 11.5166 30.6776C11.0169 29.0126 8.95951 21.3746 7.57811 15.5953C7.58301 15.5469 7.52423 15.5518 7.51933 15.5905Z" />
        <path fill="currentColor" d="M47.4524 20.1259C47.0067 18.0881 45.5028 13.8771 44.4055 9.06584L43.6805 5.84706L42.9458 2.70088C42.7498 2.16845 42.3579 1.68442 41.7211 1.39401C41.0843 1.10359 40.3985 0.909979 39.6637 0.861576C38.9289 0.76477 38.3411 0.764771 37.9982 0.764771C37.3614 0.764771 36.4797 1.39401 35.5489 2.70088C34.6182 3.91095 33.6875 5.55664 32.7568 7.58955C31.7281 9.62247 30.8953 11.849 30.0136 14.1723C29.318 16.3746 28.5783 18.4947 28.1276 20.605V20.6002C25.3012 30.9148 29.8323 30.5518 30.9835 30.3098C31.1353 30.2759 31.248 30.1549 31.2823 30.0048C31.5664 28.7077 33.036 24.1772 33.4915 22.7396C34.7162 22.1104 35.9408 21.6263 37.1655 21.1423C38.2921 20.6583 39.6147 20.4163 40.9374 20.2227C41.5105 22.9332 44.1067 23.4221 45.7918 22.8316C45.7869 22.8316 47.8982 22.1636 47.4524 20.1259ZM37.4545 17.1249C36.5238 17.6089 35.593 18.0445 34.5643 18.5286L36.5238 12.6718C37.1606 10.7357 37.9443 8.84802 38.6791 7.10553H38.8751C39.2669 10.2517 39.7078 13.1559 40.1977 15.818C39.3649 16.2052 38.3852 16.6409 37.4545 17.1249Z" />
        <path fill="currentColor" d="M67.0956 22.4636C67.3405 19.7047 67.5855 17.817 67.8794 14.8644C68.1733 11.5246 68.2713 9.01252 68.2713 7.65725C68.2713 2.36683 59.831 6.07932 60.8206 8.45105C61.041 8.98348 61.9717 12.0135 62.0158 18.3446C61.9815 19.6514 61.9178 20.9777 61.8493 22.3668C61.7513 24.3029 61.5553 26.1906 61.3594 27.9331C60.7716 27.1103 60.1348 25.8034 59.4 24.1093C58.5672 22.4636 57.7834 20.3823 57.0487 18.0106C56.4265 15.9583 55.9122 13.7318 55.4958 11.2729C55.4321 10.847 55.2656 9.30294 55.535 6.42782C55.9269 2.27003 48.4419 5.16935 47.8345 7.66693C47.3985 9.46751 47.8296 11.1713 48.3243 12.9428C48.4272 13.3591 48.5203 13.6495 48.5203 13.6495C49.1326 15.7502 49.6714 17.7831 49.8135 19.9564C49.7939 22.4588 49.5147 24.5498 49.0199 26.2052C48.5056 27.9138 47.4818 30.3049 46.8254 31.2391C46.8254 31.2391 46.796 31.2778 46.7666 31.3213C46.7519 31.3359 46.7421 31.3552 46.7274 31.3746C46.7029 31.4278 46.6931 31.5246 46.8107 31.665C47.5259 32.575 49.0395 33.7802 50.6756 33.6882C51.6064 33.6882 52.1942 33.4946 53.0269 32.9622C54.9864 31.6553 54.5455 27.9767 54.4475 27.1055C54.3496 26.5246 53.5168 21.3455 53.6148 20.5227C53.8989 21.0454 54.183 21.5682 54.4671 22.1006C57.6218 28.1461 60.1103 35.271 60.752 37.1684C60.8597 37.483 61.1194 37.7202 61.4476 37.8025C61.5357 37.8267 61.6288 37.846 61.717 37.8654C62.0452 37.9573 62.4322 38.03 62.8975 38.0735C65.0725 38.3446 66.9291 37.9864 67.7569 37.7831C68.0018 37.7202 68.1243 37.4636 68.0263 37.2361C67.1299 35.1209 66.7919 32.5169 66.6939 30.2758C66.6155 27.7831 66.8066 25.1451 67.0956 22.4636Z" />
        <path fill="currentColor" d="M119.971 34.0659C120.039 33.94 119.966 33.79 119.824 33.7609C117.781 33.364 116.052 32.1056 114.626 30.1065C113.137 28.0155 110.923 23.6448 109.914 20.1791C110.443 20.2759 111.114 20.3679 111.643 20.5615C112.613 20.8665 113.646 21.2682 114.695 21.8394C115.16 22.091 115.743 22.0088 116.11 21.6312L116.115 21.6264C116.125 21.6167 116.14 21.6022 116.15 21.5925C119.814 17.8316 119.858 13.7609 113.828 13.2285C112.108 13.0785 110.144 13.3882 108.185 13.9207C107.856 12.7735 107.562 11.5586 107.308 10.305L106.455 6.54409L105.623 2.49763C105.525 2.0136 105.187 1.60218 104.726 1.41341C103.002 0.716408 101.469 0.726089 100.582 0.827735C100.073 0.885818 99.5925 1.11331 99.2447 1.48117C97.7997 3.02038 96.6436 5.41147 96.6436 5.41147C96.2909 6.07459 95.9333 6.80063 95.5806 7.59443C94.5715 9.58863 93.7534 11.7764 92.8864 14.0562C92.1957 15.9875 90.7114 19.8645 90.3049 24.0949C90.2265 25.6051 90.4567 26.6893 90.9319 27.4589C91.7646 28.8045 93.1852 29.2014 94.1796 29.3031C94.4196 29.3273 94.6401 29.1627 94.6891 28.9303C94.8213 28.2866 94.9928 27.5364 95.1495 26.699C95.3896 25.4163 95.7765 24.0368 96.2566 22.517C97.4567 21.8974 98.6618 21.4231 99.8619 20.9487C101.16 20.4744 102.458 20.2372 103.805 20.0485C104.868 24.7 106.862 29.5741 108.376 32.517C108.376 32.517 109.262 34.7193 110.938 36.2682C110.957 36.2876 110.977 36.3069 111.001 36.3263C111.912 37.1491 113.054 37.7735 114.411 37.7542C115.194 37.7396 115.895 37.5702 116.512 37.3137C116.649 37.2605 116.782 37.2024 116.909 37.1346C118.628 36.244 119.628 34.6806 119.971 34.0659ZM97.6037 18.4657L99.5288 12.7154C100.249 10.8132 100.925 8.96423 101.645 7.25077H101.836C102.218 10.305 102.644 13.122 103.119 15.7116C99.9599 17.0717 97.6037 18.4657 97.6037 18.4657Z" />
        <path fill="currentColor" d="M101.988 30.2759C101.954 30.2033 101.866 30.1791 101.797 30.2178C101.018 30.6534 96.6046 32.8558 90.7949 30.3098C89.6241 29.7967 88.5612 29.3804 87.6059 29.0416C87.5374 29.0174 87.5031 28.9497 87.5227 28.8819C87.8656 27.5847 88.1448 25.3001 88.3505 23.3107C89.7515 12.2604 89.0314 4.12875 86.2294 3.82865C83.8536 3.57696 81.9481 4.98064 81.0762 5.7696C80.988 5.83737 80.9096 5.90029 80.8459 5.95837C80.6745 6.10842 80.6255 6.36012 80.7431 6.55857C82.0657 8.79477 82.5261 13.8287 82.6731 16.0552C82.6927 16.3988 82.7123 16.7377 82.727 17.0862C82.727 17.1297 82.7123 17.1684 82.6829 17.1975C80.8165 18.7948 74.5121 23.6157 76.0551 14.3562C76.0845 14.1868 76.1188 14.0126 76.1531 13.8383C76.447 12.0958 76.6919 10.2081 76.9859 8.36883C77.2798 6.52953 77.4757 4.73863 77.4757 3.09293C77.4757 3.08325 77.4757 3.07357 77.4757 3.06389C77.4267 1.90223 76.9075 0 74.1153 0C70.8725 0.0726041 69.3539 1.99903 68.722 3.17522C68.6828 3.25266 68.7269 3.33979 68.8102 3.36883C70.2014 3.83834 70.5051 5.51791 70.5051 5.51791C70.7157 6.31171 70.848 7.27977 70.8627 8.48016C70.8627 8.48016 70.8676 15.0484 70.4708 19.7096C70.074 24.3708 73.2777 24.3514 73.8165 24.3514C74.3308 24.3514 77.8186 24.516 82.3694 20.6534C82.5947 20.4695 82.7956 20.2953 82.9621 20.1404C82.9621 21.1084 82.8739 26.3795 82.7809 27.5847C82.776 27.667 82.7025 27.7202 82.6192 27.7057C82.4869 27.6864 82.2763 27.6573 82.002 27.6331C81.4925 27.5799 81.228 27.5847 81.228 27.5847C79.7389 27.5266 77.412 27.6525 75.3008 28.6931C73.0327 29.8112 72.0432 31.2827 71.6268 32.5992C71.3721 33.4172 71.3476 34.2352 71.3476 34.5741C71.4603 37.6573 74.8256 39.4724 79.0726 38.1897C83.8144 36.757 85.9306 33.0203 86.3568 32.1684C86.3911 32.1007 86.4744 32.0716 86.5478 32.1104C87.312 32.4976 88.086 32.9671 88.8404 33.5286C93.3275 36.8635 99.6025 38.4802 101.493 35.4889C103.12 32.8993 102.258 30.8035 101.988 30.2759ZM80.8655 34.1578C80.8655 34.1626 80.8655 34.1626 80.8606 34.1626C79.347 36.1568 77.4414 35.7744 76.7948 34.971C76.2119 34.2449 75.7122 32.4685 77.7059 31.3698C79.5527 30.3533 81.5464 30.7938 82.051 30.9293C82.1195 30.9487 82.1636 31.0165 82.1489 31.0891C81.8501 32.7735 80.8949 34.1142 80.8655 34.1578Z" />
      </g>
      <defs>
        <clipPath id="site-head-logo-clip">
          <rect width="120" height="40" fill="white" />
        </clipPath>
      </defs>
    </svg>
  )
}

export default function Navbar() {
  const [dropOpen, setDropOpen] = useState(false)
  const dropRef = useRef(null)
  const pathname = usePathname()
  // /mapa-de-fugas/b is served at /mapa-de-fugas by the A/B middleware rewrite: the server sees one path
  // and the browser the other, so both must render the same header (B hides it with its own CSS).
  const isMapa = pathname === '/mapa-de-fugas' || pathname === '/mapa-de-fugas/b'
  const isVariantA = pathname === '/mapa-de-fugas'
  const isDesarrolloWeb = pathname === '/desarrollo-web-prueba'
  const isTrazabilidad = pathname === '/trazabilidad-comercial-prueba'
  // A, Desarrollo Web and Trazabilidad Comercial use the header in normal flow; B keeps the fixed
  // header it was built with. All of them hide the header CTA (the page has its own).
  const isDarkLanding = isMapa || isDesarrolloWeb || isTrazabilidad
  const isStaticHeader = isVariantA || isDesarrolloWeb || isTrazabilidad
  const [scrolled, setScrolled] = useState(false)
  const [ready, setReady] = useState(false)

  // Large and transparent at the top (scrollY <= 60); condensed light capsule below that.
  useEffect(() => {
    let ticking = false
    let raf = 0
    const update = () => {
      ticking = false
      setScrolled(window.scrollY > 60)
    }
    const onScroll = () => {
      if (!ticking) {
        ticking = true
        raf = requestAnimationFrame(update)
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    update()
    // Enable transitions only after the initial state has painted.
    let r2 = 0
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => setReady(true))
    })
    return () => {
      window.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(raf)
      cancelAnimationFrame(r1)
      cancelAnimationFrame(r2)
    }
  }, [])

  useEffect(() => {
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) setDropOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  useEffect(() => { setDropOpen(false) }, [pathname])

  // Persist landing UTMs so they survive in-site navigation (e.g. the header CTA drops the query string).
  useEffect(() => { captureUtms() }, [pathname])

  // The internal agenda admin has its own top bar.
  if (pathname?.startsWith('/agenda-admin')) return null

  return (
    <header
      className={`site-head${isStaticHeader ? ' is-static' : ''}${isDarkLanding ? '' : ' is-wide'}${scrolled ? ' is-scrolled' : ''}${ready ? ' is-ready' : ''}`}
    >
      <div className="site-head-row">
      {/* Logo scrolls to the top of the current page — no exit to the site under construction. */}
      <a href="#" className="site-head-logo" aria-label="Manya, ir al inicio">
        <ManyaLogo />
      </a>

      {/*<ul className="nav-links">
        <li ref={dropRef} className="nav-services-item">
          <button
            className="nav-services-btn"
            onClick={() => setDropOpen((v) => !v)}
            aria-expanded={dropOpen}
          >
            Servicios
            <svg
              className={`ms-chevron${dropOpen ? ' open' : ''}`}
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          {dropOpen && (
            <div className="nav-dropdown">
              {services.map((s) => (
                <Link
                  key={s.href}
                  href={s.href}
                  className={`nav-dropdown-link${pathname === s.href ? ' active' : ''}`}
                  onClick={() => setDropOpen(false)}
                >
                  {s.name}
                </Link>
              ))}
            </div>
          )}
        </li>
      </ul>*/}

      {!isDarkLanding && (
      <Link
        href="/marketing-de-performance#contacto"
        className="site-head-cta"
        data-cta="header"
      >
        Agendar evaluación
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M4 12h15M13 6l6 6-6 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </Link>
      )}
      </div>
    </header>
  )
}
