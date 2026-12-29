"""Produce a complete 3-hourly GFS Wave cycle from NOAA's public GRIB2 byte ranges."""
from pathlib import Path
import datetime as dt, json, math, sys, struct, io, time, subprocess
import numpy as np
from PIL import Image

if not __debug__:
 raise RuntimeError("GRIB consistency checks must be enabled")
points=json.loads(Path(__file__).with_name('points.json').read_text())
hours=list(range(3,49,3))
fields=['WIND','WDIR','UGRD','VGRD','HTSGW','PERPW','DIRPW']
utc=dt.timezone.utc

def iso(t):
 return t.isoformat(timespec='seconds').replace('+00:00','Z')

def source(run,h):
 return run.strftime('https://noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.%Y%m%d/%H/wave/gridded/gfswave.t%Hz.global.0p25.f')+f'{h:03d}.grib2'

def read(url,size=None):
 args=['curl','-q','-fsS','--connect-timeout','12','--max-time','60','--retry','2','--retry-delay','2','--max-filesize',str(size or 50000)]
 if size:args+=['--range','0-'+str(size-1)]
 for attempt in range(3):
  proc=subprocess.run(args+[url],capture_output=True)
  if not proc.returncode and (not size or len(proc.stdout)==size):return proc.stdout
  if proc.returncode==22 and b'404' in proc.stderr:break
  time.sleep(2+attempt)
 raise RuntimeError(f'{url} download failed {proc.returncode} {len(proc.stdout)}')

def index(run,h):
 lines=read(source(run,h)+'.idx').decode('ascii').splitlines()[:8]
 assert len(lines)==8 and [l.split(':')[3] for l in lines[:7]]==fields
 assert all(l.split(':')[4]=='surface' for l in lines[:7])
 size=int(lines[7].split(':')[1])
 assert 1000000<size<9000000
 return lines,size

def si(n):return -(n&32767) if n>=32768 else n
def unpack(b,idx,run,h):
 data={}
 for item in idx[:7]:
  _,offset,d,key,*rest=item.split(':')
  j=int(offset)
  assert b[j:j+4]==b'GRIB' and b[j+7]==2 and d==run.strftime('d=%Y%m%d%H')
  i=j+16
  e=j+int.from_bytes(b[j+8:j+16],'big')
  assert b[e-4:e]==b'7777'
  sec={}
  while i<e-4:
   n=int.from_bytes(b[i:i+4],'big')
   assert 5<=n<=e-i
   sec[b[i+4]]=b[i:i+n]
   i+=n
  g=sec[3]
  assert struct.unpack_from('>II',g,30)==(1440,721)
  assert struct.unpack_from('>II',g,46)==(90000000,0)
  assert struct.unpack_from('>II',g,63)==(250000,250000) and g[71]==0
  assert struct.unpack_from('>HBBBB',sec[1],12)==(run.year,run.month,run.day,run.hour,0)
  assert sec[4][17]==1 and int.from_bytes(sec[4][18:22],'big')==h
  assert sec[5][9:11]==bytes([0,40])
  r,x,y,p=struct.unpack_from('>fHHB',sec[5],11)
  assert sec[6][5]==0
  mask=np.unpackbits(np.frombuffer(sec[6][6:],dtype='uint8'))[:721*1440].astype(bool)
  arr=np.full(mask.shape,np.nan)
  raster=Image.open(io.BytesIO(sec[7][5:]),formats=['JPEG2000'])
  assert raster.width*raster.height==mask.sum() and len(raster.getbands())==1
  a=np.asarray(raster).ravel()
  shift=a.dtype.itemsize*8-p
  assert shift>=0 and np.all((a>>shift)<<shift==a)
  arr[mask]=(r+(a>>shift).astype('float64')*2**si(x))*10.**-si(y)
  data[key]=arr.reshape(721,1440)
  if key=='DIRPW':assert e==len(b)

 return data

def sample(d,grid):
 lat,lon=grid
 y=round((90-lat)*4)
 x=round((lon%360)*4)
 assert lat==90-y/4 and lon==(x/4+180)%360-180
 w,wd,u,v,wave,period,direction=[float(d[k][y,x]) for k in fields]
 assert all(math.isfinite(z) for z in [w,wd,u,v,wave,period,direction])
 assert 0<=wd<=360 and 0<=direction<=360 and 0<=w<=100 and 0<=wave<=35 and 0<period<=40
 assert abs(math.hypot(u,v)-w)<.06
 if w>.6:assert abs((math.degrees(math.atan2(-u,-v))-wd+180)%360-180)<2
 return [round(wave,2),round(period,2),round(direction)%360,round(w*3.6,1),round(wd)%360]

def collect(dest,previous=None):
 now=dt.datetime.now(utc)
 start=now-dt.timedelta(hours=3)
 start=start.replace(hour=start.hour//6*6,minute=0,second=0,microsecond=0)
 for run in (start,start-dt.timedelta(hours=6)):
  if now-run>=dt.timedelta(hours=15):break
  if previous and iso(run)<=previous['run']:
   print('Latest complete cycle already published',previous['run'])
   return
  try:
   areas=load_cycle(run)
   break
  except RuntimeError as err:
   print('Incomplete NOAA cycle:',iso(run),err,flush=True)
 else:raise RuntimeError('No fresh complete wave cycle')
 if dt.datetime.now(utc)-run>=dt.timedelta(hours=15):raise RuntimeError('Cycle too old')
 save_cycle(dest,run,areas)

def load_cycle(run):
 # A late step may appear before an earlier file. Check the full index set
 # before fetching the grids and discard the entire cycle on a download error.
 indices={h:index(run,h) for h in reversed(hours)}
 areas={}
 for key,p in points.items():
  lat,lon=p['location']
  y,x=p['grid']
  km=round(111.2*math.hypot(lat-y,(lon-x)*math.cos(math.radians(lat))),1)
  assert km<=35
  areas[key]={'point':p['grid'],'km':km,'values':[]}
 for h in hours:
  url=source(run,h)
  idx,size=indices[h]
  d=unpack(read(url,size),idx,run,h)
  for key,area in areas.items():
   area['values'].append(sample(d,area['point']))
  print(iso(run),h,areas['tamarin']['values'][-1],flush=True)
 return areas

def save_cycle(dest,run,areas):
 data={'schema':'ab.gfswave.v1','source':'NOAA GFS Wave 0.25','run':iso(run),'retrieved':iso(dt.datetime.now(utc)),
       'hours':hours,'fields':['wave_m','period_s','wave_from_deg','wind_kmh','wind_from_deg'],
       'files':[source(run,h) for h in hours],'areas':areas}
 # Whole values such as 12.0 need no fractional part in JSON. Preserve
 # every field and the precision of fractional samples on the wire.
 def compact(value):
  if isinstance(value,dict):return {k:compact(v) for k,v in value.items()}
  if isinstance(value,list):return [compact(v) for v in value]
  if isinstance(value,float) and value.is_integer():return int(value)
  return value
 body=json.dumps(compact(data),allow_nan=False,separators=(',',':'))+'\n'
 assert json.loads(body)==data
 staging=dest.with_suffix('.tmp')
 staging.write_text(body)
 staging.replace(dest)
 print('Ready',len(areas),'areas',len(hours),'valid times',len(body),'bytes')

if __name__=='__main__':
 prior=Path(sys.argv[2]) if len(sys.argv)>2 else None
 collect(Path(sys.argv[1]),json.loads(prior.read_text()) if prior and prior.is_file() else None)
