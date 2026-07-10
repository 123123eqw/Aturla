// Shared client-side country map for nokos
// Comprehensive map of ALL countries supported by 5SIM + NOKOS.CO.ID
// Each country has: display name (Indonesian), flagcdn.com flag URL, sort priority

export interface CountryInfo {
  display: string
  flag: string
  priority: number
}

// Helper: build a proxied flagcdn.com URL for a 2-letter ISO code
const code = (c: string) => `/api/image-proxy?url=${encodeURIComponent(`https://flagcdn.com/w40/${c}.png`)}`

export const COUNTRY_MAP: Record<string, CountryInfo> = {
  // ─── Southeast Asia ────────────────────────────────────────────────────
  indonesia:      { display: 'Indonesia',        flag: code('id'), priority: 1 },
  malaysia:       { display: 'Malaysia',         flag: code('my'), priority: 2 },
  singapore:      { display: 'Singapura',        flag: code('sg'), priority: 3 },
  philippines:    { display: 'Filipina',         flag: code('ph'), priority: 4 },
  thailand:       { display: 'Thailand',         flag: code('th'), priority: 5 },
  vietnam:        { display: 'Vietnam',          flag: code('vn'), priority: 6 },
  cambodia:       { display: 'Kamboja',          flag: code('kh'), priority: 7 },
  myanmar:        { display: 'Myanmar',          flag: code('mm'), priority: 8 },
  laos:           { display: 'Laos',             flag: code('la'), priority: 9 },
  brunei:         { display: 'Brunei',           flag: code('bn'), priority: 10 },
  timorleste:     { display: 'Timor Leste',      flag: code('tl'), priority: 11 },

  // ─── East Asia ─────────────────────────────────────────────────────────
  china:          { display: 'China',            flag: code('cn'), priority: 20 },
  hongkong:       { display: 'Hong Kong',        flag: code('hk'), priority: 21 },
  taiwan:         { display: 'Taiwan',           flag: code('tw'), priority: 22 },
  japan:          { display: 'Jepang',           flag: code('jp'), priority: 23 },
  korea:          { display: 'Korea Selatan',    flag: code('kr'), priority: 24 },
  southkorea:     { display: 'Korea Selatan',    flag: code('kr'), priority: 24 },
  mongolia:       { display: 'Mongolia',         flag: code('mn'), priority: 25 },
  macao:          { display: 'Makau',            flag: code('mo'), priority: 26 },
  macau:          { display: 'Makau',            flag: code('mo'), priority: 26 },
  northkorea:     { display: 'Korea Utara',      flag: code('kp'), priority: 27 },

  // ─── South Asia ────────────────────────────────────────────────────────
  india:          { display: 'India',            flag: code('in'), priority: 30 },
  pakistan:       { display: 'Pakistan',         flag: code('pk'), priority: 31 },
  bangladesh:     { display: 'Bangladesh',       flag: code('bd'), priority: 32 },
  srilanka:       { display: 'Sri Lanka',        flag: code('lk'), priority: 33 },
  nepal:          { display: 'Nepal',            flag: code('np'), priority: 34 },
  bhutan:         { display: 'Bhutan',           flag: code('bt'), priority: 35 },
  maldives:       { display: 'Maladewa',         flag: code('mv'), priority: 36 },
  afghanistan:    { display: 'Afganistan',       flag: code('af'), priority: 37 },

  // ─── Central Asia & CIS ────────────────────────────────────────────────
  russia:         { display: 'Rusia',            flag: code('ru'), priority: 40 },
  ukraine:        { display: 'Ukraina',          flag: code('ua'), priority: 41 },
  kazakhstan:     { display: 'Kazakhstan',       flag: code('kz'), priority: 42 },
  belarus:        { display: 'Belarus',          flag: code('by'), priority: 43 },
  uzbekistan:     { display: 'Uzbekistan',       flag: code('uz'), priority: 44 },
  kyrgyzstan:     { display: 'Kirgistan',        flag: code('kg'), priority: 45 },
  tajikistan:     { display: 'Tajikistan',       flag: code('tj'), priority: 46 },
  turkmenistan:   { display: 'Turkmenistan',     flag: code('tm'), priority: 47 },
  georgia:        { display: 'Georgia',          flag: code('ge'), priority: 48 },
  armenia:        { display: 'Armenia',          flag: code('am'), priority: 49 },
  azerbaijan:     { display: 'Azerbaijan',       flag: code('az'), priority: 50 },
  moldova:        { display: 'Moldova',          flag: code('md'), priority: 51 },

  // ─── Western Europe ────────────────────────────────────────────────────
  england:        { display: 'Inggris',          flag: code('gb'), priority: 60 },
  uk:             { display: 'Inggris',          flag: code('gb'), priority: 60 },
  germany:        { display: 'Jerman',           flag: code('de'), priority: 61 },
  france:         { display: 'Prancis',          flag: code('fr'), priority: 62 },
  italy:          { display: 'Italia',           flag: code('it'), priority: 63 },
  spain:          { display: 'Spanyol',          flag: code('es'), priority: 64 },
  netherlands:    { display: 'Belanda',          flag: code('nl'), priority: 65 },
  belgium:        { display: 'Belgia',           flag: code('be'), priority: 66 },
  portugal:       { display: 'Portugal',         flag: code('pt'), priority: 67 },
  austria:        { display: 'Austria',          flag: code('at'), priority: 68 },
  switzerland:    { display: 'Swiss',            flag: code('ch'), priority: 69 },
  ireland:        { display: 'Irlandia',         flag: code('ie'), priority: 70 },
  luxembourg:     { display: 'Luksemburg',       flag: code('lu'), priority: 71 },
  monaco:         { display: 'Monako',           flag: code('mc'), priority: 72 },
  liechtenstein:  { display: 'Liechtenstein',    flag: code('li'), priority: 73 },

  // ─── Northern Europe ───────────────────────────────────────────────────
  sweden:         { display: 'Swedia',           flag: code('se'), priority: 75 },
  norway:         { display: 'Norwegia',         flag: code('no'), priority: 76 },
  denmark:        { display: 'Denmark',          flag: code('dk'), priority: 77 },
  finland:        { display: 'Finlandia',        flag: code('fi'), priority: 78 },
  iceland:        { display: 'Islandia',         flag: code('is'), priority: 79 },
  latvia:         { display: 'Latvia',           flag: code('lv'), priority: 80 },
  lithuania:      { display: 'Lithuania',        flag: code('lt'), priority: 81 },
  estonia:        { display: 'Estonia',          flag: code('ee'), priority: 82 },
  jersey:         { display: 'Jersey',           flag: code('je'), priority: 83 },
  faroeislands:   { display: 'Kepulauan Faroe',  flag: code('fo'), priority: 84 },

  // ─── Southern Europe ───────────────────────────────────────────────────
  greece:         { display: 'Yunani',           flag: code('gr'), priority: 85 },
  poland:         { display: 'Polandia',         flag: code('pl'), priority: 86 },
  czech:          { display: 'Ceko',             flag: code('cz'), priority: 87 },
  slovakia:       { display: 'Slovakia',         flag: code('sk'), priority: 88 },
  hungary:        { display: 'Hungaria',         flag: code('hu'), priority: 89 },
  romania:        { display: 'Rumania',          flag: code('ro'), priority: 90 },
  bulgaria:       { display: 'Bulgaria',         flag: code('bg'), priority: 91 },
  serbia:         { display: 'Serbia',           flag: code('rs'), priority: 92 },
  croatia:        { display: 'Kroasia',          flag: code('hr'), priority: 93 },
  slovenia:       { display: 'Slovenia',         flag: code('si'), priority: 94 },
  albania:        { display: 'Albania',          flag: code('al'), priority: 95 },
  northmacedonia: { display: 'Makedonia Utara',  flag: code('mk'), priority: 96 },
  macedonia:      { display: 'Makedonia Utara',  flag: code('mk'), priority: 96 },
  montenegro:     { display: 'Montenegro',       flag: code('me'), priority: 97 },
  bosnia:         { display: 'Bosnia Herzegovina', flag: code('ba'), priority: 98 },
  kosovo:         { display: 'Kosovo',           flag: code('xk'), priority: 99 },
  malta:          { display: 'Malta',            flag: code('mt'), priority: 100 },
  cyprus:         { display: 'Siprus',           flag: code('cy'), priority: 101 },
  gibraltar:      { display: 'Gibraltar',        flag: code('gi'), priority: 102 },
  reunion:        { display: 'Reunion',          flag: code('re'), priority: 103 },

  // ─── North America ─────────────────────────────────────────────────────
  usa:            { display: 'Amerika Serikat',  flag: code('us'), priority: 110 },
  canada:         { display: 'Kanada',           flag: code('ca'), priority: 111 },
  mexico:         { display: 'Meksiko',          flag: code('mx'), priority: 112 },

  // ─── Central America & Caribbean ───────────────────────────────────────
  cuba:           { display: 'Kuba',             flag: code('cu'), priority: 115 },
  dominican:      { display: 'Republik Dominika', flag: code('do'), priority: 116 },
  jamaica:        { display: 'Jamaika',          flag: code('jm'), priority: 117 },
  haiti:          { display: 'Haiti',            flag: code('ht'), priority: 118 },
  panama:         { display: 'Panama',           flag: code('pa'), priority: 119 },
  costarica:      { display: 'Kosta Rika',       flag: code('cr'), priority: 120 },
  elsalvador:     { display: 'El Salvador',      flag: code('sv'), priority: 121 },
  guatemala:      { display: 'Guatemala',        flag: code('gt'), priority: 122 },
  honduras:       { display: 'Honduras',         flag: code('hn'), priority: 123 },
  nicaragua:      { display: 'Nikaragua',        flag: code('ni'), priority: 124 },
  trinidadtobago: { display: 'Trinidad dan Tobago', flag: code('tt'), priority: 125 },
  barbados:       { display: 'Barbados',         flag: code('bb'), priority: 126 },
  bahamas:        { display: 'Bahama',           flag: code('bs'), priority: 127 },
  belize:         { display: 'Belize',           flag: code('bz'), priority: 128 },
  aruba:          { display: 'Aruba',            flag: code('aw'), priority: 129 },
  guadeloupe:     { display: 'Guadeloupe',       flag: code('gp'), priority: 130 },
  saintlucia:     { display: 'Saint Lucia',      flag: code('lc'), priority: 131 },
  saintvincent:   { display: 'Saint Vincent',    flag: code('vc'), priority: 132 },
  saintkitts:     { display: 'Saint Kitts',      flag: code('kn'), priority: 133 },
  dominica:       { display: 'Dominika',         flag: code('dm'), priority: 134 },
  grenada:        { display: 'Grenada',          flag: code('gd'), priority: 135 },
  antigua:        { display: 'Antigua dan Barbuda', flag: code('ag'), priority: 136 },
  caymanislands:  { display: 'Kepulauan Cayman', flag: code('ky'), priority: 137 },
  puertorico:     { display: 'Puerto Riko',      flag: code('pr'), priority: 138 },
  anguilla:       { display: 'Anguilla',         flag: code('ai'), priority: 139 },
  montserrat:     { display: 'Montserrat',       flag: code('ms'), priority: 140 },
  frenchguiana:   { display: 'Guyana Prancis',   flag: code('gf'), priority: 141 },

  // ─── South America ─────────────────────────────────────────────────────
  brazil:         { display: 'Brasil',           flag: code('br'), priority: 150 },
  argentina:      { display: 'Argentina',        flag: code('ar'), priority: 151 },
  chile:          { display: 'Chili',            flag: code('cl'), priority: 152 },
  colombia:       { display: 'Kolombia',         flag: code('co'), priority: 153 },
  peru:           { display: 'Peru',             flag: code('pe'), priority: 154 },
  ecuador:        { display: 'Ekuador',          flag: code('ec'), priority: 155 },
  venezuela:      { display: 'Venezuela',        flag: code('ve'), priority: 156 },
  bolivia:        { display: 'Bolivia',          flag: code('bo'), priority: 157 },
  uruguay:        { display: 'Uruguay',          flag: code('uy'), priority: 158 },
  paraguay:       { display: 'Paraguay',         flag: code('py'), priority: 159 },
  suriname:       { display: 'Suriname',         flag: code('sr'), priority: 160 },
  guyana:         { display: 'Guyana',           flag: code('gy'), priority: 161 },

  // ─── Middle East ───────────────────────────────────────────────────────
  turkey:         { display: 'Turki',            flag: code('tr'), priority: 170 },
  uae:            { display: 'Uni Emirat Arab',  flag: code('ae'), priority: 171 },
  saudiarabia:    { display: 'Arab Saudi',       flag: code('sa'), priority: 172 },
  israel:         { display: 'Israel',           flag: code('il'), priority: 173 },
  palestine:      { display: 'Palestina',        flag: code('ps'), priority: 174 },
  jordan:         { display: 'Yordania',         flag: code('jo'), priority: 175 },
  lebanon:        { display: 'Libanon',          flag: code('lb'), priority: 176 },
  iraq:           { display: 'Irak',             flag: code('iq'), priority: 177 },
  iran:           { display: 'Iran',             flag: code('ir'), priority: 178 },
  qatar:          { display: 'Qatar',            flag: code('qa'), priority: 179 },
  kuwait:         { display: 'Kuwait',           flag: code('kw'), priority: 180 },
  bahrain:        { display: 'Bahrain',          flag: code('bh'), priority: 181 },
  oman:           { display: 'Oman',             flag: code('om'), priority: 182 },
  yemen:          { display: 'Yaman',            flag: code('ye'), priority: 183 },
  syria:          { display: 'Suriah',           flag: code('sy'), priority: 184 },

  // ─── North Africa ──────────────────────────────────────────────────────
  egypt:          { display: 'Mesir',            flag: code('eg'), priority: 190 },
  morocco:        { display: 'Maroko',           flag: code('ma'), priority: 191 },
  algeria:        { display: 'Aljazair',         flag: code('dz'), priority: 192 },
  tunisia:        { display: 'Tunisia',          flag: code('tn'), priority: 193 },
  libya:          { display: 'Libya',            flag: code('ly'), priority: 194 },
  sudan:          { display: 'Sudan',            flag: code('sd'), priority: 195 },
  southsudan:     { display: 'Sudan Selatan',    flag: code('ss'), priority: 196 },

  // ─── Sub-Saharan Africa ────────────────────────────────────────────────
  nigeria:        { display: 'Nigeria',          flag: code('ng'), priority: 200 },
  southafrica:    { display: 'Afrika Selatan',   flag: code('za'), priority: 201 },
  kenya:          { display: 'Kenya',            flag: code('ke'), priority: 202 },
  ghana:          { display: 'Ghana',            flag: code('gh'), priority: 203 },
  ethiopia:       { display: 'Ethiopia',         flag: code('et'), priority: 204 },
  tanzania:       { display: 'Tanzania',         flag: code('tz'), priority: 205 },
  uganda:         { display: 'Uganda',           flag: code('ug'), priority: 206 },
  rwanda:         { display: 'Rwanda',           flag: code('rw'), priority: 207 },
  senegal:        { display: 'Senegal',          flag: code('sn'), priority: 208 },
  cameroon:       { display: 'Kamerun',          flag: code('cm'), priority: 209 },
  ivorycoast:     { display: 'Pantai Gading',    flag: code('ci'), priority: 210 },
  madagascar:     { display: 'Madagaskar',       flag: code('mg'), priority: 211 },
  mozambique:     { display: 'Mozambik',         flag: code('mz'), priority: 212 },
  angola:         { display: 'Angola',           flag: code('ao'), priority: 213 },
  zimbabwe:       { display: 'Zimbabwe',         flag: code('zw'), priority: 214 },
  zambia:         { display: 'Zambia',           flag: code('zm'), priority: 215 },
  malawi:         { display: 'Malawi',           flag: code('mw'), priority: 216 },
  botswana:       { display: 'Botswana',         flag: code('bw'), priority: 217 },
  namibia:        { display: 'Namibia',          flag: code('na'), priority: 218 },
  mauritius:      { display: 'Mauritius',        flag: code('mu'), priority: 219 },
  seychelles:     { display: 'Seychelles',       flag: code('sc'), priority: 220 },
  mali:           { display: 'Mali',             flag: code('ml'), priority: 221 },
  burkinafaso:    { display: 'Burkina Faso',     flag: code('bf'), priority: 222 },
  niger:          { display: 'Niger',            flag: code('ne'), priority: 223 },
  chad:           { display: 'Chad',             flag: code('td'), priority: 224 },
  congo:          { display: 'Kongo',            flag: code('cg'), priority: 225 },
  gabon:          { display: 'Gabon',            flag: code('ga'), priority: 226 },
  guinea:         { display: 'Guinea',           flag: code('gn'), priority: 227 },
  sierraleone:    { display: 'Sierra Leone',     flag: code('sl'), priority: 228 },
  liberia:        { display: 'Liberia',          flag: code('lr'), priority: 229 },
  benin:          { display: 'Benin',            flag: code('bj'), priority: 230 },
  togo:           { display: 'Togo',             flag: code('tg'), priority: 231 },
  somalia:        { display: 'Somalia',          flag: code('so'), priority: 232 },
  eritrea:        { display: 'Eritrea',          flag: code('er'), priority: 233 },
  burundi:        { display: 'Burundi',          flag: code('bi'), priority: 234 },
  gambia:         { display: 'Gambia',           flag: code('gm'), priority: 235 },
  lesotho:        { display: 'Lesotho',          flag: code('ls'), priority: 236 },
  swaziland:      { display: 'Eswatini',         flag: code('sz'), priority: 237 },
  mauritania:     { display: 'Mauritania',       flag: code('mr'), priority: 238 },
  capeverde:      { display: 'Tanjung Verde',    flag: code('cv'), priority: 239 },
  guineabissau:   { display: 'Guinea-Bissau',    flag: code('gw'), priority: 240 },
  equatorialguinea: { display: 'Guinea Khatulistiwa', flag: code('gq'), priority: 241 },
  djibouti:       { display: 'Djibouti',         flag: code('dj'), priority: 242 },
  comoros:        { display: 'Komoro',           flag: code('km'), priority: 243 },
  saotome:        { display: 'Sao Tome',         flag: code('st'), priority: 244 },
  westernsahara:  { display: 'Sahara Barat',     flag: code('eh'), priority: 245 },
  centralafricanrepublic: { display: 'Republik Afrika Tengah', flag: code('cf'), priority: 246 },
  car:            { display: 'Republik Afrika Tengah', flag: code('cf'), priority: 246 },
  bermuda:        { display: 'Bermuda',          flag: code('bm'), priority: 247 },

  // ─── Oceania ───────────────────────────────────────────────────────────
  australia:      { display: 'Australia',        flag: code('au'), priority: 250 },
  newzealand:     { display: 'Selandia Baru',    flag: code('nz'), priority: 251 },
  png:            { display: 'Papua Nugini',     flag: code('pg'), priority: 252 },
  fiji:           { display: 'Fiji',             flag: code('fj'), priority: 253 },
  samoa:          { display: 'Samoa',            flag: code('ws'), priority: 254 },
  tonga:          { display: 'Tonga',            flag: code('to'), priority: 255 },
  solomonislands: { display: 'Kepulauan Solomon', flag: code('sb'), priority: 256 },
  newcaledonia:   { display: 'Kaledonia Baru',   flag: code('nc'), priority: 257 },
  papua:          { display: 'Papua Nugini',     flag: code('pg'), priority: 252 },
}

