/**
 * Phone numbers of every country. Stored everywhere as one string, +919000000000; shown as +91 90000 00000.
 * One line per country: code, name, dial code, how many digits follow it, digits per group, first digit of a mobile number,
 * digit left out after the dial code, and for countries sharing a code the first digits that tell them apart.
 * api/config/countries.php holds the same list, api/src/Core/Phone.php the same rules. Number plans: libphonenumber (Apache 2.0).
 */
const TABLE = `AF,Afghanistan,93,9,234,7,0
AX,Åland Islands,358,6-10,27,4,0,18
AL,Albania,355,8-9,234,6,0
DZ,Algeria,213,8-9,3222,5,0
AS,American Samoa,1,10,334,6,1,684
AD,Andorra,376,6+9,33,3
AO,Angola,244,9,333,9
AI,Anguilla,1,10,334,2,1,264
AG,Antigua and Barbuda,1,10,334,2,1,268
AR,Argentina,54,10-11,1244,9,0
AM,Armenia,374,8,26,7,0
AW,Aruba,297,7,34,5
AC,Ascension Island,247,5,,4
AU,Australia,61,9,333,4,0
AT,Austria,43,4-13,36,6,0
AZ,Azerbaijan,994,9,2322,4,0
BS,Bahamas,1,10,334,2,1,242
BH,Bahrain,973,8,44,3
BD,Bangladesh,880,6-10,46,1,0
BB,Barbados,1,10,334,2,1,246
BY,Belarus,375,9,2322,2,8
BE,Belgium,32,8-9,3222,4,0
BZ,Belize,501,7,34,6
BJ,Benin,229,10,22222,0
BM,Bermuda,1,10,334,4,1,441
BT,Bhutan,975,7-8,2222,1
BO,Bolivia,591,8,8,7,0
BA,Bosnia and Herzegovina,387,8-9,233,6,0
BW,Botswana,267,7-8,233,7
BR,Brazil,55,10-11,254,1,0
IO,British Indian Ocean Territory,246,7,34,3
VG,British Virgin Islands,1,10,334,2,1,284
BN,Brunei,673,7,34,7
BG,Bulgaria,359,6-9,233,4,0
BF,Burkina Faso,226,8,2222,7
BI,Burundi,257,8,2222,7
KH,Cambodia,855,8-9,233,9,0
CM,Cameroon,237,9,12222,6
CA,Canada,1,10,334,5,1,2(?:04|[23]6|[48]9|5[07]|[67]3)|3(?:06|43|54|6[578]|82)|4(?:03|1[68]|[26]8|3[178]|50|74)|5(?:06|1[49]|48|79|8[147])|6(?:04|[18]3|39|47|72)|7(?:0[59]|42|53|78|8[02])|8(?:[06]7|19|25|7[39])|9(?:0[25]|42)
CV,Cape Verde,238,7,322,9
BQ,Caribbean Netherlands,599,7,34,3,,[347]
KY,Cayman Islands,1,10,334,3,1,345
CF,Central African Republic,236,8,2222,7
TD,Chad,235,8,2222,6
CL,Chile,56,9,144,2
CN,China,86,7-11,344,1,0
CX,Christmas Island,61,9,333,4,0
CC,Cocos (Keeling) Islands,61,9,333,4,0
CO,Colombia,57,8+10,37,3,0
KM,Comoros,269,7,322,3
CG,Congo (Brazzaville),242,9,234,0
CD,Congo (Kinshasa),243,7-10,333,9,0
CK,Cook Islands,682,5,23,7
CR,Costa Rica,506,8,44,8
CI,Côte d’Ivoire,225,10,2224,0
HR,Croatia,385,8-9,234,9,0
CU,Cuba,53,6-8+10,17,5,0
CW,Curaçao,599,7-8,134,9
CY,Cyprus,357,8,26,9
CZ,Czechia,420,9,333,6
DK,Denmark,45,8,2222,3
DJ,Djibouti,253,8,2222,7
DM,Dominica,1,10,334,7,1,767
DO,Dominican Republic,1,10,334,8,1,8001|8[024]9
EC,Ecuador,593,8-9,234,9,0
EG,Egypt,20,8-10,28,1,0
SV,El Salvador,503,8,44,7
GQ,Equatorial Guinea,240,9,333,2
ER,Eritrea,291,7,133,7,0
EE,Estonia,372,7-8,44,5
SZ,Eswatini,268,8,44,7
ET,Ethiopia,251,9,234,9,0
FK,Falkland Islands,500,5,,5
FO,Faroe Islands,298,6,222,2
FJ,Fiji,679,7,34,7
FI,Finland,358,5-10,27,4,0
FR,France,33,9,12222,6,0
GF,French Guiana,594,9,3222,6,0
PF,French Polynesia,689,8,2222,8
GA,Gabon,241,7-8,2222,0
GM,Gambia,220,7+9,34,3
GE,Georgia,995,9,3222,5,0
DE,Germany,49,5-15,47,1,0
GH,Ghana,233,9,234,2,0
GI,Gibraltar,350,8,,5
GR,Greece,30,10,334,6
GL,Greenland,299,6,222,2
GD,Grenada,1,10,334,4,1,473
GP,Guadeloupe,590,9,3222,6,0
GU,Guam,1,10,334,6,1,671
GT,Guatemala,502,8,44,5
GG,Guernsey,44,10,46,7,0,1481
GN,Guinea,224,8-9,3222,6
GW,Guinea-Bissau,245,9,333,9
GY,Guyana,592,7,34,6
HT,Haiti,509,8,224,3
HN,Honduras,504,8,44,9
HK,Hong Kong,852,8,44,5
HU,Hungary,36,8-9,234,2,06
IS,Iceland,354,7+9,34,6
IN,India,91,10,55,9,0
ID,Indonesia,62,7-12,333,8,0
IR,Iran,98,6-7+10,334,9,0
IQ,Iraq,964,8-10,334,7,0
IE,Ireland,353,7-10,234,8,0
IM,Isle of Man,44,10,46,7,0,1624
IL,Israel,972,8-9+11-12,234,5,0
IT,Italy,39,6-12,334,3
JM,Jamaica,1,10,334,8,1,658|876
JP,Japan,81,9-10,244,9,0
JE,Jersey,44,10,46,7,0,1534
JO,Jordan,962,8-9,144,7,0
KZ,Kazakhstan,7,10,334,7,8,7
KE,Kenya,254,7-9,36,7,0
KI,Kiribati,686,5+8,,7,0
XK,Kosovo,383,8-12,233,4,0
KW,Kuwait,965,8,35,5
KG,Kyrgyzstan,996,9,333,7,0
LA,Laos,856,8-10,2233,2,0
LV,Latvia,371,8,233,2
LB,Lebanon,961,7-8,233,7,0
LS,Lesotho,266,8,44,5
LR,Liberia,231,7-9,234,7,0
LY,Libya,218,9,27,9,0
LI,Liechtenstein,423,7+9,333,6,0
LT,Lithuania,370,8,35,6,0
LU,Luxembourg,352,4-11,333,6
MO,Macao,853,8,44,6
MG,Madagascar,261,9,2232,3,0
MW,Malawi,265,7+9,3222,9,0
MY,Malaysia,60,8-10,234,1,0
MV,Maldives,960,7,34,7
ML,Mali,223,8,2222,6
MT,Malta,356,8,44,9
MH,Marshall Islands,692,7,34,2,1
MQ,Martinique,596,9,3222,6,0
MR,Mauritania,222,8,2222,2
MU,Mauritius,230,7-8,44,5
YT,Mayotte,262,9,3222,6,0,269|639|7093[5-7]
MX,Mexico,52,10,334,2
FM,Micronesia,691,7,34,3
MD,Moldova,373,8,323,6,0
MC,Monaco,377,8-9,12222,6,0
MN,Mongolia,976,8-10,44,8,0
ME,Montenegro,382,8,233,6,0
MS,Montserrat,1,10,334,6,1,664
MA,Morocco,212,9,12222,6,0
MZ,Mozambique,258,8-9,234,8
MM,Myanmar,95,6-10,134,9,0
NA,Namibia,264,8-9,234,8,0
NR,Nauru,674,7,34,5
NP,Nepal,977,8+10,37,9,0
NL,Netherlands,31,9+11,18,6,0
NC,New Caledonia,687,6,222,7
NZ,New Zealand,64,8-10,234,2,0
NI,Nicaragua,505,8,44,8
NE,Niger,227,8,2222,9
NG,Nigeria,234,10,334,8,0
NU,Niue,683,4+7,34,8
NF,Norfolk Island,672,6,15,3
KP,North Korea,850,8+10,334,1,0
MK,North Macedonia,389,8,233,7,0
MP,Northern Mariana Islands,1,10,334,6,1,670
NO,Norway,47,8,2222,4
OM,Oman,968,8,44,9
PK,Pakistan,92,9-10,37,3,0
PW,Palau,680,7,34,6
PS,Palestine,970,8-9,333,5,0
PA,Panama,507,7-8,44,6
PG,Papua New Guinea,675,7-8,44,7
PY,Paraguay,595,7-9,36,9,0
PE,Peru,51,8-9,333,9,0
PH,Philippines,63,6+8-10,334,9,0
PL,Poland,48,7+9,333,5
PT,Portugal,351,9,333,9
PR,Puerto Rico,1,10,334,7,1,787|939
QA,Qatar,974,8,44,3
RE,Réunion,262,9,3222,6,0
RO,Romania,40,6+9,333,7,0
RU,Russia,7,10,3322,9,8
RW,Rwanda,250,8-9,333,7,0
BL,Saint Barthélemy,590,9,3222,6,0
SH,Saint Helena,290,4-5,,5
KN,Saint Kitts and Nevis,1,10,334,8,1,869
LC,Saint Lucia,1,10,334,7,1,758
MF,Saint Martin,590,9,3222,6,0
PM,Saint Pierre and Miquelon,508,6+9,222,5,0
VC,Saint Vincent and Grenadines,1,10,334,7,1,784
WS,Samoa,685,5-7+10,25,7
SM,San Marino,378,8+10,2222,6
ST,São Tomé and Príncipe,239,7,34,9
SA,Saudi Arabia,966,9,234,5,0
SN,Senegal,221,9,2322,7
RS,Serbia,381,7-12,27,6,0
SC,Seychelles,248,7,133,2
SL,Sierra Leone,232,8,26,2,0
SG,Singapore,65,8,44,8
SX,Sint Maarten,1,10,334,7,1,721
SK,Slovakia,421,6-7+9,333,9,0
SI,Slovenia,386,8,233,3,0
SB,Solomon Islands,677,5+7,25,7
SO,Somalia,252,6-9,17,7,0
ZA,South Africa,27,5-9,234,7,0
KR,South Korea,82,5-6+8-10,244,1,0
SS,South Sudan,211,9,333,9,0
ES,Spain,34,9,3222,6
LK,Sri Lanka,94,9,234,7,0
SD,Sudan,249,9,234,9,0
SR,Suriname,597,6-7,34,7
SJ,Svalbard and Jan Mayen,47,8,2222,4,,79
SE,Sweden,46,7-9,2322,7,0
CH,Switzerland,41,9,2322,7,0
SY,Syria,963,8-9,333,9,0
TW,Taiwan,886,8-9,333,9,0
TJ,Tajikistan,992,9,234,9
TZ,Tanzania,255,9,333,6,0
TH,Thailand,66,8-9,234,8,0
TL,Timor-Leste,670,7-8,44,7
TG,Togo,228,8,2222,9
TK,Tokelau,690,4-7,,7
TO,Tonga,676,5+7,34,7
TT,Trinidad and Tobago,1,10,334,8,1,868
TA,Tristan da Cunha,290,4,,8,,8
TN,Tunisia,216,8,233,2
TR,Turkey,90,10,3322,5,0
TM,Turkmenistan,993,8,26,6,8
TC,Turks and Caicos Islands,1,10,334,6,1,649
TV,Tuvalu,688,5-7,24,9
VI,U.S. Virgin Islands,1,10,334,3,1,340
UG,Uganda,256,9,36,7,0
UA,Ukraine,380,9,234,5,0
AE,United Arab Emirates,971,8-9,234,5,0
GB,United Kingdom,44,9-10,46,7,0
US,United States,1,10,334,2,1
UY,Uruguay,598,8,233,9,0
UZ,Uzbekistan,998,9,2322,9
VU,Vanuatu,678,5+7,34,5
VA,Vatican City,39,6-11,334,3,,06698
VE,Venezuela,58,10,37,4,0
VN,Vietnam,84,9-10,333,9,0
WF,Wallis and Futuna,681,6,222,8
EH,Western Sahara,212,9,12222,6,0,528[89]
YE,Yemen,967,7-9,333,7,0
ZM,Zambia,260,9,27,9,0
ZW,Zimbabwe,263,9,234,7,0`
/** The country meant when several share a dial code. */
const MAIN = 'US RU IT GB NO AU MA RE SH FI GP CW'.split(' ')
export const HOME = 'IN'

