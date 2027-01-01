"""Build a historical index. Run from the repository root with Python 3."""
import json, re, sys, urllib.request
from pathlib import Path
from collections import defaultdict

def get(url, filename):
    if len(sys.argv)>1:
        return json.loads((Path(sys.argv[1])/filename).read_bytes())
    with urllib.request.urlopen(url, timeout=60) as response:
        return json.load(response)

def identity(name):
    return re.sub(r'[^a-z0-9]+','',name.lower())

years = defaultdict(set)
for org in get("https://api.gsocorganizations.dev/organizations.json","history"):
    years[identity(org['name'])].update(int(y) for y in org['years'] if 2016<=int(y)<2022)

for year in range(2022,2027):
    current=get(f"https://summerofcode.withgoogle.com/api/program/{year}/organizations/",str(year))
    for org in current:
        years[identity(org['name'])].add(year)

def https(link):
    return link if link and link.startswith("https://") else None

result=[]
for org in current:
    name=org['name']
    result.append(dict(name=name,slug=org['slug'],years=sorted(years[identity(name)]),
        skills=sorted({s.strip().lower() for s in org['tech_tags']}),
        topics=org['topic_tags'][:4],category=org['categories'][0] if org['categories'] else 'Other',
        site=https(org['website_url']),source=https(org['source_code']),guide=https(org['contributor_guidance_url']),
        ideas=https(org['ideas_link']),policy=https(org['ai_policy_url'])))
Path('lib/organizations.json').write_text(json.dumps(sorted(result,key=lambda x:x['name'].lower()),separators=(',',':'),ensure_ascii=False))
print(len(result),'organizations')
