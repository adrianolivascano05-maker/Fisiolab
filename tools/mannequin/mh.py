import json, numpy as np, os
R=os.environ['MH']+'/makehuman/data'   # copia de https://github.com/makehumancommunity/makehuman
def load_obj(p):
    V=[];T=[];F=[];FT=[];G=[];g=None
    for l in open(p):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('vt '): T.append([float(x) for x in l.split()[1:3]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f '):
            a=[t.split('/') for t in l.split()[1:]]
            f=[int(t[0])-1 for t in a]; ft=[int(t[1])-1 if len(t)>1 and t[1] else 0 for t in a]
            if len(f)==3: f.append(f[0]); ft.append(ft[0])
            F.append(f);FT.append(ft);G.append(g)
    return np.array(V),np.array(T),np.array(F),np.array(FT),np.array(G)
def target(name,n):
    d=np.zeros((n,3))
    for l in open(f'{R}/targets/{name}.target'):
        if l[0]=='#' or not l.strip(): continue
        i,x,y,z=l.split(); d[int(i)]=[float(x),float(y),float(z)]
    return d
V0,UV,F,FT,G=load_obj(f'{R}/3dobjs/base.obj')
SK=json.load(open(f'{R}/rigs/default.mhskel')); W=json.load(open(f'{R}/rigs/default_weights.mhw'))['weights']
def shape(mix):
    v=V0.copy()
    for k,w in mix.items(): v+=w*target(k,len(V0))
    return v
def joints(v): return {k:v[i].mean(0) for k,i in SK['joints'].items()}
def bone(J,b,e='head'): return J[SK['bones'][b][e]]