/** Pretty-print a country slug when the map has no entry. */
export function formatCountrySlug(slug: string): string {
  const known = COUNTRY_MAP[slug]
  if (known) return known.display
  return slug.charAt(0).toUpperCase() + slug.slice(1)
}

/** Best-effort 2-letter ISO code for any slug. Used as last-resort fallback. */
export function getCodeForCountry(slug: string): string {
  // Comprehensive mapping: slug → ISO 3166-1 alpha-2
  const known: Record<string, string> = {
    // Southeast Asia
    indonesia: 'id', malaysia: 'my', singapore: 'sg', philippines: 'ph',
    thailand: 'th', vietnam: 'vn', cambodia: 'kh', myanmar: 'mm', laos: 'la',
    brunei: 'bn', timorleste: 'tl',
    // East Asia
    china: 'cn', hongkong: 'hk', taiwan: 'tw', japan: 'jp', korea: 'kr',
    southkorea: 'kr', mongolia: 'mn', macao: 'mo', macau: 'mo', northkorea: 'kp',
    // South Asia
    india: 'in', pakistan: 'pk', bangladesh: 'bd', srilanka: 'lk', nepal: 'np',
    bhutan: 'bt', maldives: 'mv', afghanistan: 'af',
    // CIS & Central Asia
    russia: 'ru', ukraine: 'ua', kazakhstan: 'kz', belarus: 'by', uzbekistan: 'uz',
    kyrgyzstan: 'kg', tajikistan: 'tj', turkmenistan: 'tm', georgia: 'ge',
    armenia: 'am', azerbaijan: 'az', moldova: 'md',
    // Western Europe
    england: 'gb', uk: 'gb', germany: 'de', france: 'fr', italy: 'it',
    spain: 'es', netherlands: 'nl', belgium: 'be', portugal: 'pt', austria: 'at',
    switzerland: 'ch', ireland: 'ie', luxembourg: 'lu', monaco: 'mc', liechtenstein: 'li',
    // Northern Europe
    sweden: 'se', norway: 'no', denmark: 'dk', finland: 'fi', iceland: 'is',
    latvia: 'lv', lithuania: 'lt', estonia: 'ee', jersey: 'je', faroeislands: 'fo',
    // Southern & Eastern Europe
    greece: 'gr', poland: 'pl', czech: 'cz', slovakia: 'sk', hungary: 'hu',
    romania: 'ro', bulgaria: 'bg', serbia: 'rs', croatia: 'hr', slovenia: 'si',
    albania: 'al', northmacedonia: 'mk', macedonia: 'mk', montenegro: 'me',
    bosnia: 'ba', kosovo: 'xk', malta: 'mt', cyprus: 'cy', gibraltar: 'gi', reunion: 're',
    // North America
    usa: 'us', canada: 'ca', mexico: 'mx',
    // Central America & Caribbean
    cuba: 'cu', dominican: 'do', jamaica: 'jm', haiti: 'ht', panama: 'pa',
    costarica: 'cr', elsalvador: 'sv', guatemala: 'gt', honduras: 'hn',
    nicaragua: 'ni', trinidadtobago: 'tt', barbados: 'bb', bahamas: 'bs',
    belize: 'bz', aruba: 'aw', guadeloupe: 'gp', saintlucia: 'lc', saintvincent: 'vc',
    saintkitts: 'kn', dominica: 'dm', grenada: 'gd', antigua: 'ag',
    caymanislands: 'ky', puertorico: 'pr', anguilla: 'ai', montserrat: 'ms',
    frenchguiana: 'gf',
    // South America
    brazil: 'br', argentina: 'ar', chile: 'cl', colombia: 'co', peru: 'pe',
    ecuador: 'ec', venezuela: 've', bolivia: 'bo', uruguay: 'uy', paraguay: 'py',
    suriname: 'sr', guyana: 'gy',
    // Middle East
    turkey: 'tr', uae: 'ae', saudiarabia: 'sa', israel: 'il', palestine: 'ps',
    jordan: 'jo', lebanon: 'lb', iraq: 'iq', iran: 'ir', qatar: 'qa',
    kuwait: 'kw', bahrain: 'bh', oman: 'om', yemen: 'ye', syria: 'sy',
    // North Africa
    egypt: 'eg', morocco: 'ma', algeria: 'dz', tunisia: 'tn', libya: 'ly',
    sudan: 'sd', southsudan: 'ss',
    // Sub-Saharan Africa
    nigeria: 'ng', southafrica: 'za', kenya: 'ke', ghana: 'gh', ethiopia: 'et',
    tanzania: 'tz', uganda: 'ug', rwanda: 'rw', senegal: 'sn', cameroon: 'cm',
    ivorycoast: 'ci', madagascar: 'mg', mozambique: 'mz', angola: 'ao',
    zimbabwe: 'zw', zambia: 'zm', malawi: 'mw', botswana: 'bw', namibia: 'na',
    mauritius: 'mu', seychelles: 'sc', mali: 'ml', burkinafaso: 'bf', niger: 'ne',
    chad: 'td', congo: 'cg', gabon: 'ga', guinea: 'gn', sierraleone: 'sl',
    liberia: 'lr', benin: 'bj', togo: 'tg', somalia: 'so', eritrea: 'er',
    burundi: 'bi', gambia: 'gm', lesotho: 'ls', swaziland: 'sz', mauritania: 'mr',
    capeverde: 'cv', guineabissau: 'gw', equatorialguinea: 'gq', djibouti: 'dj',
    comoros: 'km', saotome: 'st', westernsahara: 'eh', centralafricanrepublic: 'cf',
    car: 'cf', bermuda: 'bm',
    // Oceania
    australia: 'au', newzealand: 'nz', png: 'pg', fiji: 'fj', samoa: 'ws',
    tonga: 'to', solomonislands: 'sb', newcaledonia: 'nc', papua: 'pg',
  }
  return known[slug] || slug.slice(0, 2)
}

/** Get the flagcdn URL for a given ISO code. */
export function getFlagUrl(isoCode: string): string {
  if (!isoCode || isoCode.length < 2) return code('xx')
  return code(isoCode.toLowerCase().slice(0, 2))
}

/** Check if a country slug is in our map */
export function hasCountry(slug: string): boolean {
  return slug in COUNTRY_MAP
}
