"""Rebuild owned offline asset byte ledger from active registries (no network)."""
import hashlib,json,pathlib,re
root=pathlib.Path(__file__).resolve().parents[2]
def records(file,ext):
    text=(root/file).read_text().split('export type DrillDemoEntry')[0]
    return {m[1] or m[2]: m[3] for m in re.finditer(r'^  (?:"([^"]+)"|([\w-]+)): \{\n(?:(?!^  \},).)*?source: require\("\.\./\.\./(assets/[^\"]+\.'+ext+r')"\)',text,re.M|re.S)}
videos=records('src/data/drill-demos.ts','mp4')|records('src/data/drill-direct-demos.ts','mp4')
photos=records('src/data/drill-media.ts','webp')
# Legacy library rows explicitly use the sole/slalom filmed posters.
for key,path in records('src/data/drill-demos.ts','mp4').items(): photos[key]=path.replace('.mp4','-poster.jpg')
assets={}
posters={key:path.replace('.mp4','-poster.jpg') for key,path in videos.items()}
for kind,mapping in [('photo',photos),('video',videos),('poster',posters)]:
    for id,path in mapping.items():
        raw=(root/path).read_bytes()
        entry=assets.setdefault(path,dict(file=path,kind=kind,bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest(),drillIds=[]))
        if id not in entry['drillIds']: entry['drillIds'].append(id)
result=dict(schemaVersion=1,reviewedOn='2026-11-16',delivery='native-bundle',assets=sorted(assets.values(),key=lambda x:x['file']))
(root/'src/offline/asset-ledger.json').write_text(json.dumps(result,indent=2)+'\n')