export type Country = { iso: string; name: string; dial: string; lengths: [number, number][]; groups: number[]; first: string; trunk: string; lead: RegExp | null }
export type Phone = { iso: string; digits: string }

export const COUNTRIES: Country[] = TABLE.split('\n').map((line) => {
  const [iso, name, dial, lengths, groups, first, trunk = '', lead] = line.split(',')
  return { iso, name, dial, first, trunk, groups: [...groups].map(Number), lead: lead ? new RegExp(`^(?:${lead})`) : null, lengths: lengths.split('+').map((r) => { const [a, b = a] = r.split('-').map(Number); return [a, b] }) }
})
const BY_ISO = new Map(COUNTRIES.map((c) => [c.iso, c])), BY_DIAL = new Map<string, Country[]>()
for (const c of COUNTRIES) BY_DIAL.set(c.dial, [...(BY_DIAL.get(c.dial) ?? []), c])
export const countryOf = (iso: string) => BY_ISO.get(iso) ?? BY_ISO.get(HOME)!

/** Digits typed on a Hindi keyboard count as digits. */
export const plain = (s: string) => s.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).trim()
const only = (s: string) => s.replace(/\D/g, '')
export const fits = (c: Country, digits: string) => c.lengths.some(([a, b]) => digits.length >= a && digits.length <= b)

