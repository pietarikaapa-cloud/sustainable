# Original score for Eco Noir: sampled orchestra (FluidR3 GM, MIT licence, played by FluidSynth) with synthesised pads, bass and echoes.
# usage: python3 score.py OUT_DIR [opening|bed|ending]
import sys,os,subprocess,struct,numpy as np,soundfile as sf
SR=48000; OUT=sys.argv[1]; WHICH=sys.argv[2:] or ['opening','bed','ending']; SF='/usr/share/sounds/sf2/FluidR3_GM.sf2'; os.makedirs(OUT,exist_ok=True)
CB,VC,STR,TREM,PIZZ,HARP,TIMP,SLOW,HORN,FL,CEL,BASSN=43,42,48,44,45,46,47,49,60,73,8,70
hz=lambda m:440*2**((m-69)/12)
class Mid:
    def __init__(s): s.t={}
    def n(s,prog,st,du,note,vel,swell=None):
        s.t.setdefault(prog,[]).append((st,du,note,vel,swell))
def vlq(n):
    o=[n&127]; n>>=7
    while n: o.append(n&127|128); n>>=7
    return bytes(o[::-1])
def stem(prog,ev,length):
    """one instrument to audio; swells are written as expression (CC11) on their own channel"""
    TPQ=480; tk=lambda s:int(round(s*2*TPQ)) # 120 bpm -> seconds
    E=[]; chans=[c for c in range(16) if c!=9]
    for c in chans: E+=[(0,0,bytes([0xC0|c,prog])),(0,0,bytes([0xB0|c,91,0])),(0,0,bytes([0xB0|c,93,0])),(0,0,bytes([0xB0|c,72,80 if prog in(48,49,44,42,43) else 64]))]
    free=[0]*len(chans)
    for st,du,no,ve,sw in sorted(ev):
        i=min(range(len(chans)),key=lambda j:free[j]); c=chans[i]; free[i]=st+du+2.5
        if sw:
            for k in range(41):
                x=k/40; env=np.interp(x,*zip(*sw)); E.append((tk(st+du*x),1,bytes([0xB0|c,11,int(max(1,min(127,env*127)))])))
        else: E.append((tk(st),1,bytes([0xB0|c,11,127])))
        E+=[(tk(st),2,bytes([0x90|c,no,ve])),(tk(st+du),0,bytes([0x80|c,no,0]))]
    E.sort(key=lambda e:(e[0],e[1])); b=b''; last=0
    for t,_,d in E: b+=vlq(t-last)+d; last=t
    b+=vlq(0)+b'\xff\x2f\x00'; p=f'{OUT}/_{prog}_{os.getpid()}'
    open(p+'.mid','wb').write(b'MThd'+struct.pack('>IHHH',6,0,1,TPQ)+b'MTrk'+struct.pack('>I',len(b)+7)+b'\x00\xff\x51\x03\x07\xa1\x20'+b)
    subprocess.run(['fluidsynth','-ni','-q','-R','0','-C','0','-g','0.6','-r',str(SR),'-F',p+'.wav',SF,p+'.mid'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    x,_=sf.read(p+'.wav'); os.remove(p+'.mid'); os.remove(p+'.wav'); N=int(length*SR); o=np.zeros((N,2)); m=min(N,len(x)); o[:m]=x[:m]; return o
def fftlp(x,fc,order=2):
    X=np.fft.rfft(x,axis=0); f=np.fft.rfftfreq(len(x),1/SR); H=1/np.sqrt(1+(f/fc)**(2*order)); return np.fft.irfft(X*(H[:,None] if x.ndim>1 else H),len(x),axis=0)
def pad(length,st,du,notes,g,lo=250,hi=1500,peak=.55):
    """analogue-style brass pad: detuned saws, filter opening and closing slowly, pitch drifting like tape"""
    N=int(length*SR); o=np.zeros((N,2)); n=int(du*SR); t=np.arange(n)/SR; rng=np.random.default_rng(int(st*100)+notes[0]); e=np.interp(t/du,[0,peak*.8,peak,1],[0,.9,1,0])**1.4
    dark=np.zeros((n,2)); brt=np.zeros((n,2))
    for m in notes:
        for d,p in ((-.06,.2),(.05,.8),(.0,.5),(12.04,.35)):
            f=hz(m+d); ph=2*np.pi*np.cumsum(f*(1+.0016*np.sin(2*np.pi*rng.uniform(.15,.4)*t+rng.uniform(0,6))))/SR; w=np.zeros(n)
            for h in range(1,int(min(24,5500/f))+1): w+=np.sin(h*ph+rng.uniform(0,.4))/h
            s=np.stack([w*np.sqrt(1-p),w*np.sqrt(p)],1)*(.3 if d>1 else 1); brt+=s
    dark=fftlp(brt,lo,2); brt=fftlp(brt,hi,2); y=dark*e[:,None]+(brt-dark)*(e**2.2)[:,None]; i=int(st*SR); m=min(n,N-i); o[i:i+m]=y[:m]*g/len(notes); return o
def sub(length,st,du,note,g):
    N=int(length*SR); o=np.zeros((N,2)); n=min(int(du*SR),N-int(st*SR)); t=np.arange(n)/SR; e=np.interp(t/du,[0,.25,.7,1],[0,1,1,0]); y=(np.sin(2*np.pi*hz(note)*t)+.35*np.sin(4*np.pi*hz(note)*t+.5))*e*(1+.12*np.sin(2*np.pi*.23*t)); o[int(st*SR):int(st*SR)+n]=(y*g)[:,None]; return o
def pulse(length,st,du,note,g,step=.5):
    N=int(length*SR); o=np.zeros((N,2)); k=0
    while k*step<du:
        n=int(.42*SR); t=np.arange(n)/SR; f=hz(note+(0,0,12,0,0,7,0,0)[k%8]); w=sum(np.sin(2*np.pi*f*h*t)/h for h in range(1,9)); y=fftlp(w,500)*np.exp(-t*9)*np.minimum(1,t/.006)*(.7+.3*(k%4==0)); i=int((st+k*step)*SR); m=min(n,N-i)
        if m>0: p=.35+.3*(k%2); o[i:i+m]+=np.stack([y*np.sqrt(1-p),y*np.sqrt(p)],1)[:m]*g*np.interp(k*step/du,[0,.35,.85,1],[0,1,1,.2])
        k+=1
    return o
def boom(length,st,g):
    N=int(length*SR); o=np.zeros((N,2)); n=min(int(5*SR),N-int(st*SR)); t=np.arange(n)/SR; r=np.random.default_rng(3).normal(size=n); y=np.sin(2*np.pi*(36*t+9*(1-np.exp(-t*7))))*np.exp(-t*1.1)+fftlp(r,140)*np.exp(-t*2)*2.2; o[int(st*SR):int(st*SR)+n]=(y*np.minimum(1,t/.02)*g)[:,None]; return o
def echo(x,d,fb,n=6,lp=2200):
    o=x.copy(); y=x
    for k in range(1,n):
        y=fftlp(np.roll(y,int(d*SR),0)*fb,lp)[:,::-1]; y[:int(d*k*SR)]=0; o+=y
    return o
def rev(x,rt=5.5,wet=.35,damp=3200,seed=5):
    n=int(rt*SR); r=np.random.default_rng(seed).normal(size=(n,2)); t=np.arange(n)/SR; ir=fftlp(r,damp,1)*np.exp(-6.9*t/rt)[:,None]*np.minimum(1,t/.035)[:,None]; ir/=np.sqrt((ir**2).sum(0)); L=len(x)+n; w=np.fft.irfft(np.fft.rfft(x,L,axis=0)*np.fft.rfft(ir,L,axis=0),L,axis=0)[:len(x)]; return x*(1-wet*.4)+w*wet
SW=[(0,.02),(.45,1),(.75,.9),(1,.02)]; CR=[(0,.02),(.9,1),(1,.3)]; HO=[(0,.05),(.2,.9),(.8,.85),(1,.05)]
def mix(M,length,gains,extra,name,lufs,fin=.8,fout=3,echoes=()):
    y=np.zeros((int(length*SR),2))
    for p,ev in M.t.items():
        x=stem(p,ev,length); g=gains.get(p,1)
        if p in echoes: x=echo(x,.62,.55)
        y+=rev(x,6 if p in(FL,HORN,HARP,CEL) else 5,.55 if p in(FL,HORN,CEL) else .38)*g
    for e in extra: y+=rev(e,5,.25)
    X=np.fft.rfft(y,axis=0); f=np.fft.rfftfreq(len(y),1/SR); y=np.fft.irfft(X*(1/np.sqrt(1+(28/np.maximum(f,1e-3))**6))[:,None],len(y),axis=0); t=np.arange(len(y))/SR; y*=(np.clip(t/fin,0,1)*np.clip((length-t)/fout,0,1))[:,None]; y=np.tanh(y/np.abs(y).max()*1.3)*.7
    w=f'{OUT}/{name}.wav'; sf.write(w,y,SR); subprocess.run(['ffmpeg','-v','error','-y','-i',w,'-af',f'treble=g=3.5:f=1400:w=0.6,loudnorm=I={lufs}:TP=-3:LRA=14','-ar','44100','-b:a','112k',f'{OUT}/{name}.mp3'],check=True)
# The theme is four rising notes that slip back a semitone: D A E Eb
if 'opening' in WHICH:
    L=41; M=Mid(); X=[]
    for n,v in ((26,70),(38,62)): M.n(CB,0,14,n,v,[(0,.05),(.3,.9),(1,.6)])
    M.n(VC,1,12,45,60,SW); M.n(SLOW,3.5,8.5,57,50,SW); M.n(SLOW,5.5,6.5,64,44,SW)
    for s,n,d in ((3,74,1.6),(4.7,81,1.5),(6.3,88,1.1),(7.5,87,2.6)): M.n(FL,s,d,n,56,HO)
    for k,n in enumerate((50,57,64,69,76)): M.n(HARP,.9+k*.16,2.5,n,46)
    X+=[sub(L,0,20,26,.10),pad(L,1.2,11,[38,45,52],.50),pad(L,10,10,[34,41,50,57],.46)]
    # the detective: low strings move Bb, G minor, back to D; horn takes the theme
    for s,ns in ((10.4,(34,46,53,57)),(15,(31,43,50,58))):
        for n in ns: M.n(STR if n>45 else VC,s,5.4,n,50,SW)
    for s,n,d in ((12.6,50,1.5),(14.2,57,1.5),(15.8,64,1.2),(17.1,63,2.2)): M.n(HORN,s,d,n,58,HO)
    # the body: high trembling cluster, a slow pulse, then the drop
    for n in (74,75,80,81): M.n(TREM,18.6,5.6,n,40,CR)
    for s in (19.2,20.4,21.6): M.n(TIMP,s,1,38,44); M.n(TIMP,s+.28,1,38,30)
    X+=[boom(L,21.9,.55),pad(L,21.6,7,[26,38,45,51],.55,200,1100,.3)]
    for n in (38,50,57,62): M.n(SLOW,22,6,n,46,SW)
    for s,n,d in ((23.6,86,1.3),(25,85,2.4)): M.n(FL,s,d,n,44,HO)
    # the chips: a cold electronic pulse under plucked strings
    X+=[pulse(L,26.2,11,38,.34),pad(L,28,10,[38,45,52,56],.42),sub(L,26,14,26,.10)]
    for k in range(9): M.n(PIZZ,27+k*1.0,.4,(50,57,51,56)[k%4],34)
    for s,n in ((28.4,88),(30.4,87),(32.4,93)): M.n(CEL,s,2,n,36)
    for n in (62,64,69,75): M.n(TREM,30.5,6,n,34,SW)
    M.n(CB,26,13,26,60,SW); M.n(VC,27,12,38,54,SW)
    mix(M,L,{FL:.62,HORN:.8,TREM:.55,CB:1.2,VC:.9,TIMP:1.0,HARP:.8,CEL:.6,PIZZ:.55,STR:.75,SLOW:.75},X,'opening',-23,.6,5,(FL,HARP,CEL,PIZZ))
if 'bed' in WHICH: # quiet loop under decisions and later scenes; starts and ends in silence
    L=84; M=Mid(); X=[]
    for i,(b,ch) in enumerate(((26,(38,45,52)),(34,(34,41,53)),(31,(43,50,58)),(33,(45,52,57)),(26,(38,45,51)))):
        s=i*15.5; M.n(CB,s,18,b,52,SW); X.append(pad(L,s,18,list(ch),.42,220,900)); X.append(sub(L,s,17,b,.05))
        for n in ch: M.n(SLOW,s+3,12,n+12,34,SW)
    for s,seq in ((8,(74,81,88,87)),(39,(69,76,83,82)),(64,(74,81,80))):
        for k,n in enumerate(seq): M.n(FL,s+k*1.9,1.8,n,42,HO)
    for s,seq in ((24,(50,57,64,63)),(53,(45,52,59,58))):
        for k,n in enumerate(seq): M.n(HORN,s+k*2,1.9,n,42,HO)
    for s in (18,33,48,70): 
        for k,n in enumerate((62,69,76)): M.n(HARP,s+k*.22,2,n,30)
    X.append(pulse(L,30,16,38,.14)); X.append(pulse(L,58,14,33,.12))
    mix(M,L,{FL:.5,HORN:.6,CB:1.1,SLOW:.6,HARP:.55},X,'bed',-28,3,5,(FL,HARP))
if 'ending' in WHICH: # the theme again, and this time the last note stays up
    L=46; M=Mid(); X=[]
    for s,b,ch in ((0,26,(50,57,64)),(10,31,(50,59,66)),(20,33,(52,57,64)),(29,26,(50,57,66))):
        d=11 if s<29 else 16; M.n(CB,s,d,b,56,SW); X.append(pad(L,s,d,[n-12 for n in ch],.45,240,1300)); X.append(sub(L,s,d,b,.06))
        for n in ch: M.n(STR,s+.5,d-.5,n,46,SW)
    for s,n,d in ((2,50,2),(4.2,57,2),(6.4,64,1.6),(8.2,63,2.4),(20.5,50,2),(22.7,57,2),(24.9,64,2),(27.1,66,5)): M.n(HORN,s,d,n,56,HO)
    for s,n,d in ((12,74,1.8),(14,81,1.8),(16,88,1.6),(17.8,86,3),(31,81,2),(33.2,88,2),(35.4,90,5)): M.n(FL,s,d,n,46,HO)
    for s in (0.5,10,20,29): 
        for k,n in enumerate((50,57,62,66 if s>9 else 65,69)): M.n(HARP,s+k*.2,3,n,38)
    mix(M,L,{FL:.55,HORN:.8,CB:1.1,STR:.75,HARP:.7},X,'ending',-24,1,7,(FL,HARP))
