"""Photos et liens des espèces de la page pêche.

Lancé à la main par le workflow « Photos des espèces » (GitHub Actions),
jamais par le site. Pour chaque espèce de bivouac88/peche/poissons.json :
  - cherche le taxon dans Wikidata (nom scientifique) : photo Commons,
    identifiant TAXREF (fiche INPN) et article Wikipédia en français ;
  - télécharge la photo en 480 px, la range dans bivouac88/peche/photos/wiki/<slug>.webp ;
  - écrit bivouac88/peche/especes-infos.json : liens, photo, auteur et licence.

CHOIX_PHOTO remplace la photo proposée par Wikidata quand elle ne montre
pas bien l'espèce (relu à l'œil le 29 novembre 2026).
"""
import io, json, os, re, sys, time, unicodedata, urllib.parse, urllib.request
from PIL import Image

RACINE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UA = {'User-Agent': 'especes-photos-script/1.0 (GitHub Actions; one-shot)'}
LARGEUR = 480

# nom scientifique -> fichier Commons à utiliser à la place, ou '' pour aucune photo
CHOIX_PHOTO = json.load(open(os.path.join(RACINE, '.github/scripts/choix-photos.json'), encoding='utf-8'))


def slug(s):
    s = unicodedata.normalize('NFD', s)
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn').lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


def http(url, data=None, accept=None):
    h = dict(UA)
    if accept: h['Accept'] = accept
    if data is not None:
        h['Content-Type'] = 'application/x-www-form-urlencoded'
        data = urllib.parse.urlencode(data).encode()
    for essai in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=h), timeout=60) as r:
                return r.read()
        except Exception as e:
            print('  réessai', essai + 1, url[:90], e, file=sys.stderr)
            time.sleep(3 * (essai + 1))
    raise RuntimeError('échec ' + url)


def latin(n):
    return re.sub(r'\s*\(.*?\)\s*', '', n).strip()


especes = json.load(open(os.path.join(RACINE, 'bivouac88/peche/poissons.json'), encoding='utf-8'))['especes']
noms = sorted({latin(e[1]) for e in especes if e[1]})

q = ('SELECT ?nom ?item (SAMPLE(?img) AS ?image) (SAMPLE(?taxref) AS ?tx) (SAMPLE(?fr) AS ?frwiki) WHERE { '
     'VALUES ?nom { ' + ' '.join('"%s"' % n for n in noms) + ' } ?item wdt:P225 ?nom . '
     'OPTIONAL { ?item wdt:P18 ?img } OPTIONAL { ?item wdt:P3186 ?taxref } '
     'OPTIONAL { ?a schema:about ?item ; schema:isPartOf <https://fr.wikipedia.org/> ; schema:name ?fr } '
     '} GROUP BY ?nom ?item')
res = json.loads(http('https://query.wikidata.org/sparql', {'query': q}, 'application/sparql-results+json'))
wd = {}
for b in res['results']['bindings']:
    x = {'img': urllib.parse.unquote(b['image']['value'].split('/')[-1]) if 'image' in b else '',
         'tx': b.get('tx', {}).get('value', ''), 'fr': b.get('frwiki', {}).get('value', '')}
    score = (4 if x['img'] else 0) + (2 if x['tx'] else 0) + (1 if x['fr'] else 0)
    n = b['nom']['value']
    if n not in wd or score > wd[n][0]:
        wd[n] = (score, x)

# Fichier Commons retenu pour chaque nom scientifique
fichiers = {}
for n in noms:
    f = CHOIX_PHOTO.get(n, wd.get(n, (0, {}))[1].get('img', ''))
    if f: fichiers[n] = f.replace(' ', '_')

# Métadonnées Commons par paquets de 40
meta = {}
liste = sorted(set(fichiers.values()))
for i in range(0, len(liste), 40):
    titres = '|'.join('File:' + f for f in liste[i:i + 40])
    u = ('https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo'
         '&iiprop=url|extmetadata&iiurlwidth=%d&iiextmetadatafilter=Artist|LicenseShortName&titles=%s'
         % (LARGEUR, urllib.parse.quote(titres)))
    d = json.loads(http(u))
    norm = {x['to']: x['from'] for x in d['query'].get('normalized', [])}
    for p in d['query']['pages'].values():
        ii = (p.get('imageinfo') or [None])[0]
        if not ii: continue
        m = ii.get('extmetadata', {})
        auteur = re.sub(r'<[^>]+>', '', m.get('Artist', {}).get('value', ''))
        auteur = re.sub(r'No machine-readable author provided\.\s*|\s*assumed \(based on copyright claims\)\.?|\(c\)\s*|, some rights reserved.*$', '', auteur, flags=re.I)
        auteur = re.sub(r'\s+', ' ', auteur).strip()
        if len(auteur) > 50: auteur = auteur[:50].rsplit(' ', 1)[0] + '…'
        cle = norm.get(p['title'], p['title'])[5:].replace(' ', '_')
        meta[cle] = {'thumb': ii.get('thumburl') or ii['url'], 'page': ii['descriptionurl'],
                     'auteur': auteur, 'licence': m.get('LicenseShortName', {}).get('value', '')}

dossier = os.path.join(RACINE, 'bivouac88/peche/photos/wiki')
os.makedirs(dossier, exist_ok=True)
infos, faites = {}, {}
for e in especes:
    s = slug(e[0]); n = latin(e[1])
    x = wd.get(n, (0, {}))[1]
    fiche = {}
    if x.get('tx'): fiche['inpn'] = 'https://inpn.mnhn.fr/espece/cd_nom/' + x['tx']
    if x.get('fr'): fiche['wiki'] = 'https://fr.wikipedia.org/wiki/' + urllib.parse.quote(x['fr'].replace(' ', '_'))
    f = fichiers.get(n)
    mt = meta.get(f) if f else None
    if mt:
        chemin = 'photos/wiki/' + s + '.webp'
        if f not in faites:
            im = Image.open(io.BytesIO(http(mt['thumb']))).convert('RGB')
            if im.width > LARGEUR:
                im = im.resize((LARGEUR, round(im.height * LARGEUR / im.width)), Image.LANCZOS)
            im.save(os.path.join(RACINE, 'bivouac88', 'peche', chemin), 'WEBP', quality=78, method=6)
            faites[f] = chemin
            time.sleep(0.3)
        else:
            # même photo pour deux noms français : on copie le fichier
            with open(os.path.join(RACINE, 'bivouac88', 'peche', faites[f]), 'rb') as a, open(os.path.join(RACINE, 'bivouac88', 'peche', chemin), 'wb') as b:
                b.write(a.read())
        fiche.update({'photo': chemin, 'auteur': mt['auteur'], 'licence': mt['licence'], 'source': mt['page']})
    infos[s] = fiche
    print(s, '·', 'photo' if 'photo' in fiche else 'SANS photo', '·', 'inpn' if 'inpn' in fiche else '-', '·', 'wiki' if 'wiki' in fiche else '-')

with open(os.path.join(RACINE, 'bivouac88/peche/especes-infos.json'), 'w', encoding='utf-8') as o:
    json.dump({'maj': time.strftime('%Y-%m-%d'), 'especes': infos}, o, ensure_ascii=False, separators=(',', ':'))
print(len(infos), 'espèces,', sum('photo' in v for v in infos.values()), 'photos')
