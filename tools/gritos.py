"""Recorta e junta os gritos (gravações humanas; ver som/CREDITOS.md).
uso: na pasta com os pacotes Debian hedgewars-data/ e nexuiz-data/ extraídos (e os .pk3 abertos em data.d/), oh-my-god-meme.mp3 e faaah.mp3: python3 gritos.py; saída em ../v2"""
import subprocess,numpy as np,scipy.io.wavfile as wf,json,sys
from scipy.signal import butter,sosfilt
SR=44100;H='hedgewars-data/usr/share/games/hedgewars/Data/Sounds/voices/';N='nexuiz-data/usr/share/games/nexuiz/data/data.d/sound/player/'
import glob
TC=.9
N=glob.glob('nexuiz-data/**/soldier/coms/taunt3.ogg',recursive=True)[0]
T=glob.glob('nexuiz-data/**/torus/letsgo.ogg',recursive=True)[0]
C={'omg':['oh-my-god-meme.mp3'],'faaah':['faaah.mp3'],'letsgo':['Surfer/Yessir',T],'awesome':['Surfer/Brilliant','Surfer/Amazing','Default/Brilliant'],'yeah':[N],'woohoo':['HillBilly/Victory','Surfer/Kamikaze'],'gotthis':['Surfer/Watchthis','Surfer/Thisoneismine'],'noway':['Surfer/Nooo','Surfer/Whatthe'],'uhoh':['Surfer/Uh-oh','Surfer/Oops'],'comeon':['Surfer/Comeonthen','Surfer/Hurry'],'final':['Surfer/Incoming'],'youwin':['Surfer/Victory']}
def load(p):
    p=p if p.endswith(('.ogg','.mp3')) else H+p+'.ogg';return np.frombuffer(subprocess.run(['ffmpeg','-loglevel','error','-i',p,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout,'<f4').astype(float)
def clean(x,name):
    e=np.sqrt(np.convolve(x*x,np.ones(882)/882,'same'));t=e.max()*(.12 if name.endswith('.mp3') else .06);k=np.where(e>t)[0];a=max(0,k[0]-700);b=k[-1]+2500
    if name=='HillBilly/Victory':b=int(.72*SR) # só o 'Woohoo!'
    if name==T:b=int(TC*SR)
    x=x[a:b].copy();r=min(1800,len(x)//4);x[-r:]*=np.linspace(1,0,r);x=sosfilt(butter(2,110,'high',fs=SR,output='sos'),x)
    e=np.sqrt(np.convolve(x*x,np.ones(1600)/1600,'same'))+.02*abs(x).max();x=x/e**.35;x=np.tanh(x/abs(x).max()*1.9);return x/abs(x).max()*.92 # compressão leve, sem distorcer
o=[np.zeros(6000)];n=6000;pos={}
for k,L in C.items():
    for j,f in enumerate(L):
        x=clean(load(f),f);wf.write(f'../v2/{k}{j}.wav',SR,(x*32767).astype('i2'));pos.setdefault(k,[]).append([round(n/SR,3),round(len(x)/SR+.05,3)]);o+=[x,np.zeros(8000)];n+=len(x)+8000
        # eco curto para a versão que toca na música
        d=int(.18*SR);y=np.pad(x,(0,2*d+2000));y[d:d+len(x)]+=.22*x;y[2*d:2*d+len(x)]+=.07*x;wf.write(f'../v2/m_{k}{j}.wav',SR,(y/abs(y).max()*.9*32767).astype('i2'))
wf.write('../v2/gritos.wav',SR,(np.concatenate(o)*32767).astype('i2'));json.dump(pos,open('../v2/pos.json','w'));print(json.dumps(pos))
