// Lit les créneaux libres d'un centre sur le nouveau site tennispadel.paris.fr.
// La page d'un centre est publique (pas de connexion, pas de captcha).
//
//   node explore/tennispadel/slots.js "Suzanne Lenglen" [YYYY-MM-DD]
//
// Sortie JSON : [{ date, court, covered, surface, hour, price, slotId, cancellable }]
import { readFileSync } from 'fs'

const BASE = 'https://tennispadel.paris.fr/tennispadel/'
const CENTRES = JSON.parse(readFileSync(new URL('./centres.json', import.meta.url), 'utf8'))
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

const text = (html) => html
  .replace(/<[^>]+>/g, ' ')
  .replace(/&eacute;/g, 'é').replace(/&egrave;/g, 'è').replace(/&agrave;/g, 'à').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim()

// "Jeudi 12 novembre" -> YYYY-MM-DD (the page lists the next ~14 days, so pick the nearest upcoming year)
function headerToDate(header, today = new Date()) {
  const [, day, monthName] = header.toLowerCase().match(/(\d{1,2})\s+([a-zéû]+)/) || []
  const month = MONTHS.indexOf(monthName)
  if (month === -1) return null
  let year = today.getFullYear()
  if (month < today.getMonth() - 6) year += 1
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function parseCentrePage(html) {
  const slots = []
  const days = [...html.matchAll(/<h3[^>]*tc-center-list-court-date[^>]*>([\s\S]*?)<\/h3>/g)]
  days.forEach((day, i) => {
    const date = headerToDate(text(day[1]))
    const section = html.slice(day.index, days[i + 1]?.index ?? html.length)
    const courts = [...section.matchAll(/<li[^>]*data-js-center-slot-container[^>]*>([\s\S]*?)(?=<li[^>]*data-js-center-slot-container|$)/g)]
    for (const [, court] of courts) {
      const name = text(court.match(/tc-center-list-court-number[^>]*>([\s\S]*?)<\/h4>/)?.[1] ?? '')
      const infos = text(court.split('creneauRadio')[0])
      for (const [, input, label] of court.matchAll(/(<input[^>]*name="creneauRadio"[^>]*>)\s*<label[^>]*>([\s\S]*?)<\/label>/g)) {
        slots.push({
          date,
          court: Number(name.match(/(\d+)/)?.[1]),
          covered: /court couvert/i.test(infos),
          surface: text(court.match(/badge-label[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '') || null,
          hour: Number(text(label.match(/tc-center-list-court-radio-hour[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '').split(':')[0]),
          price: text(label.match(/tc-center-list-court-radio-price[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? '') || null,
          slotId: input.match(/value="(\d+)"/)?.[1],
          cancellable: /data-js-slot-annulable="true"/.test(input),
        })
      }
    }
  })
  return slots
}

// Anonymous pages bounce through a silent OAuth check (prompt=none) and loop
// without session cookies, so follow redirects by hand with a minimal cookie jar
async function fetchWithCookies(url, maxRedirects = 10) {
  const jar = new Map()
  for (let i = 0; i <= maxRedirects; i++) {
    const res = await fetch(url, {
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (par-ici-tennis slots explorer)',
        'Cookie': [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
      },
    })
    for (const cookie of res.headers.getSetCookie()) {
      const [pair] = cookie.split(';')
      const eq = pair.indexOf('=')
      jar.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim())
    }
    const location = res.headers.get('location')
    if (!location) return res
    url = new URL(location, url).href
  }
  throw new Error('Trop de redirections')
}

export async function fetchSlots(centreName) {
  const id = CENTRES[centreName]
  if (!id) throw new Error(`Centre inconnu : ${centreName} (voir centres.json)`)
  const res = await fetchWithCookies(`${BASE}jsp/site/Portal.jsp?page=centre-sportif&id=${id}`)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return parseCentrePage(await res.text())
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [centre = 'Suzanne Lenglen', date] = process.argv.slice(2)
  const slots = (await fetchSlots(centre)).filter((s) => !date || s.date === date)
  console.log(JSON.stringify(slots, null, 2))
}
