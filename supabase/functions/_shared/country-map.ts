// @ts-nocheck
// Country mapping for NOKOS API — Maps country slugs to display names and flagcdn.com flag URLs
// Uses flagcdn.com PNG images via image proxy for consistent rendering across all devices.

export interface CountryInfo {
  display: string;
  flag: string;   // flagcdn.com URL (proxied through /api/image-proxy)
  priority: number;
}

// Helper: build a proxied flagcdn.com URL for a 2-letter ISO code
const f = (iso: string) => `/api/image-proxy?url=${encodeURIComponent(`https://flagcdn.com/w40/${iso}.png`)}`;

export const COUNTRY_MAP: Record<string, CountryInfo> = {
  // ─── Southeast Asia ────────────────────────────────────────────────────
  indonesia:      { display: 'Indonesia',         flag: f('id'), priority: 1 },
  malaysia:       { display: 'Malaysia',          flag: f('my'), priority: 2 },
  singapore:      { display: 'Singapura',         flag: f('sg'), priority: 3 },
  philippines:    { display: 'Filipina',          flag: f('ph'), priority: 4 },
  thailand:       { display: 'Thailand',          flag: f('th'), priority: 5 },
  vietnam:        { display: 'Vietnam',           flag: f('vn'), priority: 6 },
  cambodia:       { display: 'Kamboja',           flag: f('kh'), priority: 7 },
  myanmar:        { display: 'Myanmar',           flag: f('mm'), priority: 8 },
  laos:           { display: 'Laos',              flag: f('la'), priority: 9 },
  brunei:         { display: 'Brunei',            flag: f('bn'), priority: 10 },
  timorleste:     { display: 'Timor Leste',       flag: f('tl'), priority: 11 },

  // ─── East Asia ─────────────────────────────────────────────────────────
  china:          { display: 'China',             flag: f('cn'), priority: 20 },
  hongkong:       { display: 'Hong Kong',         flag: f('hk'), priority: 21 },
  taiwan:         { display: 'Taiwan',            flag: f('tw'), priority: 22 },
  japan:          { display: 'Jepang',            flag: f('jp'), priority: 23 },
  korea:          { display: 'Korea Selatan',     flag: f('kr'), priority: 24 },
  southkorea:     { display: 'Korea Selatan',     flag: f('kr'), priority: 24 },
  mongolia:       { display: 'Mongolia',          flag: f('mn'), priority: 25 },
  macao:          { display: 'Makau',             flag: f('mo'), priority: 26 },
  macau:          { display: 'Makau',             flag: f('mo'), priority: 26 },
  northkorea:     { display: 'Korea Utara',       flag: f('kp'), priority: 27 },

  // ─── South Asia ────────────────────────────────────────────────────────
  india:          { display: 'India',             flag: f('in'), priority: 30 },
  pakistan:       { display: 'Pakistan',          flag: f('pk'), priority: 31 },
  bangladesh:     { display: 'Bangladesh',        flag: f('bd'), priority: 32 },
  srilanka:       { display: 'Sri Lanka',         flag: f('lk'), priority: 33 },
  nepal:          { display: 'Nepal',             flag: f('np'), priority: 34 },
  bhutan:         { display: 'Bhutan',            flag: f('bt'), priority: 35 },
  maldives:       { display: 'Maladewa',          flag: f('mv'), priority: 36 },
  afghanistan:    { display: 'Afganistan',        flag: f('af'), priority: 37 },

  // ─── Central Asia & CIS ────────────────────────────────────────────────
  russia:         { display: 'Rusia',             flag: f('ru'), priority: 40 },
  ukraine:        { display: 'Ukraina',           flag: f('ua'), priority: 41 },
  kazakhstan:     { display: 'Kazakhstan',        flag: f('kz'), priority: 42 },
  belarus:        { display: 'Belarus',           flag: f('by'), priority: 43 },
  uzbekistan:     { display: 'Uzbekistan',        flag: f('uz'), priority: 44 },
  kyrgyzstan:     { display: 'Kirgistan',         flag: f('kg'), priority: 45 },
  tajikistan:     { display: 'Tajikistan',        flag: f('tj'), priority: 46 },
  turkmenistan:   { display: 'Turkmenistan',      flag: f('tm'), priority: 47 },
  georgia:        { display: 'Georgia',           flag: f('ge'), priority: 48 },
  armenia:        { display: 'Armenia',           flag: f('am'), priority: 49 },
  azerbaijan:     { display: 'Azerbaijan',        flag: f('az'), priority: 50 },
  moldova:        { display: 'Moldova',           flag: f('md'), priority: 51 },

  // ─── Western Europe ────────────────────────────────────────────────────
  england:        { display: 'Inggris',           flag: f('gb'), priority: 60 },
  uk:             { display: 'Inggris',           flag: f('gb'), priority: 60 },
  germany:        { display: 'Jerman',            flag: f('de'), priority: 61 },
  france:         { display: 'Prancis',           flag: f('fr'), priority: 62 },
  italy:          { display: 'Italia',            flag: f('it'), priority: 63 },
  spain:          { display: 'Spanyol',           flag: f('es'), priority: 64 },
  netherlands:    { display: 'Belanda',           flag: f('nl'), priority: 65 },
  belgium:        { display: 'Belgia',            flag: f('be'), priority: 66 },
  portugal:       { display: 'Portugal',          flag: f('pt'), priority: 67 },
  austria:        { display: 'Austria',           flag: f('at'), priority: 68 },
  switzerland:    { display: 'Swiss',             flag: f('ch'), priority: 69 },
  ireland:        { display: 'Irlandia',          flag: f('ie'), priority: 70 },
  luxembourg:     { display: 'Luksemburg',        flag: f('lu'), priority: 71 },
  monaco:         { display: 'Monako',            flag: f('mc'), priority: 72 },
  liechtenstein:  { display: 'Liechtenstein',     flag: f('li'), priority: 73 },

  // ─── Northern Europe ───────────────────────────────────────────────────
  sweden:         { display: 'Swedia',            flag: f('se'), priority: 75 },
  norway:         { display: 'Norwegia',          flag: f('no'), priority: 76 },
  denmark:        { display: 'Denmark',           flag: f('dk'), priority: 77 },
  finland:        { display: 'Finlandia',         flag: f('fi'), priority: 78 },
  iceland:        { display: 'Islandia',          flag: f('is'), priority: 79 },
  latvia:         { display: 'Latvia',            flag: f('lv'), priority: 80 },
  lithuania:      { display: 'Lithuania',         flag: f('lt'), priority: 81 },
  estonia:        { display: 'Estonia',           flag: f('ee'), priority: 82 },
  jersey:         { display: 'Jersey',            flag: f('je'), priority: 83 },
  faroeislands:   { display: 'Kepulauan Faroe',   flag: f('fo'), priority: 84 },

  // ─── Southern & Eastern Europe ─────────────────────────────────────────
  greece:         { display: 'Yunani',            flag: f('gr'), priority: 85 },
  poland:         { display: 'Polandia',          flag: f('pl'), priority: 86 },
  czech:          { display: 'Ceko',              flag: f('cz'), priority: 87 },
  slovakia:       { display: 'Slovakia',          flag: f('sk'), priority: 88 },
  hungary:        { display: 'Hungaria',           flag: f('hu'), priority: 89 },
  romania:        { display: 'Rumania',           flag: f('ro'), priority: 90 },
  bulgaria:       { display: 'Bulgaria',          flag: f('bg'), priority: 91 },
  serbia:         { display: 'Serbia',            flag: f('rs'), priority: 92 },
  croatia:        { display: 'Kroasia',           flag: f('hr'), priority: 93 },
  slovenia:       { display: 'Slovenia',          flag: f('si'), priority: 94 },
  albania:        { display: 'Albania',           flag: f('al'), priority: 95 },
  northmacedonia: { display: 'Makedonia Utara',   flag: f('mk'), priority: 96 },
  macedonia:      { display: 'Makedonia Utara',   flag: f('mk'), priority: 96 },
  montenegro:     { display: 'Montenegro',        flag: f('me'), priority: 97 },
  bosnia:         { display: 'Bosnia Herzegovina', flag: f('ba'), priority: 98 },
  kosovo:         { display: 'Kosovo',            flag: f('xk'), priority: 99 },
  malta:          { display: 'Malta',             flag: f('mt'), priority: 100 },
  cyprus:         { display: 'Siprus',            flag: f('cy'), priority: 101 },
  gibraltar:      { display: 'Gibraltar',         flag: f('gi'), priority: 102 },
  reunion:        { display: 'Reunion',           flag: f('re'), priority: 103 },

  // ─── North America ─────────────────────────────────────────────────────
  usa:            { display: 'Amerika Serikat',   flag: f('us'), priority: 110 },
  canada:         { display: 'Kanada',            flag: f('ca'), priority: 111 },
  mexico:         { display: 'Meksiko',           flag: f('mx'), priority: 112 },

  // ─── Central America & Caribbean ───────────────────────────────────────
  cuba:           { display: 'Kuba',              flag: f('cu'), priority: 115 },
  dominican:      { display: 'Republik Dominika', flag: f('do'), priority: 116 },
  jamaica:        { display: 'Jamaika',           flag: f('jm'), priority: 117 },
  haiti:          { display: 'Haiti',             flag: f('ht'), priority: 118 },
  panama:         { display: 'Panama',            flag: f('pa'), priority: 119 },
  costarica:      { display: 'Kosta Rika',        flag: f('cr'), priority: 120 },
  elsalvador:     { display: 'El Salvador',       flag: f('sv'), priority: 121 },
  guatemala:      { display: 'Guatemala',         flag: f('gt'), priority: 122 },
  honduras:       { display: 'Honduras',          flag: f('hn'), priority: 123 },
  nicaragua:      { display: 'Nikaragua',         flag: f('ni'), priority: 124 },
  trinidadtobago: { display: 'Trinidad dan Tobago', flag: f('tt'), priority: 125 },
  trinidad:       { display: 'Trinidad dan Tobago', flag: f('tt'), priority: 125 },
  barbados:       { display: 'Barbados',          flag: f('bb'), priority: 126 },
  bahamas:        { display: 'Bahama',            flag: f('bs'), priority: 127 },
  belize:         { display: 'Belize',            flag: f('bz'), priority: 128 },
  aruba:          { display: 'Aruba',             flag: f('aw'), priority: 129 },
  guadeloupe:     { display: 'Guadeloupe',        flag: f('gp'), priority: 130 },
  saintlucia:     { display: 'Saint Lucia',       flag: f('lc'), priority: 131 },
  saintvincent:   { display: 'Saint Vincent',     flag: f('vc'), priority: 132 },
  saintkitts:     { display: 'Saint Kitts',       flag: f('kn'), priority: 133 },
  dominica:       { display: 'Dominika',          flag: f('dm'), priority: 134 },
  grenada:        { display: 'Grenada',           flag: f('gd'), priority: 135 },
  antigua:        { display: 'Antigua dan Barbuda', flag: f('ag'), priority: 136 },
  caymanislands:  { display: 'Kepulauan Cayman',  flag: f('ky'), priority: 137 },
  puertorico:     { display: 'Puerto Riko',       flag: f('pr'), priority: 138 },
  anguilla:       { display: 'Anguilla',          flag: f('ai'), priority: 139 },
  montserrat:     { display: 'Montserrat',        flag: f('ms'), priority: 140 },
  frenchguiana:   { display: 'Guyana Prancis',    flag: f('gf'), priority: 141 },

  // ─── South America ─────────────────────────────────────────────────────
  brazil:         { display: 'Brasil',            flag: f('br'), priority: 150 },
  argentina:      { display: 'Argentina',         flag: f('ar'), priority: 151 },
  chile:          { display: 'Chili',             flag: f('cl'), priority: 152 },
  colombia:       { display: 'Kolombia',          flag: f('co'), priority: 153 },
  peru:           { display: 'Peru',              flag: f('pe'), priority: 154 },
  ecuador:        { display: 'Ekuador',           flag: f('ec'), priority: 155 },
  venezuela:      { display: 'Venezuela',         flag: f('ve'), priority: 156 },
  bolivia:        { display: 'Bolivia',           flag: f('bo'), priority: 157 },
  uruguay:        { display: 'Uruguay',           flag: f('uy'), priority: 158 },
  paraguay:       { display: 'Paraguay',          flag: f('py'), priority: 159 },
  suriname:       { display: 'Suriname',          flag: f('sr'), priority: 160 },
  guyana:         { display: 'Guyana',            flag: f('gy'), priority: 161 },

  // ─── Middle East ───────────────────────────────────────────────────────
  turkey:         { display: 'Turki',             flag: f('tr'), priority: 170 },
  uae:            { display: 'Uni Emirat Arab',   flag: f('ae'), priority: 171 },
  saudiarabia:    { display: 'Arab Saudi',        flag: f('sa'), priority: 172 },
  israel:         { display: 'Israel',            flag: f('il'), priority: 173 },
  palestine:      { display: 'Palestina',         flag: f('ps'), priority: 174 },
  jordan:         { display: 'Yordania',          flag: f('jo'), priority: 175 },
  lebanon:        { display: 'Libanon',           flag: f('lb'), priority: 176 },
  iraq:           { display: 'Irak',              flag: f('iq'), priority: 177 },
  iran:           { display: 'Iran',              flag: f('ir'), priority: 178 },
  qatar:          { display: 'Qatar',             flag: f('qa'), priority: 179 },
  kuwait:         { display: 'Kuwait',            flag: f('kw'), priority: 180 },
  bahrain:        { display: 'Bahrain',           flag: f('bh'), priority: 181 },
  oman:           { display: 'Oman',              flag: f('om'), priority: 182 },
  yemen:          { display: 'Yaman',             flag: f('ye'), priority: 183 },
  syria:          { display: 'Suriah',            flag: f('sy'), priority: 184 },

  // ─── North Africa ──────────────────────────────────────────────────────
  egypt:          { display: 'Mesir',             flag: f('eg'), priority: 190 },
  morocco:        { display: 'Maroko',            flag: f('ma'), priority: 191 },
  algeria:        { display: 'Aljazair',          flag: f('dz'), priority: 192 },
  tunisia:        { display: 'Tunisia',           flag: f('tn'), priority: 193 },
  libya:          { display: 'Libya',             flag: f('ly'), priority: 194 },
  sudan:          { display: 'Sudan',             flag: f('sd'), priority: 195 },
  southsudan:     { display: 'Sudan Selatan',     flag: f('ss'), priority: 196 },

  // ─── Sub-Saharan Africa ────────────────────────────────────────────────
  nigeria:        { display: 'Nigeria',           flag: f('ng'), priority: 200 },
  southafrica:    { display: 'Afrika Selatan',    flag: f('za'), priority: 201 },
  kenya:          { display: 'Kenya',             flag: f('ke'), priority: 202 },
  ghana:          { display: 'Ghana',             flag: f('gh'), priority: 203 },
  ethiopia:       { display: 'Ethiopia',          flag: f('et'), priority: 204 },
  tanzania:       { display: 'Tanzania',          flag: f('tz'), priority: 205 },
  uganda:         { display: 'Uganda',            flag: f('ug'), priority: 206 },
  rwanda:         { display: 'Rwanda',            flag: f('rw'), priority: 207 },
  senegal:        { display: 'Senegal',           flag: f('sn'), priority: 208 },
  cameroon:       { display: 'Kamerun',           flag: f('cm'), priority: 209 },
  ivorycoast:     { display: 'Pantai Gading',     flag: f('ci'), priority: 210 },
  madagascar:     { display: 'Madagaskar',        flag: f('mg'), priority: 211 },
  mozambique:     { display: 'Mozambik',          flag: f('mz'), priority: 212 },
  angola:         { display: 'Angola',            flag: f('ao'), priority: 213 },
  zimbabwe:       { display: 'Zimbabwe',          flag: f('zw'), priority: 214 },
  zambia:         { display: 'Zambia',            flag: f('zm'), priority: 215 },
  malawi:         { display: 'Malawi',            flag: f('mw'), priority: 216 },
  botswana:       { display: 'Botswana',          flag: f('bw'), priority: 217 },
  namibia:        { display: 'Namibia',           flag: f('na'), priority: 218 },
  mauritius:      { display: 'Mauritius',         flag: f('mu'), priority: 219 },
  seychelles:     { display: 'Seychelles',        flag: f('sc'), priority: 220 },
  mali:           { display: 'Mali',              flag: f('ml'), priority: 221 },
  burkinafaso:    { display: 'Burkina Faso',      flag: f('bf'), priority: 222 },
  niger:          { display: 'Niger',             flag: f('ne'), priority: 223 },
  chad:           { display: 'Chad',              flag: f('td'), priority: 224 },
  congo:          { display: 'Kongo',             flag: f('cg'), priority: 225 },
  gabon:          { display: 'Gabon',             flag: f('ga'), priority: 226 },
  guinea:         { display: 'Guinea',            flag: f('gn'), priority: 227 },
  sierraleone:    { display: 'Sierra Leone',      flag: f('sl'), priority: 228 },
  liberia:        { display: 'Liberia',           flag: f('lr'), priority: 229 },
  benin:          { display: 'Benin',             flag: f('bj'), priority: 230 },
  togo:           { display: 'Togo',              flag: f('tg'), priority: 231 },
  somalia:        { display: 'Somalia',           flag: f('so'), priority: 232 },
  eritrea:        { display: 'Eritrea',           flag: f('er'), priority: 233 },
  burundi:        { display: 'Burundi',           flag: f('bi'), priority: 234 },
  gambia:         { display: 'Gambia',            flag: f('gm'), priority: 235 },
  lesotho:        { display: 'Lesotho',           flag: f('ls'), priority: 236 },
  swaziland:      { display: 'Eswatini',          flag: f('sz'), priority: 237 },
  mauritania:     { display: 'Mauritania',        flag: f('mr'), priority: 238 },
  capeverde:      { display: 'Tanjung Verde',     flag: f('cv'), priority: 239 },
  guineabissau:   { display: 'Guinea-Bissau',     flag: f('gw'), priority: 240 },
  equatorialguinea: { display: 'Guinea Khatulistiwa', flag: f('gq'), priority: 241 },
  djibouti:       { display: 'Djibouti',          flag: f('dj'), priority: 242 },
  comoros:        { display: 'Komoro',            flag: f('km'), priority: 243 },
  saotome:        { display: 'Sao Tome',          flag: f('st'), priority: 244 },
  westernsahara:  { display: 'Sahara Barat',      flag: f('eh'), priority: 245 },
  centralafricanrepublic: { display: 'Republik Afrika Tengah', flag: f('cf'), priority: 246 },
  car:            { display: 'Republik Afrika Tengah', flag: f('cf'), priority: 246 },
  bermuda:        { display: 'Bermuda',           flag: f('bm'), priority: 247 },

  // ─── Oceania ───────────────────────────────────────────────────────────
  australia:      { display: 'Australia',         flag: f('au'), priority: 250 },
  newzealand:     { display: 'Selandia Baru',     flag: f('nz'), priority: 251 },
  png:            { display: 'Papua Nugini',      flag: f('pg'), priority: 252 },
  fiji:           { display: 'Fiji',              flag: f('fj'), priority: 253 },
  samoa:          { display: 'Samoa',             flag: f('ws'), priority: 254 },
  tonga:          { display: 'Tonga',             flag: f('to'), priority: 255 },
  solomonislands: { display: 'Kepulauan Solomon',  flag: f('sb'), priority: 256 },
  newcaledonia:   { display: 'Kaledonia Baru',    flag: f('nc'), priority: 257 },
  papua:          { display: 'Papua Nugini',      flag: f('pg'), priority: 252 },

  // ─── Special ───────────────────────────────────────────────────────────
  any:            { display: 'Semua Negara',      flag: f('xx'), priority: 0 },
  other:          { display: 'Negara Lain',       flag: f('xx'), priority: 999 },
};

