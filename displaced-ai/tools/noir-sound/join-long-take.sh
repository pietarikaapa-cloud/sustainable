# The opening (city shot A1, then the first 24 s of the 40 s take f_4) and the convoy scene (the rest of f_4).
# f_4 was extended in ten-second steps; the jumps at 20 s and 30 s are covered with dissolves.
set -e
X="-c:v libx264 -preset slow -crf 23 -maxrate 2800k -bufsize 5600k -profile:v high -pix_fmt yuv420p -c:a aac -b:a 128k -ar 48000 -movflags +faststart"
ffmpeg -nostdin -v error -y -i A1.mp4 -i f_4.mp4 -filter_complex "
[0:v]fps=24,settb=1/24,format=yuv420p[v0];[1:v]split[a][b];[a]trim=0:20,setpts=PTS-STARTPTS,fps=24,settb=1/24,format=yuv420p,tpad=stop_mode=clone:stop_duration=0.6[v1];[b]trim=20:24.3,setpts=PTS-STARTPTS,fps=24,settb=1/24,format=yuv420p[v2];
[v1][v2]xfade=fade:duration=0.6:offset=20[f];[v0][f]xfade=fade:duration=1.6:offset=8.4,fade=t=in:d=1.2,fade=t=out:st=31.8:d=0.8[v];
[0:a]atrim=0:10,volume=3dB[x0];[1:a]atrim=0:24.3,volume=5dB[x1];[x0][x1]acrossfade=d=1.6:c1=qsin:c2=qsin,afade=t=in:d=1.2,afade=t=out:st=31.4:d=1.2,alimiter=limit=0.7:level=false[s]" -map "[v]" -map "[s]" $X -force_key_frames 0,23.5 -t 32.6 opening.mp4 &
ffmpeg -nostdin -v error -y -ss 24 -i f_4.mp4 -filter_complex "
[0:v]split[a][b];[a]trim=0:6.04,setpts=PTS-STARTPTS,fps=24,settb=1/24[v0];[b]trim=6.125:15.95,setpts=PTS-STARTPTS,fps=24,settb=1/24[v1];[v0][v1]xfade=fade:duration=1:offset=5.04[v];
[0:a]asplit[c][d];[c]atrim=0:6.04,asetpts=PTS-STARTPTS[x0];[d]atrim=6.125:15.95,asetpts=PTS-STARTPTS[x1];[x0][x1]acrossfade=d=1,volume=5dB,alimiter=limit=0.84:level=false[s]" -map "[v]" -map "[s]" $X convoy.mp4 &
wait
