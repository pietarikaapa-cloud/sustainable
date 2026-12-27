# Records the detective's narration with Kokoro (open text-to-speech model, runs on this computer), then roughens it.
# usage: python3 voice.py takes MODEL_DIR WORK_DIR [i/n]     speaks every sentence (slow; i/n splits the work)
#        python3 voice.py finish WORK_DIR OUT_DIR [ids]      uneven delivery, rasp, breath and microphone; writes mp3s and timings.json
import sys,os,json,re,random,subprocess,numpy as np,soundfile as sf
HERE=os.path.dirname(os.path.abspath(__file__)); L=json.load(open(HERE+'/lines.json')); SR=24000
MAX={'intro-1':9.4,'intro-2':9.6,'intro-3':5.2,'evidence-1':8.3,'reclaim-1':4.9,'reclaim-high':4.2,'reclaim-open':5.2,'arrest-1':4.0,'arrest-ai':5.6,'arrest-diesel':5.6,'arrest-2':5.2,'workshop-1':8.2,'backroom-1':6.6,'arches-1':6.8,'convoy-2':8.2,'interview-1':3.9,'interview-ghost':3.9,'verdict-strong':2.6,'verdict-weak':2.6,'port-1':8.2,'square-1':8.7,'photo-1':3.2,'driver-1':3.6,'photo-2':2.4,'city-1':8.3,'sister-1':8.6,'trace-dirty':8.3,'trace-green':8.3,'stakeout-met':8.3,'stakeout-new':8.3,'ghost-1':8.6,'vault-1':8.6,'coast-1':2.6,'coast-flew':2.6}; DEF=9.0; Q=float(os.environ.get('ROUGH','.55')) # how rough: 0 clean, 1 hard to follow
sent=lambda t:[p.strip() for p in re.findall(r'(?:A\.I\.|[^.])+\.',t)]
rnd=lambda k:random.Random('noir2'+k)
def takes(C,W,part='0/1'):
    import onnxruntime as ort; from kokoro_onnx import Kokoro
    o=ort.SessionOptions(); o.intra_op_num_threads=2; k=Kokoro.from_session(ort.InferenceSession(C+'/model_quantized.onnx',o,providers=['CPUExecutionProvider']),C+'/voices.bin'); os.makedirs(W,exist_ok=True); i,n=map(int,part.split('/'))
    A,B,D=(k.get_voice_style(x) for x in ('am_onyx','am_michael','am_fenrir'))
    for j,(id,t) in enumerate(L.items()):
        if j%n!=i: continue
        r=rnd(id)
        for s,p in enumerate(sent(t)): # sentences already in WORK_DIR are kept; each is a slightly different mood of the same man, at its own pace
            b=r.uniform(.05,.28); d=r.uniform(0,.14); sp=r.choice((.8,.86,.92,.98))*r.uniform(.97,1.03)
            if os.path.exists(f'{W}/{id}.{s}.wav'): continue
            a,_=k.create(p,voice=A*(1-b-d)+B*b+D*d,speed=sp,lang='en-us'); sf.write(f'{W}/{id}.{s}.wav',a.astype(np.float32),SR)
def env(x,ms): n=int(SR*ms/1000); return np.sqrt(np.convolve(x*x,np.ones(n)/n,'same')+1e-12)
def f0(x):
    """pitch track, one value every 10 ms (0 where unvoiced)"""
    h=240; w=960; o=[]
    for i in range(0,len(x)-w,h):
        s=x[i:i+w]*np.hanning(w); e=(s*s).sum()
        if e<.02: o.append(0); continue
        X=np.fft.rfft(s,2048); a=np.fft.irfft(abs(X)**2); lo,hi=SR//190,SR//62; q=lo+int(a[lo:hi].argmax()); o.append(SR/q if a[q]>.42*a[0] else 0)
    return np.array(o or [0.])
