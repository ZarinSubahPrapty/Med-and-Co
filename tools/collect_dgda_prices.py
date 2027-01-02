#!/usr/bin/env python3
"""DGDA public allopathic tables -> resumable price observations for exact human registry matches.
No parallel requests, no guessed product URLs, no private data, no retry on denial.
Run only where permitted. DGDA pages are HTTP; price observations are not independently authenticated.
"""
import argparse, collections, datetime, decimal, hashlib, html, json, pathlib, re, sys, time, unicodedata
from html.parser import HTMLParser
from urllib.parse import urlencode, urljoin, urlsplit, unquote_plus
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.error import HTTPError, URLError

ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE='http://180.211.137.202:9310/Allopathic/'
LIST=BASE+'Medicine_Information_Ajax.php'
SOURCE=BASE+'?Medicine_Information'
FIELDS=('brand','generic','strength','form','manufacturer')
AGENT='MedCo-DGDA-reference-collector/1.0 (sequential, public registry; https://medandco.vercel.app)'

def norm(s):
    return ' '.join(unicodedata.normalize('NFKC',s).casefold().split())

def same(a,b): return norm(a)==norm(b)

def company_root(s):
    return re.sub(r'\s+(?:public limited company|limited|ltd\.?|plc\.?)$', '', norm(s))
def same_company(a,b):
    return same(a,b) or (bool(company_root(a)) and company_root(a)==company_root(b))

def atomic(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix(path.suffix+'.tmp')
    tmp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    tmp.replace(path)

def read(path): return json.loads(path.read_text(encoding='utf-8'))

def date(): return datetime.datetime.now(datetime.timezone.utc).astimezone(datetime.timezone(datetime.timedelta(hours=6))).date().isoformat()

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):
        raise HTTPError(req.full_url,code,'Unexpected redirect',headers,fp)

class Fetch:
    def __init__(self,pause): self.pause=pause; self.last=None; self.opener=build_opener(NoRedirect())
    def __call__(self,url):
        if self.last is not None: time.sleep(max(0,self.pause-(time.monotonic()-self.last)))
        if not url.startswith(BASE): raise ValueError('Unexpected source origin')
        try:
            with self.opener.open(Request(url,headers={'User-Agent':AGENT,'Accept':'application/json,text/html;q=0.9'}),timeout=65) as response:
                if response.geturl()!=url: raise ValueError('Unexpected redirect')
                raw=response.read(12_000_001)
                if len(raw)>12_000_000: raise ValueError('Source response too large')
                return raw.decode('utf-8-sig')
        except (HTTPError,URLError,TimeoutError) as error:
            raise RuntimeError(f'DGDA request stopped: {error}. Progress is saved; do not retry on a denial or rate limit.') from error
        finally: self.last=time.monotonic()

class Links(HTMLParser):
    def __init__(self,text):
        super().__init__(convert_charrefs=True); self.hrefs=[]; self.feed(text)
    def handle_starttag(self,tag,attrs):
        if tag=='a':
            a=dict(attrs)
            if 'href' in a: self.hrefs.append(a['href'])

def price_link(fragment):
    links=Links(fragment).hrefs
    if len(links)!=1: raise ValueError('Missing or ambiguous price link')
    url=urljoin(BASE,links[0]); u=urlsplit(url)
    if u.scheme!='http' or u.netloc!='180.211.137.202:9310' or u.path!='/Allopathic/' or u.fragment or not re.fullmatch(r'Medicine_Price_Detail/[^/?#]+/[^/?#]+/[^/?#]+/\d+',u.query):
        raise ValueError('Unexpected price link')
    return url

def match_row(row,m):
    return len(row)==7 and all(isinstance(row[i],str) for i in range(1,7)) and row[5]==m['dar'] and same_company(row[1],m['manufacturer']) and all(same(a,b) for a,b in [(row[2],m['brand']),(row[3],m['generic']+' '+m['strength']),(row[4],m['form'])])

