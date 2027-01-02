# Local in-memory HTTP fixture. No connection to a Supabase project.
from http.server import HTTPServer,BaseHTTPRequestHandler
from urllib.parse import urlsplit,parse_qs
import json,datetime
owner='8be650d4-6c02-46f0-9d25-3dd88cbba759'
today=str((datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(hours=5.5)).date())
subject="Operating Systems"
items=[dict(id='topic',kind='Topic',title='Process synchronization',track=4,group=subject,date=today,time='',deadline='',priority='High',minutes=50,notes='',done='',score='',actual=0)]
plan=dict(version=1,data=dict(name="Student",goal=2,activeGoalId=4,goals=[dict(id=4,name='GATE CSE',kind='gate',targetDate=str(datetime.date.fromisoformat(today)+datetime.timedelta(days=35)),dailyHours=2,subjects=[subject,'Computer Networks']),dict(id=5,name='UPSC',kind='upsc',targetDate=str(datetime.date.fromisoformat(today)+datetime.timedelta(days=110)),dailyHours=2,subjects=['GS1','CSAT'])],habits=[dict(id='study-4',name='Daily study',icon=0,color=0,kind='Measure',target=120,unit='min',link='study',track=4,start=today,logs={})],items=items))
head=None
rows={}
events=set()
class Stub(BaseHTTPRequestHandler):
 def do_OPTIONS(self): self.respond({})
 def do_GET(self): self.process()
 def do_POST(self): self.process()
 def do_PATCH(self): self.process()
 def process(self):
  global head,rows,events,plan
  url=urlsplit(self.path);path=url.path.split('/')[-1];q=parse_qs(url.query)
  req=json.loads(self.rfile.read(int(self.headers.get('content-length','0'))) or b'{}')
  if path=='user':return self.respond(dict(id=owner,role='authenticated',email='test@example.invalid',app_metadata={},user_metadata={}))
  if path=='plans':
   if 'version' in q:
    condition=q['version'][0]
    if condition.startswith('gt.') and plan['version']<=int(condition[3:]):return self.respond([])
    if condition.startswith('eq.') and plan['version']!=int(condition[3:]):return self.respond([])
   if req:plan=req
   return self.respond([plan])
  if path=='focus_state':return self.respond([head] if head else [])
  if path=='focus_sessions':return self.respond([{'data':r} for k,r in rows.items() if 'id' not in q or q['id'][0][3:]==k])
  if path=='focus_receipts':return self.respond([{'event_id':1}] if q['event_id'][0][3:] in events else [])
  if path=='focus_commit':
   if req['p_event'] in events:return self.respond('duplicate')
   if req['p_rev']!=(head or {}).get('revision',0):return self.respond('stale')
   head=dict(state=req['p_state'],revision=req['p_rev']+1);events.add(req['p_event'])
   if req['p_remove']: rows.pop(req['p_remove'],None)
   if req['p_row']:rows[req['p_row']['id']]=req['p_row']
   return self.respond('saved')

  self.respond({})
 def respond(self,res):
  if isinstance(res,list) and 'vnd.pgrst.object' in self.headers.get('accept',''):res=(res or [None])[0]
  self.send_response(200);self.send_header('content-type','application/json');self.end_headers();self.wfile.write(json.dumps(res).encode())
HTTPServer(('127.0.0.1',4123),Stub).serve_forever()
