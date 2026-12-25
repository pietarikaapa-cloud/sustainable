# Records the detective's narration with Kokoro (open text-to-speech model, runs on this computer).
# usage: python3 voice.py MODEL_DIR OUT_DIR [mix speed pitch] [only]
import sys,os,json,subprocess,numpy as np,soundfile as sf,onnxruntime as ort
from kokoro_onnx import Kokoro
C,OUT=sys.argv[1:3]; mix=sys.argv[3] if len(sys.argv)>3 else 'am_onyx:.6,am_michael:.4'; speed=float(sys.argv[4]) if len(sys.argv)>4 else .86; pitch=float(sys.argv[5]) if len(sys.argv)>5 else .94; only=sys.argv[6].split(',') if len(sys.argv)>6 else None
os.makedirs(OUT,exist_ok=True); L=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'lines.json')))
k=Kokoro.from_session(ort.InferenceSession(C+'/model_quantized.onnx',providers=['CPUExecutionProvider']),C+'/voices.bin')
v=sum(k.get_voice_style(n)*float(w) for n,w in (p.split(':') for p in mix.split(','))); SR=24000; D={}
def trim(x):
    i=np.where(np.abs(x)>.006)[0]; return x[max(0,i[0]-600):i[-1]+2400]
for n,t in L.items():
    if only and n not in only: continue
    import re; parts=[p for p in re.findall(r'(?:A\.I\.|[^.])+\.',t)]; o=[]
    for j,p in enumerate(parts):
        a,_=k.create(p.strip(),voice=v,speed=speed/pitch,lang='en-us'); o+=[trim(a.astype(np.float32))]
        if j<len(parts)-1: o+=[np.zeros(int(SR*.42),np.float32)] # a breath between sentences
    w=f'{OUT}/{n}.wav'; sf.write(w,np.concatenate(o),SR)
    # slightly lower pitch, close-microphone warmth, gentle compression, a short dark room
    subprocess.run(['ffmpeg','-v','error','-y','-i',w,'-af',f'asetrate={int(SR*pitch)},aresample=48000,highpass=f=65,equalizer=f=140:t=q:w=0.9:g=3.5,equalizer=f=3200:t=q:w=1.2:g=-1.5,lowpass=f=9500,acompressor=threshold=-22dB:ratio=3:attack=8:release=160:makeup=2,aecho=0.9:0.5:23|37|61:0.10|0.07|0.05,loudnorm=I=-17:TP=-1.5:LRA=7','-ar','48000','-ac','1','-b:a','80k',f'{OUT}/{n}.mp3'],check=True); os.remove(w)
    D[n]=round(sf.info(f'{OUT}/{n}.mp3').duration,2)
print(json.dumps(D))
