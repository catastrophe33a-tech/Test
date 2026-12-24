"""Builds work/mix.wav from the music excerpt and the sounds of the picture (event times come from work/meta.json)."""
import json,subprocess,numpy as np,wave,os,sys
R=48000; root=os.path.dirname(os.path.abspath(__file__)); os.chdir(root)
m=json.load(open('work/meta.json')); T=m['T']; D=m['DUR']; N=int(D*R); rng=np.random.default_rng(7)
def dec(f): 
    b=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','2','-ar',str(R),'-f','f32le','-'],capture_output=True,check=True).stdout
    return np.frombuffer(b,np.float32).reshape(-1,2).astype(float)
A={f[:-4]:dec('assets/audio/'+f) for f in os.listdir('assets/audio') if f.endswith('.ogg')}
for k,v in A.items():
    on=np.argmax(np.abs(v).max(1)>.1*np.abs(v).max()); A[k]=v[max(0,on-48):]/np.abs(v).max()
fx=np.zeros((N+R*3,2))
def put(k,t,g,pan=0,rate=1.):
    s=A[k] if isinstance(k,str) else k
    if rate!=1: x=np.arange(0,len(s)-1,rate); s=np.stack([np.interp(x,np.arange(len(s)),s[:,c]) for c in(0,1)],1)
    i=int(t*R)
    if i<0: s=s[-i:]; i=0
    s=s[:len(fx)-i]; fx[i:i+len(s)]+=s*g*np.array([min(1,1-pan),min(1,1+pan)])
def band(n,lo,hi):
    F=np.fft.rfft(rng.standard_normal(n)); f=np.fft.rfftfreq(n,1/R); F*=1/(1+(lo/np.maximum(f,1))**4)/(1+(f/hi)**4); x=np.fft.irfft(F,n); return x/np.abs(x).max()
def pen(d):
    n=int(d*R); u=np.arange(n)/n; x=band(n,1200,5200)*np.sin(np.pi*np.clip(u,0,1))**.5*(.7+.3*np.sin(u*d*95)); return np.stack([x,x],1)
def whoosh(d,lo=180,hi=1500,peak=.7):
    n=int(d*R); u=np.arange(n)/n; e=np.where(u<peak,(u/peak)**2.2,((1-u)/(1-peak))**1.6); return np.stack([band(n,lo,hi)*e,band(n,lo,hi)*e],1)
# drawing
put(pen(.75),0,.16,-.2)
for a,b in((.55,.95),(.95,1.25),(1.25,1.65),(1.65,2)): put(pen(b-a),a,.13,rng.uniform(-.4,.4))
for t in np.arange(2.05,3.25,.15): put(pen(.13),t,.07,rng.uniform(-.5,.5))
# the ground opens, slabs land
put(whoosh(.9),3.45,.32); put('impactSoft_heavy_000',T['found'][0]+.05,.5)
for t,g in((T['slab1'],.8),(T['roof'],.9)):
    put(whoosh(.45,200,1800,.95),t-.43,.22); put('impactSoft_heavy_002',t,g); put('impactSoft_heavy_003',t,g*.6,0,.6)
# bricks: one tap about every 45 ms, never two on the same instant
last=-1
for t in sorted(m['brickTimes']):
    if t-last>.045: put(f'impactGeneric_light_00{rng.integers(5)}',t,rng.uniform(.06,.15),rng.uniform(-.6,.6),rng.uniform(.8,1.25)); last=t
glass=wood=0
for kind,t in m['fin']:
    if kind=='slide': glass+=1; put(f'impactGlass_light_00{1+glass%3}',t,.10,rng.uniform(-.5,.5),rng.uniform(.8,1))
    elif kind=='front': put('impactSoft_heavy_000',t,.45)
    else: wood+=1; put(f'impactWood_medium_00{wood%2}',t,.10 if wood%2 else .07,rng.uniform(-.5,.5),rng.uniform(.8,1.3))
for i,t in enumerate(sorted(set(m['wins']))): put(['switch_002','switch_006'][i%2],t,.2,(-.4,.4)[i%2])
put('impactWood_medium_000',T['door'][0]+.02,.2,0,.7); put(whoosh(.9,150,900,.5),T['door'][0],.12)
put('impactBell_heavy_000',T['card'],.22)
# music: film 8.0 s is where the track lifts (16.02 s)
OFF=float(os.environ.get('OFFSET','8.02')); mu=dec('assets/audio/music.mp3')[int(OFF*R):int(OFF*R)+N]; t=np.arange(N)/R
mu=mu*(np.clip(t/.05,0,1)*np.clip((D-t)/1.6,0,1)**1.3)[:,None]
rms=np.sqrt((mu**2).mean()); mu*=.13/rms
fx=fx[:N]; fx*=np.clip((D-t)/.4,0,1)[:,None]
env=np.abs(fx).max(1); k=int(.03*R); env=np.convolve(env,np.ones(k)/k,'same'); duck=1-.35*np.clip(env/.3,0,1)
x=mu*duck[:,None]+fx
def save(p,x): 
    w=wave.open(p,'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes()); w.close()
save('work/fx.wav',fx); pk=np.abs(x).max(); save('work/mix.wav',x*min(1,.95/pk)); print('peak',pk)
