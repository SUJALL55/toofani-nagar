import numpy as np,os; from PIL import Image
T='assets/world/'; g=lambda p,m='RGB':Image.open(p).convert(m).resize((1024,1024),Image.LANCZOS)
M=dict(brick='brick_wall_001',concrete='concrete_wall_007',wood='dark_wooden_planks',zinc='corrugated_iron',paint='rusty_painted_metal',shutter='painted_metal_shutter',marble='marble_01',sandstone='red_sandstone_wall',rooftile='clay_roof_tiles_02')
old=dict(ground='asphalt_02',paving='concrete_pavement',grass='grass_ground',plaster='painted_plaster_wall')
for n,a in {**M,**old}.items():
    f='tex2/'+a+'_ao.jpg'; ao=np.clip(np.asarray(g(f,'L'),int),90,255).astype(np.uint8) if os.path.exists(f) else np.full((1024,1024),255,np.uint8)
    d=np.asarray(g('wtex/'+n+'_d.webp' if n in old else 'tex2/'+a+'_d.jpg')); Image.fromarray(np.dstack([d,ao])).save(T+n+'_d.webp',quality=86,method=4,exact=True)
    if n in M: q=np.asarray(g('tex2/'+a+'_n.jpg')).copy(); q[...,2]=np.asarray(g('tex2/'+a+'_r.jpg','L')); Image.fromarray(q).save(T+n+'_n.webp',quality=88,method=4)
    print(n,d.mean((0,1)).astype(int),'ao',int(ao.mean()),'rough',int(np.asarray(g(T+n+'_n.webp'))[...,2].mean()))