/** Countries that share a dial code are told apart by the first digits. `now` is kept while nothing speaks against it. */
export function detect(dial: string, digits: string, now?: Country): Country {
  const all = BY_DIAL.get(dial)!, found = all.find((c) => c.lead?.test(digits)), main = all.find((c) => MAIN.includes(c.iso)) ?? all[0]
  return found ?? (now?.dial === dial && !(now.lead && digits.length > 6) ? now : main)
}
/** The number after the dial code: without the 0 used inside a country, and without a dial code typed twice. */
export function national(c: Country, digits: string): string {
  let d = digits
  if (c.trunk && d.startsWith(c.trunk) && (c.trunk[0] === '0' || c.dial === '1' || !fits(c, d))) d = d.slice(c.trunk.length)
  if (!fits(c, d) && d.startsWith(c.dial) && fits(c, d.slice(c.dial.length))) d = d.slice(c.dial.length)
  return d
}
/** Splits +91…, 0091… into dial code and number; null while the dial code is not complete or unknown. */
export function international(text: string, now?: Country): Phone | null {
  const t = plain(text), d = only(t)
  if (!/^\(?(\+|00)/.test(t)) return null
  const all = /^\(?00/.test(t) ? d.slice(2) : d
  for (const n of [1, 2, 3]) if (BY_DIAL.has(all.slice(0, n)) && all.length >= n) {
    const rest = all.slice(n), c = detect(all.slice(0, n), rest, now)
    return { iso: c.iso, digits: national(c, rest) }
  }
  return null
}
/** Reads a stored or pasted number. Without a dial code it is a number from India. */
export const readPhone = (value: unknown): Phone => { const s = String(value ?? ''); return international(s) ?? { iso: HOME, digits: national(countryOf(HOME), only(plain(s))) } }
export const writePhone = (c: Country, digits: string) => { const d = national(c, digits); return d ? `+${c.dial}${d}` : '' }

/** 9000000000 → 90000 00000. Digits beyond the usual length stay in the last group. */
export function group(c: Country, digits: string): string {
  const out: string[] = []; let at = 0
  const sizes = c.groups.length ? c.groups : [4, 11]
  sizes.forEach((n, i) => { const part = i === sizes.length - 1 ? digits.slice(at) : digits.slice(at, at + n); at += n; if (part) out.push(part) })
  return out.join(' ')
}
export const sample = (c: Country) => group(c, c.first.padEnd(c.groups.reduce((a, n) => a + n, 0) || c.lengths[0][0], '0'))
/** For people: +91 90000 00000. Anything that is not a phone number is returned as it is. */
export function showPhone(value: string | null | undefined): string {
  const s = String(value ?? ''), p = readPhone(s), c = countryOf(p.iso)
  return /^[+\d\s().-]+$/.test(plain(s)) && fits(c, p.digits) ? `+${c.dial} ${group(c, p.digits)}` : s
}
export const telLink = (value: string) => { const p = readPhone(value), c = countryOf(p.iso); return `tel:${fits(c, p.digits) ? writePhone(c, p.digits) : plain(value).replace(/[^\d+]/g, '')}` }
/** What is wrong with a number, or nothing. */
export function phoneProblem(c: Country, digits: string): string {
  const d = national(c, digits)
  if (!d || fits(c, d)) return ''
  const need = c.lengths.map(([a, b]) => a === b ? `${a}` : `${a} to ${b}`).join(' or ')
  return `A phone number from ${c.name} has ${need} digits. This one has ${d.length}.`
}
