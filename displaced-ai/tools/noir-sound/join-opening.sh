set -e
ffmpeg -v error -y -ss 7 -i A4.mp4 -an -vf "setpts=1.5*PTS,minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:vsbmc=1" -c:v libx264 -crf 12 -preset fast A4s.mp4
# city (slowed) 11.9 | face 10 | body 7.8 with an inner dissolve | chips 5.5 + slowed 4.4 ; dissolves 1.6, 1.4, 1.4
ffmpeg -v error -y -i A1s.mp4 -i A2.mp4 -i A3.mp4 -i A4.mp4 -i A4s.mp4 -i A1.mp4 -filter_complex "
[0:v]fps=24,settb=1/24,trim=0:11.9,setpts=PTS-STARTPTS[v0];[1:v]fps=24,settb=1/24[v1];
[2:v]trim=0:2.6,setpts=PTS-STARTPTS,fps=24,settb=1/24[c1];[2:v]trim=4:10,setpts=PTS-STARTPTS,fps=24,settb=1/24[c2];[c1][c2]xfade=fade:duration=0.8:offset=1.8,fps=24,settb=1/24[v2];
[3:v]trim=1.5:7,setpts=PTS-STARTPTS,fps=24,settb=1/24,format=yuv420p[e1];[4:v]trim=0:4.4,setpts=PTS-STARTPTS,fps=24,settb=1/24,format=yuv420p[e2];[e1][e2]concat=n=2:v=1:a=0,fps=24,settb=1/24[v3];
[v0][v1]xfade=fade:duration=1.6:offset=10.3[x1];[x1][v2]xfade=fade:duration=1.4:offset=18.9[x2];[x2][v3]xfade=fade:duration=1.4:offset=25.3,fade=t=in:d=1.4,fade=t=out:st=34.4:d=0.8,format=yuv420p[v];
[5:a]atempo=0.8403,atrim=0:11.9,volume=3dB[a0];[1:a]atrim=0:10,volume=2.5dB[a1];[2:a]atrim=0:2.6,asetpts=PTS-STARTPTS[d1];[2:a]atrim=4:10,asetpts=PTS-STARTPTS[d2];[d1][d2]acrossfade=d=0.8,volume=6dB[a2];[3:a]atrim=1.5:10,asetpts=PTS-STARTPTS,apad=pad_dur=1.4,volume=9dB[a3];
[a0][a1]acrossfade=d=1.6:c1=qsin:c2=qsin[y1];[y1][a2]acrossfade=d=1.4:c1=qsin:c2=qsin[y2];[y2][a3]acrossfade=d=1.4:c1=qsin:c2=qsin,afade=t=in:d=1.4,afade=t=out:st=34:d=1.2,alimiter=limit=0.7:level=false[a]" -map "[v]" -map "[a]" -c:v libx264 -preset medium -crf 23 -maxrate 3200k -bufsize 6400k -force_key_frames 0,25.958333 -c:a aac -b:a 112k -ar 48000 -t 35.2 -movflags +faststart opening2.mp4
