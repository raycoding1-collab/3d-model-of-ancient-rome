# Prints the camera settings of the pictures for shot.js: python3 finals.py <numbers> <width> <pixel ratio>
import json,sys
GL='{const G=R.life.fights,a=G[12],b=G[13];R.applyView([(a[0]+b[0])/2,a[1]+2.7,(a[2]+b[2])/2,216,-.5,10.2]);window.V=0}'
S={
'01_city_at_golden_hour':([-105,32,-45,136,12,540],17.3,42),
'02_the_whole_city':([-540,20,-170,205,24,1200],16.9,38),
'03_colosseum_arena':([-4,34,-2,118,4,44],14.4,62),
'04_gladiators':('glad',14.6,36),
'05_chariot_race':([-612,19.4,433,96,-7,18],9.6,33,63.25),
'06_roman_forum':([-590,22,-262,113,8,135],7.5,42),
'07_pantheon':([-1272,33,-965,27,3,102],9.4,43),
'08_inside_the_pantheon':([-1278,34,-920,160,-40,21],11.6,86),
'09_temple_of_jupiter':([-862,60,-222,118,5,120],6.7,40),
'10_tiber_island_at_sunset':([-1120,16,-62,230,12,320],18.0,38),
'11_arch_of_constantine':([-118,38,26,190,3,74],16.9,46),
'12_colosseum_by_night':([-30,50,-4,158,14,320],20.6,37),
}
ids=[k for k in S if k[:2] in sys.argv[1].split(',')]; W=int(sys.argv[2]); dsf=float(sys.argv[3]); o=[]
for n,i in enumerate(ids):
    s=S[i]; js='R.fine();' if n==0 else ''
    d={"n":i,"h":s[1],"fov":s[2]}
    if s[0]=='glad': js+=GL+'R.E.cam.fov=%s;R.setHour(%s)'%(s[2],s[1]); d.pop('h')
    else: d['v']=s[0]
    if len(s)>3: d['t']=s[3]
    if i[:2] in ('08','04'): js=js.replace('R.fine();','R.fine();R.E.shade.res=1;R.resize();') if 'fine' in js else 'R.E.shade.res=1;R.resize();'+js
    if js: d['js']=js
    o.append(d)
print(json.dumps({"w":W,"h":W*9//16,"dsf":dsf,"shots":o}))