// ISO code lookup for fallback flag generation
const SLUG_TO_ISO: Record<string, string> = {
  indonesia:'id', malaysia:'my', singapore:'sg', philippines:'ph', thailand:'th',
  vietnam:'vn', cambodia:'kh', myanmar:'mm', laos:'la', brunei:'bn', timorleste:'tl',
  china:'cn', hongkong:'hk', taiwan:'tw', japan:'jp', korea:'kr', southkorea:'kr',
  mongolia:'mn', macao:'mo', macau:'mo', northkorea:'kp',
  india:'in', pakistan:'pk', bangladesh:'bd', srilanka:'lk', nepal:'np', bhutan:'bt',
  maldives:'mv', afghanistan:'af',
  russia:'ru', ukraine:'ua', kazakhstan:'kz', belarus:'by', uzbekistan:'uz',
  kyrgyzstan:'kg', tajikistan:'tj', turkmenistan:'tm', georgia:'ge', armenia:'am',
  azerbaijan:'az', moldova:'md',
  england:'gb', uk:'gb', germany:'de', france:'fr', italy:'it', spain:'es',
  netherlands:'nl', belgium:'be', portugal:'pt', austria:'at', switzerland:'ch',
  ireland:'ie', luxembourg:'lu', monaco:'mc', liechtenstein:'li',
  sweden:'se', norway:'no', denmark:'dk', finland:'fi', iceland:'is', latvia:'lv',
  lithuania:'lt', estonia:'ee', jersey:'je', faroeislands:'fo',
  greece:'gr', poland:'pl', czech:'cz', slovakia:'sk', hungary:'hu', romania:'ro',
  bulgaria:'bg', serbia:'rs', croatia:'hr', slovenia:'si', albania:'al',
  northmacedonia:'mk', macedonia:'mk', montenegro:'me', bosnia:'ba', kosovo:'xk',
  malta:'mt', cyprus:'cy', gibraltar:'gi', reunion:'re',
  usa:'us', canada:'ca', mexico:'mx',
  cuba:'cu', dominican:'do', jamaica:'jm', haiti:'ht', panama:'pa', costarica:'cr',
  elsalvador:'sv', guatemala:'gt', honduras:'hn', nicaragua:'ni', trinidadtobago:'tt',
  trinidad:'tt', barbados:'bb', bahamas:'bs', belize:'bz', aruba:'aw', guadeloupe:'gp',
  saintlucia:'lc', saintvincent:'vc', saintkitts:'kn', dominica:'dm', grenada:'gd',
  antigua:'ag', caymanislands:'ky', puertorico:'pr', anguilla:'ai', montserrat:'ms',
  frenchguiana:'gf',
  brazil:'br', argentina:'ar', chile:'cl', colombia:'co', peru:'pe', ecuador:'ec',
  venezuela:'ve', bolivia:'bo', uruguay:'uy', paraguay:'py', suriname:'sr', guyana:'gy',
  turkey:'tr', uae:'ae', saudiarabia:'sa', israel:'il', palestine:'ps', jordan:'jo',
  lebanon:'lb', iraq:'iq', iran:'ir', qatar:'qa', kuwait:'kw', bahrain:'bh',
  oman:'om', yemen:'ye', syria:'sy',
  egypt:'eg', morocco:'ma', algeria:'dz', tunisia:'tn', libya:'ly', sudan:'sd',
  southsudan:'ss',
  nigeria:'ng', southafrica:'za', kenya:'ke', ghana:'gh', ethiopia:'et', tanzania:'tz',
  uganda:'ug', rwanda:'rw', senegal:'sn', cameroon:'cm', ivorycoast:'ci',
  madagascar:'mg', mozambique:'mz', angola:'ao', zimbabwe:'zw', zambia:'zm',
  malawi:'mw', botswana:'bw', namibia:'na', mauritius:'mu', seychelles:'sc',
  mali:'ml', burkinafaso:'bf', niger:'ne', chad:'td', congo:'cg', gabon:'ga',
  guinea:'gn', sierraleone:'sl', liberia:'lr', benin:'bj', togo:'tg', somalia:'so',
  eritrea:'er', burundi:'bi', gambia:'gm', lesotho:'ls', swaziland:'sz',
  mauritania:'mr', capeverde:'cv', guineabissau:'gw', equatorialguinea:'gq',
  djibouti:'dj', comoros:'km', saotome:'st', westernsahara:'eh',
  centralafricanrepublic:'cf', car:'cf', bermuda:'bm',
  australia:'au', newzealand:'nz', png:'pg', fiji:'fj', samoa:'ws', tonga:'to',
  solomonislands:'sb', newcaledonia:'nc', papua:'pg',
};