def lp(x,a,b): X=np.fft.rfft(x); f=np.fft.rfftfreq(len(x),1/SR); X*=1/(1+(f/b)**4)*(1-1/(1+(f/a)**4)); return np.fft.irfft(X,len(x))
def smooth(rng,n,step,amt): k=max(2,int(n/step)+2); return np.interp(np.arange(n),np.linspace(0,n,k),rng.normal(0,amt,k))
def finish(W,OUT,ids=None):
    os.makedirs(OUT,exist_ok=True); T={}
    for id,t in L.items():
        if ids and id not in ids: continue
        r=rnd(id+'f'); rng=np.random.default_rng(r.randrange(10**9)); P=[]; 
        for s,p in enumerate(sent(t)):
            x,_=sf.read(f'{W}/{id}.{s}.wav'); i=np.where(abs(x)>.006)[0]; x=x[max(0,i[0]-400):i[-1]+1800]
            # pauses inside a sentence: some held longer (gaps under 130 ms belong to consonants and are left alone)
            e=env(x,20)<.012; o=[]; a=0; q=np.flatnonzero(np.diff(np.r_[0,e.astype(int),0])); 
            for u,v in zip(q[::2],q[1::2]):
                if v-u>SR*.13 and u>SR*.1 and v<len(x)-SR*.2: m=(u+v)//2; o+=[x[a:m],np.zeros(int((v-u)*r.choice((0,.5,1.3))))]; a=m
            x=np.concatenate(o+[x[a:]]); n=len(x); g=np.arange(n)/n
            # pitch wanders, sags at the end of the sentence, and is never quite still
            rate=.955*r.uniform(.965,1.03)*(1+smooth(rng,n,SR*.35,.018)+smooth(rng,n,SR*.018,.006*Q)-.05*np.clip((g-.72)/.28,0,1)**1.5)
            pos=np.cumsum(rate); pos=pos[pos<n-1]; x=np.interp(pos,np.arange(n),x); n=len(x); g=np.arange(n)/n
            # rasp: every second vibration of the vocal folds is weaker, more so at the end and in patches
            f=f0(x); v=np.interp(np.arange(n),np.arange(len(f))*240+480,np.where(f>0,1.,0)); fi=np.interp(np.arange(n),np.arange(len(f))*240+480,np.where(f>0,f,np.median(f[f>0]) if (f>0).any() else 90))
            ph=np.pi*np.cumsum(fi)/SR; depth=Q*np.clip(.13+abs(smooth(rng,n,SR*.25,.13))+.5*np.clip((g-.75)/.25,0,1),0,.75)*v
            y=x*(1+depth*np.sin(ph+.4*smooth(rng,n,SR*.03,1)))*(1+smooth(rng,n,SR*.012,.07*Q)*v)
            y+=lp(rng.normal(size=n),900,5200)*env(x,30)*.16*Q*(.6+abs(smooth(rng,n,SR*.2,.5)))   # air in the voice
            y*=10**((smooth(rng,n,SR*.6,1.6)-2.5*np.clip((g-.7)/.3,0,1))/20)*10**(r.uniform(-1.8,1.5)/20); P.append(y)  # level drifts and trails off
        # gaps between sentences vary, with a breath in some of them; shortened only if the line would overrun its shot
        gaps=[r.choice((.32,.5,.78,.95))*r.uniform(.9,1.15) for _ in P[1:]]; cap=MAX.get(id,DEF); need=sum(map(len,P))/SR+sum(gaps)
        if need>cap and gaps: k=max(.35,1-(need-cap)/sum(gaps)); gaps=[q*k for q in gaps]
        out=[]; st=[]; c=0
        for s,y in enumerate(P):
            if s:
                m=int(gaps[s-1]*SR); z=np.zeros(m); bl=min(m-900,int(.42*SR))
                if gaps[s-1]>.45: b=lp(rng.normal(size=bl),500,3800); z[m-bl-500:m-500]=b/abs(b).max()*np.sin(np.linspace(0,np.pi,bl))**1.6*.030*r.uniform(.6,1.2)
                out.append(z); c+=m
            st.append(c/SR); out.append(y); c+=len(y)
        y=np.concatenate(out); y=y/np.sqrt((y[abs(y)>.01]**2).mean())*.12; tempo=max(1,len(y)/SR/cap)
        # an old microphone pushed too hard, in a small bare room
        d=np.tanh((y+.25*y*y)*3)/3; y=.55*y+.6*d; y+=lp(rng.normal(size=len(y)),200,6000)*.0007
        w=f'{OUT}/{id}.wav'; sf.write(w,y/abs(y).max()*.8,SR)
        F=f'atempo={tempo:.4f},aresample=48000,highpass=f=85,equalizer=f=190:t=q:w=0.9:g=2.5,equalizer=f=1900:t=q:w=0.8:g=2.5,lowpass=f=7600,acompressor=threshold=-16dB:ratio=2:attack=25:release=250,aecho=0.9:0.55:17|31|53:0.10|0.08|0.05'
        m=subprocess.run(['ffmpeg','-nostdin','-i',w,'-af',F+',loudnorm=print_format=json','-f','null','-'],capture_output=True,text=True).stderr; q=float(re.search(r'"input_i" : "(-?[\d.]+)"',m)[1])
        # one fixed gain for the whole line, so that its unevenness survives
        subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-i',w,'-af',F+f',volume={-17-q:.2f}dB,alimiter=limit=0.82:level=false','-ar','48000','-ac','1','-b:a','80k',f'{OUT}/{id}.mp3'],check=True); os.remove(w)
        T[id]=[round(q/tempo,2) for q in st]+[round(len(y)/SR/tempo,2)]
        if tempo>1.03: print(id,'sped up',round(tempo,3))
    json.dump(T,open(OUT+'/timings.json','w')); print(json.dumps(T))
if __name__=='__main__': (takes if sys.argv[1]=='takes' else lambda a,b,c=None:finish(a,b,c and c.split(',')))(*sys.argv[2:])