class Detail(HTMLParser):
    def __init__(self,source):
        super().__init__(convert_charrefs=True); self.info={}; self.rows=[]; self.divdepth=0; self.divtext=None; self.table=False; self.seen=False; self.row=None; self.cell=None; self.feed(source)
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='div':
            if self.divtext is not None: self.divdepth+=1
            elif 'col-sm-4' in a.get('class','').split(): self.divtext=[]; self.divdepth=1
        if tag=='table' and a.get('id')=='medicinePriceDetailTable': self.table=True; self.seen=True
        if self.table and tag=='tr': self.row=[]
        if self.row is not None and tag in ('td','th'): self.cell=[]
    def handle_data(self,data):
        if self.divtext is not None: self.divtext.append(data)
        if self.cell is not None: self.cell.append(data)
    def handle_endtag(self,tag):
        if tag=='div' and self.divtext is not None:
            self.divdepth-=1
            if self.divdepth==0:
                value=' '.join(''.join(self.divtext).split()); self.divtext=None
                if ':' in value:
                    k,v=value.split(':',1); k=norm(k)
                    if k in ('company name','brand name','generic name','doses form','strength'):
                        if k in self.info: raise ValueError('duplicate detail label')
                        self.info[k]=v.strip()
        if self.cell is not None and tag in ('td','th'):
            self.row.append(' '.join(''.join(self.cell).split())); self.cell=None
        if tag=='tr' and self.row is not None: self.rows.append(self.row); self.row=None
        if tag=='table' and self.table: self.table=False

def detail_prices(source,m,url):
    detail=Detail(source)
    if not detail.seen or not detail.rows or [norm(x) for x in detail.rows[0]]!=['sl','pack size','unit price']: raise ValueError('Detail table format changed')
    for label,key in {'company name':'manufacturer','brand name':'brand','generic name':'generic','doses form':'form','strength':'strength'}.items():
        observed=detail.info.get(label,'')
        matcher=same_company if key=='manufacturer' else same
        if not observed or not (matcher(observed,m[key]) or matcher(unquote_plus(observed),m[key])): raise ValueError(f'Detail identity mismatch: {label}')
    variants={}; conflict=set()
    for row in detail.rows[1:]:
        if len(row)!=3 or not row[0].isdigit(): continue
        pack,amount=row[1:]
        if not pack or len(pack)>200 or norm(pack) in ('-','n/a','na','none','0','unknown'): continue
        match=re.fullmatch(r'(\d+(?:\.\d{1,2})?)\s*TK',amount,re.I)
        if not match: continue
        poisha=int(decimal.Decimal(match.group(1))*100)
        if not 0<poisha<=100_000_000: continue
        key=norm(pack)
        if key in variants and variants[key]['unitPricePoisha']!=poisha: conflict.add(key)
        variants[key]={'pack':pack,'unitPricePoisha':poisha}
    prices=[v for k,v in variants.items() if k not in conflict]
    if not prices: return None
    if len(prices)>60: raise ValueError('Too many pack observations')
    return {'dar':m['dar'],**{k:m[k] for k in FIELDS},'sourceUrl':url,'sourceManufacturer':unquote_plus(detail.info['company name']),'checkedDate':date(),'packPrices':prices}

