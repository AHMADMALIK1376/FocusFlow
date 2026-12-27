# Makes the alarm sounds (no samples, so nothing to license). Needs numpy and ffmpeg: python3 make-tones.py
import os, subprocess, tempfile, wave
import numpy as np
SR=44100; R='/home/user/FocusFlow/mobile/modules/alarm/android/src/main/res/raw/'
rng=np.random.default_rng(3)
def buf(s): return np.zeros(int(SR*s))
def add(b,at,x,g=1.0):
    i=int(at*SR); n=min(len(x),len(b)-i); b[i:i+n]+=g*x[:n]
    if n<len(x): b[:len(x)-n]+=g*x[n:n+len(b)]   # the tail wraps to the start, so the loop has no click
def t(s): return np.arange(int(SR*s))/SR
def env(x,a=.004): return np.minimum(1,x/a)
def tom(f,d=.32): x=t(d); return np.sin(2*np.pi*(f*x+f*.9*.03*(1-np.exp(-x/.03))))*np.exp(-x/(d/4))*env(x,.002)+.25*rng.normal(size=len(x))*np.exp(-x/.006)
def snare(): x=t(.18); n=rng.normal(size=len(x)); n=np.diff(n,prepend=0); return .5*n*np.exp(-x/.045)+.5*np.sin(2*np.pi*190*x)*np.exp(-x/.05)
def bell(f,d=1.6): x=t(d); return sum(a*np.sin(2*np.pi*f*r*x)*np.exp(-x/(d*k)) for r,a,k in ((1,.6,.3),(2.0,.35,.2),(2.76,.25,.12),(5.4,.12,.05)))*env(x)
def beep(f,d): x=t(d); s=np.sin(2*np.pi*f*x)+.3*np.sin(6*np.pi*f*x); return s*env(x,.006)*env(d-x,.006)
def soft(f,d): x=t(d); return (np.sin(2*np.pi*f*x)+.3*np.sin(4*np.pi*f*x))*np.minimum(1,x/.08)*np.exp(-x/(d*.45))
N=lambda m:440*2**((m-69)/12)
out={}
STEP = .36                                 # the mascot's sticks land every 0.36 s, so the drum tones do too
def drums(bars=2):
    b=buf(8*STEP*bars)
    for i in range(8*bars):
        add(b,i*STEP,tom(110 if i%2==0 else 150),1 if i%4==0 else .75)
        if i%4==2: add(b,(i+.5)*STEP,snare(),.4)
    for k in range(6): add(b,(8*bars-1.5+k*.25)*STEP,snare(),.25+.1*k)   # a little roll into the start
    return b
out['drums']=drums()
b=drums()*.8
def whistle(d): x=t(d); f=2350+60*np.sign(np.sin(2*np.pi*28*x)); return (np.sin(2*np.pi*np.cumsum(f)/SR)+.15*rng.normal(size=len(x)))*env(x,.01)*env(d-x,.02)
for a,d in ((0,.3),(1,.12),(1.5,.12),(2,.6),(8,.3),(9,.12),(9.5,.12),(10,.6)): add(b,a*STEP,whistle(d),.45)
for a in np.arange(0,16,.5): add(b,a*STEP,snare(),.35 if a%1 else .6)
out['march']=b
b=buf(2.8)                                 # a hammer on a small bell, 18 times a second, then a rest
x=t(1.9); strike=.35+.65*np.exp(-((x*18)%1)*3)
ring=sum(a*np.sin(2*np.pi*f*x) for f,a in ((1480,.5),(2210,.4),(3340,.3),(4470,.2)))*strike*env(x,.01); add(b,0,np.concatenate([ring,ring[-1]*np.zeros(1)])*env(1.9-np.append(x,1.9),.05))
add(b,1.88,bell(1480,.8),.4); out['school']=b
b=buf(2); [add(b,a+k*.16,beep(1980,.09),.8) for a in (0,1) for k in range(4)]; out['beep']=b
b=buf(6); [add(b,i*.5,bell(N(m),2.2),.45+.05*i) for i,m in enumerate([67,72,76,79,76,72,74,79,83,79])]; out['chimes']=b
b=buf(6); [add(b,i*.75,soft(N(m),2.2),.5+.06*i) for i,m in enumerate([60,64,67,71,72,76,79,84])]; out['sunrise']=b
for n,b in out.items():
    k = 4 if n in ('drums', 'march') else 1.3; b = np.tanh(k * b / np.max(np.abs(b))) / np.tanh(k) * .92; rms=20*np.log10(np.sqrt(np.mean(b**2)))
    p = os.path.join(tempfile.gettempdir(), n + '.wav'); w=wave.open(p,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((b*32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg','-v','error','-y','-i',p,'-c:a','libvorbis','-q:a','4',R+f'alarm_{n}.ogg'],check=True); print(n,len(b)/SR,'s rms',round(rms,1),'jump at loop',round(abs(b[0]-b[-1]),3))
