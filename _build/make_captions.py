# Builds _build/photography-captions.json from the reviewed alt-text page data.
import json, datetime, re
rows = json.load(open('/home/claude/alt-review/photos.json'))
S = json.load(open('/home/claude/alt-review/saved2.json'))
X = json.load(open('/tmp/photo/exif.json'))
PLACE = {
 'landscape-01':'Sauris, Italy','landscape-02':'Theseus Temple, Volksgarten, Vienna, Austria',
 'landscape-03':'Bandar Anzali, Iran','landscape-04':'Sauris, Italy',
 'landscape-05':'San Giorgio Maggiore, Venice, Italy','landscape-06':'Caspian coast, Gilan, Iran',
 'landscape-07':'Sauris, Italy','landscape-08':'Barcis, Italy','landscape-09':'Nur, Iran',
 'landscape-10':'Sauris, Italy','landscape-11':'Sauris, Italy','landscape-12':'Varzaneh, Iran',
 'people-03':'Gothenburg archipelago, Sweden','people-04':'Pesariis, Italy','people-07':'Pesariis, Italy',
 'people-08':'Prato Carnico, Italy','people-10':'Gothenburg, Sweden','people-11':'Roßwein, Germany',
 'people-06':'Sauris, Italy','people-02':'Istanbul, Turkey',
 'night-sky-01':'Pordenone, Italy','night-sky-02':'Gothenburg, Sweden','night-sky-03':'Gothenburg, Sweden',
 'night-sky-11':'Gothenburg, Sweden','cityscape-10':'Gothenburg, Sweden','cityscape-08':'Gothenburg, Sweden','night-sky-12':'Sauris, Italy',
 'cityscape-01':'Amsterdam, Netherlands','cityscape-02':'Pordenone, Italy','cityscape-03':'Vancouver, Canada',
 'cityscape-05':'Bosco Verticale, Milan, Italy','cityscape-06':'Hasan Abad Square, Tehran, Iran',
 'cityscape-07':'Dubai, United Arab Emirates','cityscape-09':'Tabriz, Iran',
 'cityscape-11':'Oscar Fredrik Church, Gothenburg, Sweden','cityscape-12':'Vancouver, Canada',
 'real-estate-01':'Meygoon, Iran','real-estate-09':'Meygoon, Iran','night-sky-05':'Gothenburg, Sweden','night-sky-06':'Sauris, Italy','night-sky-07':'Lahijan, Iran','night-sky-10':'Rabac, Croatia',
}
CITY = {'Tehran':'Tehran, Iran','Gothenburg':'Gothenburg, Sweden','Gothenburg?':'Gothenburg, Sweden','Pordenone':'Pordenone, Italy','Sauris':'Sauris, Italy'}
FRAMES = {'night-sky-01':(600,'1 h'),'night-sky-02':(700,'1 h 30 min'),'night-sky-03':(300,'40 min'),'night-sky-04':(100,'10 min'),
 'night-sky-05':(800,'1 h'),'night-sky-07':(200,'15 min'),'night-sky-09':(700,'1 h'),'night-sky-10':(1400,'2 h'),'night-sky-11':(700,'1 h 30 min')}
CAM={'ILCE-7M3':'Sony A7 III','Canon EOS 5D Mark II':'Canon EOS 5D Mark II','Canon EOS 5DS R':'Canon EOS 5DS R','Canon PowerShot S5 IS':'Canon PowerShot S5 IS'}
LENS={'FE 24-70mm F2.8 GM':'Sony FE 24–70mm f/2.8 GM','E 70-300mm F4.5-6.3 A047':'Tamron 70–300mm f/4.5–6.3','EF100mm f/2.8L Macro IS USM':'Canon EF 100mm f/2.8L Macro','EF24-105mm f/4L IS USM':'Canon EF 24–105mm f/4L','EF16-35mm f/2.8L II USM':'Canon EF 16–35mm f/2.8L II','EF70-200mm f/2.8L IS II USM':'Canon EF 70–200mm f/2.8L II','EF50mm f/1.4 USM':'Canon EF 50mm f/1.4','EF24-70mm f/2.8L USM':'Canon EF 24–70mm f/2.8L','6.0-72.0 mm':'Built-in 6–72mm zoom','12-24mm':'Sigma 12–24mm','DT 0mm F0 SAM':'Canon EF 100mm f/2.8L Macro'}
def shutter(t):
    t=float(t)
    if t>=1:
        if t>=60: m,s=divmod(round(t),60); return f"{m} min {s} s" if s else f"{m} min"
        return f"{t:g} s"
    return f"1/{round(1/t)} s"
out={}
for r in rows:
    pid=r['id']; sec,n=pid.rsplit('-',1); d=S[pid]
    e=X.get(f"{sec}/{n}",{})
    place=PLACE.get(pid) or CITY.get(d['place'].strip(), d['place'].strip())
    assert '(' not in place and '?' not in place, (pid,place)
    date=''
    if e.get('DateTimeOriginal'):
        dt=datetime.datetime.strptime(e['DateTimeOriginal'][:10],'%Y:%m:%d'); date=f"{dt.day} {dt:%B %Y}"
    if e:
        s=[['Camera',CAM[e['Model']]],['Lens',LENS[e['LensModel']]],['Focal Length',f"{float(e['FocalLength']):g} mm"],
           ['Aperture',f"f/{float(e['FNumber']):g}"],['Shutter',shutter(e['ExposureTime'])],['ISO',e['ISOSpeedRatings']]]
    else: # people-11, settings typed by Farzad
        s=[['Camera','Sony A7 III'],['Lens','Sony FE 24–70mm f/2.8 GM'],['Focal Length','70 mm'],['Aperture','f/2.8'],['Shutter','1/50 s'],['ISO','1600']]
    if pid in FRAMES:
        f,t=FRAMES[pid]; s[4][1]+=' (each image)'; s.append(['Stack',f"{f} images, {t} total"])
    if pid=='people-11': date='9 September 2023'
    out[pid]={'alt':d['alt'].strip(),'place':place,'date':date,'settings':s}
json.dump(out,open('_build/photography-captions.json','w'),ensure_ascii=False,indent=1)
for k,v in out.items(): print(k,'|',v['place'],'|',v['date'])
