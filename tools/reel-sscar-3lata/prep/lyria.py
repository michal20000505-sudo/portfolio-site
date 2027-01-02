import json,os,sys,time,urllib.request
K=os.environ['FAL_KEY']; out=sys.argv[1]; prompt=open(sys.argv[2],encoding='utf8').read()
def call(u,d=None):
    r=urllib.request.Request(u,data=json.dumps(d).encode() if d else None,headers={'Authorization':'Key '+K,'Content-Type':'application/json'})
    return json.load(urllib.request.urlopen(r,timeout=60))
q=call('https://queue.fal.run/fal-ai/lyria3/pro',{'prompt':prompt}); print(q.get('request_id'),flush=True)
while True:
    s=call(q['status_url'])
    if s['status']=='COMPLETED': break
    time.sleep(3)
r=call(q['response_url']); json.dump(r,open(out+'.json','w'),indent=1)
open(out+'.mp3','wb').write(urllib.request.urlopen(r['audio']['url'],timeout=90).read()); print('ok',out,(r.get('lyrics') or '')[:600])