export function getCountryInfo(code: string): CountryInfo {
  const normalizedCode = code.toLowerCase().replace(/\s+/g, '');
  if (COUNTRY_MAP[normalizedCode]) return COUNTRY_MAP[normalizedCode];
  
  // Fallback: generate a flag URL from the ISO code
  const iso = SLUG_TO_ISO[normalizedCode] || normalizedCode.slice(0, 2);
  return { 
    display: code.charAt(0).toUpperCase() + code.slice(1).toLowerCase(),
    flag: f(iso),
    priority: 999
  };
}

export function getCountryFlag(code: string): string {
  return getCountryInfo(code).flag;
}

export function getCountryDisplay(code: string): string {
  return getCountryInfo(code).display;
}

// Sort countries by priority (Indonesia first, then others)
export function sortCountriesByPriority(countries: string[]): string[] {
  return [...countries].sort((a, b) => {
    const priorityA = getCountryInfo(a).priority;
    const priorityB = getCountryInfo(b).priority;
    return priorityA - priorityB;
  });
}

// Get top N countries by priority
export function getTopCountries(countries: string[], limit: number = 10): string[] {
  return sortCountriesByPriority(countries).slice(0, limit);
}

// Check if a country is in Southeast Asia (priority market)
export function isSEACountry(code: string): boolean {
  const seaCountries = ['indonesia', 'malaysia', 'singapore', 'philippines', 'thailand', 'vietnam', 'cambodia', 'myanmar', 'laos', 'brunei'];
  return seaCountries.includes(code.toLowerCase());
}