def list_links(fetch,records,cache):
    # Rebuild from a coherent complete list. Duplicate DARs never inherit prices.
    by={m['dar']:m for m in records}; counts=collections.Counter(); candidates={}; total=None; start=0; length=500
    while total is None or start<total:
        query=urlencode({'action':'list','draw':1+start//length,'start':start,'length':length,'order[0][column]':0,'order[0][dir]':'asc','search[value]':''})
        data=json.loads(fetch(LIST+'?'+query)); rows=data.get('data'); n=data.get('recordsTotal')
        if not isinstance(n,int) or not 1000<n<=100000 or (total is not None and total!=n) or data.get('recordsFiltered')!=n or not isinstance(rows,list) or not rows: raise ValueError('Registry pagination changed; no incomplete link index will be saved')
        total=n
        for i,row in enumerate(rows):
            if not isinstance(row,list) or len(row)!=7 or row[0]!=start+i+1 or not isinstance(row[5],str): raise ValueError('Unexpected registry pagination or row')
            dar=row[5]; counts[dar]+=1
            if dar in by and match_row(row,by[dar]):
                try: candidates[dar]=price_link(row[6])
                except ValueError: continue
        start+=len(rows)
        print(f'List pages: {start}/{total}',flush=True)
        if start>total: raise ValueError('Unexpected registry length')
    result={dar:url for dar,url in candidates.items() if counts[dar]==1}
    atomic(cache,{'source':SOURCE,'checkedDate':date(),'rows':total,'links':result})
    return result

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--confirm-permitted',action='store_true',help='Confirm you have checked the source permits this access and reuse')
    p.add_argument('--max-prices',type=int,default=500,help='Max price pages in this batch; rerun to continue')
    p.add_argument('--pause',type=float,default=2.5,help='Seconds between requests, minimum 2.5')
    p.add_argument('--list-only',action='store_true');p.add_argument('--refresh-links',action='store_true')
    p.add_argument('--cache',type=pathlib.Path,default=ROOT/'data/dgda-link-index.json')
    p.add_argument('--output',type=pathlib.Path,default=ROOT/'data/dgda-prices.json')
    args=p.parse_args()
    if not args.confirm_permitted: p.error('Use --confirm-permitted only after confirming authorised access and reuse.')
    if not 1<=args.max_prices<=3000 or not 2.5<=args.pause<=300: p.error('Invalid batch size or pause')
    db=read(ROOT/'data/medicines.json'); records=db['medicines']; by={m['dar']:m for m in records}
    if not all(m['recipient']=='Human' for m in records): p.error('Expected screened catalogue')
    fetch=Fetch(args.pause)
    if args.cache.exists() and not args.refresh_links:
        index=read(args.cache)
        if index.get('source')!=SOURCE or not isinstance(index.get('links'),dict): p.error('Invalid cached link index')
        links=index['links']
    else: links=list_links(fetch,records,args.cache)
    print(f'Unique exact registry matches with price links: {len(links)}',flush=True)
    if args.list_only: return
    out=read(args.output) if args.output.exists() else {'schemaVersion':1,'country':'BD','currency':'BDT','source':'DGDA public Medicine Price Detail','sourceIndex':SOURCE,'priceBasis':'source-labelled-unit-price','prices':[],'unavailable':[]}
    if out.get('schemaVersion')!=1 or out.get('sourceIndex')!=SOURCE: p.error('Invalid output file')
    existing={r['dar']:r for r in out['prices']}; unavailable=set(out['unavailable'])
    for dar in list(existing):
        if dar not in by or dar not in links or existing[dar]['sourceUrl']!=links[dar] or any(existing[dar][k]!=by[dar][k] for k in FIELDS): del existing[dar]
    unavailable.intersection_update(links)
    pending=[dar for dar in links if dar not in existing and dar not in unavailable]
    # Most useful common brands first, then deterministic source order; no guessing links.
    pending.sort(key=lambda dar: (not any(norm(by[dar]['brand']).startswith(x) for x in ('napa','momento','ace','pol','paracetamol','fexo','renova','alatrol','oradin','loratin')),))
    def save():
        out['prices']=list(existing.values());out['unavailable']=sorted(unavailable);out['linkCount']=len(links);out['lastRunDate']=date();atomic(args.output,out)
    try:
        for i,dar in enumerate(pending[:args.max_prices],1):
            url=links[dar]
            if dar not in by or price_link('<a href="'+html.escape(url,quote=True)+'">price</a>')!=url: raise ValueError('Invalid cached price link')
            source=fetch(url)
            try: result=detail_prices(source,by[dar],url)
            except ValueError as e:
                # A label conflict is not a price. A structural change halts collection.
                if 'identity mismatch' not in str(e): raise
                print(f'{dar}: {e}',flush=True); result=None
            if result: existing[dar]=result
            else: unavailable.add(dar)
            if i%10==0: save()
            print(f'Batch {i}/{min(args.max_prices,len(pending))} | {len(existing)} priced | {len(unavailable)} unavailable',flush=True)
    finally: save()
    print(f'Done. {len(existing)} priced of {len(links)} matching active links; {len(pending)-min(args.max_prices,len(pending))} unattempted. These are reference observations, not retail quotes.',flush=True)

if __name__=='__main__':
    try: main()
    except (RuntimeError,ValueError,KeyError,json.JSONDecodeError,KeyboardInterrupt) as e:
        print(f'Stopped: {e}',file=sys.stderr);sys.exit(1)
