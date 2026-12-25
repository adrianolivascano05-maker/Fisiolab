"""Convierte la malla humana CC0 de MakeHuman en el cuerpo del maniquí (src/gallery/three/mannequin/mannequin.bin)."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from mh import *
OUT=sys.argv[1]
nz=lambda a:a/np.linalg.norm(a)
def basis(y,xh):
    y=nz(y); x=nz(xh-y*(xh@y)); return np.stack([x,y,np.cross(x,y)],1)
def aff(o,R,s=(1,1,1)):
    M=np.eye(4); M[:3,:3]=R*np.array(s); M[:3,3]=o; return M      # local del esqueleto -> malla
def rotY(d): c,s=np.cos(d),np.sin(d); return np.array([[c,0,s],[0,1,0],[-s,0,c]])
SPY=[-6,3,12,21,30,38,46]
NAMES=[f'sp{i}' for i in range(len(SPY))]+['nk','hd','jw']
for s in 'rl': NAMES+=[f'{s}_{k}' for k in ['cl','sc','ua0','ua1','fa0','fa1','fa2','ha','th0','th1','sh0','ft']]+[f'{s}_f{i}{k}' for i in range(5) for k in range(3)]
IX={n:i for i,n in enumerate(NAMES)}; NB=len(NAMES)
ZT=2.0   # eje del tronco de la malla respecto al del esqueleto
DIMS=dict(ua=31,fa=26,th=43,sh=42)
HAND=[]
PH=[]            # articulaciones de cada dedo sobre la curva del esqueleto (s, cm)
FL=[8.5,9.4,8.9,7.0]; FX=[2.9,.95,-1.0,-2.85]; SPREAD=[-3,0,2.5,6]

def person(mix,extra=None,scale=None):
    v=shape(mix)
    if extra is not None: v=extra(v)
    body=v[:13380]; s=scale or 175/(np.ptp(body[:,1])); v=v*s
    J=joints(v); hipy=J['l-upper-leg'][1] if 'l-upper-leg' in J else bone(J,'upperleg01.L')[1]
    off=np.array([0,hipy,bone(J,'upperleg01.L')[2]+1.2]); v=v-off; J={k:p-off for k,p in J.items()}
    M=[None]*NB
    ky=1.028
    for i,y in enumerate(SPY): M[IX[f'sp{i}']]=aff([0,y/ky,ZT],np.eye(3),(1,1/ky,1))
    M[IX['nk']]=aff([0,53.5/ky,ZT-.2],np.eye(3),(1,1/ky,1))
    HZ=5.0; M[IX['hd']]=M[IX['jw']]=aff([0,71.5-1.0,HZ],np.eye(3),(1,1,1))
    for sd in 'rl':
        g=1 if sd=='l' else -1; S='.L' if sd=='l' else '.R'; B=lambda n,e='head':bone(J,n+S,e)
        sh=B('upperarm01')+np.array([-.5*g,1.0,-1.0]); el=B('lowerarm01'); wr=B('wrist')
        M[IX[f'{sd}_cl']]=M[IX[f'{sd}_sc']]=aff([0,49/ky,ZT],np.eye(3),(1,1/ky,1))
        u=nz(el-sh); f=nz(wr-el); z=nz(f-(f@u)*u); Ru=np.stack([np.cross(-u,z),-u,z],1); lu=np.linalg.norm(el-sh)
        for k in ('ua0','ua1'): M[IX[f'{sd}_{k}']]=aff(sh,Ru,(1,lu/DIMS['ua'],1))
        x=Ru[:,0]; Rf=np.stack([x,-f,np.cross(x,-f)],1); lf=np.linalg.norm(wr-el)
        k3=B('finger3-1'); xh=(B('finger2-1')-B('finger5-1'))*g; Rh=basis(wr-k3,xh)
        zl=Rf.T@Rh[:,2]; th=np.arctan2(zl[0],zl[2])
        for k,fr in (('fa0',0),('fa1',.5),('fa2',1)): M[IX[f'{sd}_{k}']]=aff(el,Rf@rotY(th*fr),(1,lf/DIMS['fa'],1))
        if sd=='l': print('  giro antebrazo en reposo',np.degrees(th).round(0),'brazo',lu.round(1))
        # Mano: a escala uniforme (18,9 cm de muñeca a punta del corazon, lo normal para 175 cm) y huesos rigidos: no se deforma
        sc=(np.linalg.norm(k3-wr)+sum(np.linalg.norm(B(f'finger3-{k}','tail')-B(f'finger3-{k}')) for k in (1,2,3)))/18.9; M[IX[f'{sd}_ha']]=aff(wr,Rh,(sc,sc,sc)); HJ=[]
        # dedos: índice a meñique y pulgar
        for i in range(5):
            n=i+2 if i<4 else 1
            P=[B(f'finger{n}-{k}') for k in (1,2,3)]+[B(f'finger{n}-3','tail')]
            L=[np.linalg.norm(P[k+1]-P[k]) for k in range(3)]
            if i<4: q=FL[i]/sum(L); S_=[0,L[0]*q,(L[0]+L[1])*q,FL[i]]
            else: S_=[1.9,5.4,8.2,10.6]
            if sd=='l': PH.append(S_) if len(PH)<5 else None
            for k in range(3):
                d=nz(P[k+1]-P[k])
                if i<4: xx=Rh[:,0]
                else:
                    a=nz(P[1]-P[0]); b=nz(P[3]-P[2]); xx=np.cross(-a,nz(b-(b@a)*a))      # eje de flexión del pulgar
                R=basis(-d,xx); M[IX[f'{sd}_f{i}{k}']]=aff(P[k],R,(sc,sc,sc))
            HJ.append([(Rh.T@(p_-wr)/sc).round(3).tolist() for p_ in P])
        if sd=='l': HAND.clear(); HAND.extend(HJ); print('  escala mano',round(sc,3))
        hp=B('upperleg01').copy(); hp[0]=9.6*g; hp[2]=0; kn=B('lowerleg01'); an=B('foot')
        for k in ('th0','th1'): M[IX[f'{sd}_{k}']]=aff(hp,basis(hp-kn,np.array([1.,0,0])),(1,np.linalg.norm(kn-hp)/DIMS['th'],1))
        M[IX[f'{sd}_sh0']]=aff(kn,basis(kn-an,np.array([1.,0,0])),(1,np.linalg.norm(an-kn)/DIMS['sh'],1))
        M[IX[f'{sd}_ft']]=aff(an+np.array([0,7-7.0,0]),np.eye(3),(1,1,1))
    return v,J,np.array(M),s

def local(M,p): Mi=np.linalg.inv(M); return p@Mi[:3,:3].T+Mi[:3,3]
def lin(t,nodes):
    """Pesos lineales a trozos de t entre los nodos."""
    t=np.clip(t,nodes[0],nodes[-1]); w=np.zeros((len(t),len(nodes)))
    i=np.clip(np.searchsorted(nodes,t,side='right')-1,0,len(nodes)-2); n=np.array(nodes); f=(t-n[i])/(n[i+1]-n[i])
    r=np.arange(len(t)); w[r,i]=1-f; w[r,i+1]+=f; return w
def weights(v,M):
    n=len(v); D={k:np.zeros(n) for k in W}
    for k,l in W.items():
        for i,w in l: D[k][int(i)]=w
    tot=sum(D.values()); 
    out=np.zeros((n,NB)); add=lambda b,w: out.__setitem__((slice(None),IX[b]),out[:,IX[b]]+w)
    SD=lambda *p: sum(D[k] for k in D if any(k.startswith(q) for q in p) and not k.endswith(('.L','.R')))
    sp=sum(D[k] for k in D if k=='root' or k.startswith(('spine','pelvis','breast')))
    y=v[:,1]*1.028; wl=lin(y,SPY)
    for i in range(len(SPY)): add(f'sp{i}',sp*wl[:,i])
    add('nk',sum(D[k] for k in D if k.startswith('neck')))
    known=('root','spine','pelvis','breast','neck','clavicle','shoulder','upperarm','lowerarm','wrist','metac','finger','upperleg','lowerleg','foot','toe','jaw')
    jaw=D['jaw']+sum(D[k] for k in D if k.startswith(('tongue','oris03','oris07')) )
    add('jw',jaw); add('hd',sum(D[k] for k in D if not k.startswith(known) and not k.startswith(('tongue','oris03','oris07'))))
    for sd in 'rl':
        S='.L' if sd=='l' else '.R'; g=lambda *p: sum(D[k] for k in D if k.startswith(p) and k.endswith(S))
        add(f'{sd}_cl',g('clavicle')); add(f'{sd}_sc',g('shoulder01'))
        q=lambda b: -local(M[IX[f'{sd}_{b}']],v)[:,1]
        w=lin(q('ua0')/31,[.05,.75]); a=g('upperarm'); add(f'{sd}_ua0',a*w[:,0]); add(f'{sd}_ua1',a*w[:,1])
        w=lin(q('fa0')/26,[.1,.55,.97]); a=g('lowerarm'); [add(f'{sd}_fa{i}',a*w[:,i]) for i in range(3)]
        add(f'{sd}_ha',g('wrist','metac'))
        for i in range(5):
            for k in range(3): add(f'{sd}_f{i}{k}',g(f'finger{i+2 if i<4 else 1}-{k+1}'))
        w=lin(q('th0')/43,[.05,.7]); a=g('upperleg'); add(f'{sd}_th0',a*w[:,0]); add(f'{sd}_th1',a*w[:,1])
        add(f'{sd}_sh0',g('lowerleg')); add(f'{sd}_ft',g('foot','toe'))
    return out/np.maximum(out.sum(1,keepdims=True),1e-9)

# ---------- mallas ----------
class Mesh:
    def __init__(s,v,f,w,uv=None): s.v=v; s.f=f; s.w=w; s.uv=uv if uv is not None else np.zeros((len(v),2))
def compact(m):
    u,i=np.unique(m.f,return_inverse=True); r=Mesh(m.v[u],i.reshape(m.f.shape),m.w[u],m.uv[u]); return r
def take(v,w,sel,uvs=True):
    """Submalla de caras cuádruples con vértices duplicados en las costuras de textura."""
    fv=F[sel]; ft=FT[sel]; key=fv.astype(np.int64)*100000+ft; u,i=np.unique(key,return_inverse=True)
    vi=(u//100000).astype(int); ti=(u%100000).astype(int)
    return Mesh(v[vi],i.reshape(-1,4),w[vi],UV[ti]),vi
def tri(m):
    q=m.f; t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]); t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
    return Mesh(m.v,t,m.w,m.uv)
def weld(v,eps=1e-3): _,i,inv=np.unique(np.round(v/eps).astype(np.int64),axis=0,return_index=True,return_inverse=True); return i,inv.reshape(-1)
def normals(v,f,inv=None):
    n=np.zeros_like(v); a=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
    for k in range(3): np.add.at(n,f[:,k],a)
    if inv is not None:
        g=np.zeros((inv.max()+1,3)); np.add.at(g,inv,n); n=g[inv]
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)
def edges(f):
    e=np.concatenate([f[:,[i,(i+1)%f.shape[1]]] for i in range(f.shape[1])]); return np.sort(e,1)
def catmull(m):
    f=m.f; A=np.concatenate([m.v,m.w,m.uv],1); n=len(A)
    e,ei,cnt=np.unique(edges(f),axis=0,return_inverse=True,return_counts=True); ei=ei.reshape(4,-1).T
    fp=A[f].mean(1); mid=(A[e[:,0]]+A[e[:,1]])/2; s=np.zeros_like(mid)
    for k in range(4): np.add.at(s,ei[:,k],fp)
    ep=np.where((cnt==2)[:,None],(mid+s/2)/2,mid)
    val=np.zeros(n); Fq=np.zeros_like(A); Rm=np.zeros_like(A); nf=np.zeros(n)
    for k in range(4): np.add.at(Fq,f[:,k],fp); np.add.at(nf,f[:,k],1)
    for k in range(2): np.add.at(Rm,e[:,k],mid); np.add.at(val,e[:,k],1)
    val=np.maximum(val,1); vp=(Fq/np.maximum(nf,1)[:,None]+2*Rm/val[:,None]+(val-3)[:,None]*A)/val[:,None]
    b=cnt==1; be=e[b]; bs=np.zeros_like(A); bc=np.zeros(n)
    for k in range(2): np.add.at(bs,be[:,k],A[be[:,1-k]]); np.add.at(bc,be[:,k],1)
    isb=bc>0; vp[isb]=(bs[isb]+6*A[isb])/8 if (bc[isb]==2).all() else A[isb]
    N=np.concatenate([vp,ep,fp]); eo=n; fo=n+len(e); fi=np.arange(len(f))+fo
    q=np.concatenate([np.stack([f[:,k],eo+ei[:,k],fi,eo+ei[:,(k+3)%4]],1) for k in range(4)])
    W0=m.w.shape[1]; return Mesh(N[:,:3],q,N[:,3:3+W0],N[:,3+W0:])
def refine(m,big):
    """Subdivide (Catmull-Clark) solo las caras con algún lado de más de `big` cm: cráneo, tronco y miembros; triángulos."""
    f=m.f; n=len(m.v); c=catmull(m); L_=np.stack([np.linalg.norm(m.v[f[:,k]]-m.v[f[:,(k+1)%4]],axis=1) for k in range(4)],1); on=L_.max(1)>big[f].mean(1)
    e,ei=np.unique(edges(f),axis=0,return_inverse=True); ei=ei.reshape(4,-1).T; used=np.zeros(len(e),bool); used[ei[on].reshape(-1)]=True; eo=n; fo=n+len(e); T=[]
    for q,(a,g) in enumerate(zip(f,ei)):
        if on[q]:
            for k in range(4): T+=[[a[k],eo+g[k],fo+q],[a[k],fo+q,eo+g[(k+3)%4]]]
        else:
            P=[]
            for k in range(4):
                P.append(a[k]); 
                if used[g[k]]: P.append(eo+g[k])
            if len(P)==4: T+=[[P[0],P[1],P[2]],[P[0],P[2],P[3]]]
            else: T+=[[P[k],P[(k+1)%len(P)],fo+q] for k in range(len(P))]
    return compact(Mesh(c.v,np.array(T),c.w,c.uv))
def clip(m,val):
    """Se queda con la parte de la malla de triángulos donde val>0, con el borde cortado limpio."""
    f=m.f; p=val>0; A=np.concatenate([m.v,m.w,m.uv,val[:,None]],1); new=[]; memo={}; out=[]
    def cut(a,b):
        k=(min(a,b),max(a,b))
        if k not in memo:
            t=val[a]/(val[a]-val[b]); memo[k]=len(A)+len(new); new.append(A[a]+(A[b]-A[a])*t)
        return memo[k]
    c=p[f].sum(1); out.append(f[c==3])
    ex=[]
    for t in f[(c==1)|(c==2)]:
        q=p[t]
        if q.sum()==1:
            i=int(np.argmax(q)); a,b,d=t[i],t[(i+1)%3],t[(i+2)%3]; ex.append([a,cut(a,b),cut(a,d)])
        else:
            i=int(np.argmin(q)); a,b,d=t[i],t[(i+1)%3],t[(i+2)%3]; x,y=cut(b,a),cut(d,a); ex+=[[b,d,x],[d,y,x]]
    if ex: out.append(np.array(ex))
    A=np.concatenate([A,np.array(new)]) if new else A; w=m.w.shape[1]
    return compact(Mesh(A[:,:3],np.concatenate(out),A[:,3:3+w],A[:,3+w:-1]))
def smooth(v,f,n,lam=.5,fix=None):
    e=np.unique(edges(f),axis=0); d=np.zeros(len(v)); [np.add.at(d,e[:,k],1) for k in (0,1)]
    for _ in range(n):
        s=np.zeros_like(v); np.add.at(s,e[:,0],v[e[:,1]]); np.add.at(s,e[:,1],v[e[:,0]]); q=v+lam*(s/np.maximum(d,1)[:,None]-v)
        v=np.where(fix[:,None],v,q) if fix is not None else q
    return v
def border(f):
    e,c=np.unique(edges(f),axis=0,return_counts=True); return e[c==1]
def hem(m,width=1.1,depth=.35):
    """Vuelve el borde de la tela hacia dentro para que tenga grosor."""
    n=normals(m.v,m.f); de=np.concatenate([m.f[:,[i,(i+1)%3]] for i in range(3)]); k=np.sort(de,1); _,i,c=np.unique(k,axis=0,return_index=True,return_counts=True)
    b=de[i[c==1]]; u=np.unique(b); mp={a:j+len(m.v) for j,a in enumerate(u)}
    mv=m.v[u]-n[u]*depth
    q=np.array([[b1,b0,mp[b0]] for b0,b1 in b]+[[b1,mp[b0],mp[b1]] for b0,b1 in b])
    return Mesh(np.concatenate([m.v,mv]),np.concatenate([m.f,q]),np.concatenate([m.w,m.w[u]]),np.concatenate([m.uv,m.uv[u]]))
from scipy.spatial import cKDTree
def nearest(p,q,chunk=800):
    if len(q)>3000: return cKDTree(q).query(p,workers=2)[1]
    o=np.empty(len(p),int)
    for i in range(0,len(p),chunk): o[i:i+chunk]=((p[i:i+chunk,None]-q[None])**2).sum(2).argmin(1)
    return o
def pushout(v,bv,bn,gap):
    i=nearest(v,bv); d=((v-bv[i])*bn[i]).sum(1); k=np.maximum(gap-d,0); return v+bn[i]*k[:,None]

import struct
def prune(w):
    i=np.argsort(-w,1)[:,:4]; x=np.take_along_axis(w,i,1); x/=x.sum(1,keepdims=True); q=np.round(x*255).astype(int); q[:,0]+=255-q.sum(1); return i.astype(np.uint8),q.astype(np.uint8)

U_='macrodetails/universal-male-young-%smuscle-averageweight'; EX='expression/units/caucasian/eye-%s-closure'
MIX={'macrodetails/caucasian-male-young':1,U_%'average':.25,U_%'max':.75,EX%'left':1,EX%'right':1,'torso/torso-muscle-pectoral-incr':.35,'torso/torso-muscle-dorsi-incr':.3}
for q_ in ('upperarm','upperarm-shoulder','lowerarm','upperleg','lowerleg'):
    for s_ in 'lr': MIX[f'armslegs/{s_}-{q_}-muscle-incr']=.35
v,J,M,_=person(MIX); w=weights(v,M)
m,_=take(v,w,np.where(G=='body')[0]); i,inv=weld(m.v); q_=Mesh(m.v[i],inv[m.f],m.w[i]); hf=q_.w[:,[i for i,k in enumerate(NAMES) if '_f' in k and k[3].isdigit() or k.endswith('_ha')]].sum(1); m=refine(q_,1.6-.75*hf); n=normals(m.v,m.f); y=m.v[:,1]
SS=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
import re
full=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/gallery/three/rig.ts')).read()
# Pies: ancho, empeine y planta del esqueleto (FOOT)
a_=full.index('export const FOOT:'); FT_=np.array([[float(q) for q in l.split(',')] for l in re.findall(r'\[([-\d., ]+)\]',full[a_:full.index('];',a_)].split('= [',1)[1])])
for sd in 'lr':
    Mf=M[IX[f'{sd}_ft']]; q=local(Mf,m.v); fw=m.w[:,IX[f'{sd}_ft']]; I=np.where((fw>.3)&(q[:,1]<3.5)&(q[:,2]>-7)&(q[:,2]<21))[0]; z=q[I,2]; A_,tp_,bt_=[np.interp(z,FT_[:,0],FT_[:,k]) for k in(1,2,3)]
    zz=np.linspace(-5,18,24); W_=[];T1=[];B1=[];C1=[]
    for z0 in zz:
        k=np.abs(z-z0)<1.6; xs=q[I[k],0]; ys=q[I[k],1]; W_.append((xs.max()-xs.min())/2); C1.append((xs.max()+xs.min())/2); T1.append(ys.max()); B1.append(ys.min())
    f=lambda a: np.interp(z,zz,np.convolve(np.pad(a,2,'edge'),np.ones(5)/5,'valid')); e=SS(.3,.9,fw[I])*SS(3.5,0,q[I,1]); wd,c1,t1,b1=f(W_),f(C1),f(T1),f(B1)
    if sd=='l': print('   pie z, medio ancho malla/esq, centro, alto malla/esq',[(int(zz[i]),round(W_[i],1),round(float(np.interp(zz[i],FT_[:,0],FT_[:,1])),1),round(C1[i],1),round(T1[i],1),round(float(np.interp(zz[i],FT_[:,0],FT_[:,2])),1),round(B1[i],1)) for i in range(0,24,4)])
    sx=np.clip(A_/wd,.75,1.05); u=(q[I,1]-b1)/np.maximum(t1-b1,1); y2=np.where(z>3,bt_+u*(np.minimum(t1,tp_+.3)-bt_),q[I,1]+(bt_-b1)*(1-np.clip(u,0,1)))
    q2=q[I].copy(); q2[:,0]=(q[I,0]-c1)*(1+(sx-1)*e)+c1*(1-e); q2[:,1]=q[I,1]+(y2-q[I,1])*e; m.v[I]=q2@Mf[:3,:3].T+Mf[:3,3]
def taubin(v,f,it,k): 
    for _ in range(it): v=v+(smooth(v,f,1,.5)-v)*k[:,None]; v=v+(smooth(v,f,1,-.52)-v)*k[:,None]
    return v
# Cabeza: la de la malla, con las medidas de HEAD (rig.ts), que son las que miden las pruebas de choques
hc=np.array([0,70.5,5.0]); a_=full.index('export const HEAD:'); HT=np.array([[float(q) for q in l.split(',')] for l in re.findall(r'\[([-\d., ]+)\]',full[a_:full.index('];',a_)].split('= [',1)[1])])
h=m.v-hc; top=h[:,1].max(); chin=J['mouth'][1] if 'mouth' in J else None
sk=(h[:,1]>-6)&(np.abs(m.v[:,0])<7.2); zf,zb=h[sk&(h[:,1]>2),2].max(),h[sk,2].min(); wd=np.abs(m.v[sk&(h[:,1]>3),0]).max()
print('   cabeza malla: alto',round(top,1),'delante',round(zf,1),'detras',round(zb,1),'ancho',round(wd,1),'| esqueleto',HT[:,0].max(),HT[:,2].max(),HT[:,3].min(),HT[:,1].max())
# Craneo a la altura y anchura del esqueleto: se reparte entre toda la cabeza y la boveda, sin estirar la cara
hs=SS(-14,-9,h[:,1])*(np.hypot(m.v[:,0],h[:,2])<16); cr=SS(1.5,11,h[:,1])*(13.1-top*1.05); m.v[:,1]+=hs*(np.maximum(h[:,1],-11.2)*.05+cr); m.v[:,0]*=1+.07*hs; h=m.v-hc
# Rigida: todo lo que queda por encima de la linea que va de debajo de la barbilla a la base del occipital va al 100 % con la cabeza
ch=h[(np.abs(m.v[:,0])<1)&(h[:,2]>5)&(h[:,1]>-15)&(h[:,1]<-6)]; under=ch[ch[:,2]>ch[:,2].max()-2.5][:,1].min(); print('   barbilla',round(under,1))
lineh=np.interp(h[:,2],[-8,-3,2.5,7],[-8.0,-8.0,-9.5,under-.4]); near_=np.hypot(m.v[:,0],h[:,2])<16
k_=SS(-5.5,0,h[:,1]-lineh)*near_
jr=m.w[:,IX['jw']]/np.maximum(m.w[:,IX['jw']]+m.w[:,IX['hd']],1e-6)
# Labios: el de abajo (y el suelo de la boca) va entero con la mandibula y el de arriba con la cabeza; en las mejillas, poco a poco.
_x=np.abs(m.v[:,0]); s_=.08+2.2*SS(1.9,5,_x); g_=1-SS(63.3-s_,63.3+s_,m.v[:,1]); f_=SS(4.5,9,m.v[:,2])*(1-SS(4.5,6.5,_x)*.6); jr=g_*f_+jr*(1-f_)
low=1-SS(50,57,m.v[:,1]*1.028); H_=np.zeros(NB); H_[IX['hd']]=1; NK=np.zeros(NB); NK[IX['nk']]=1
nkz=near_&(np.abs(m.v[:,0])<8.5)&(m.v[:,1]>50); q_=(1-low)*nkz; m.w=m.w*(1-q_)[:,None]+NK*q_[:,None]; m.w=m.w*(1-k_)[:,None]+H_*k_[:,None]
# La mandibula (y el labio de abajo) conserva su parte de la cabeza: la boca se abre girando ese hueso.
m.w[:,IX['hd']]+=m.w[:,IX['jw']]; m.w[:,IX['jw']]=m.w[:,IX['hd']]*jr; m.w[:,IX['hd']]*=1-jr; print('   mandibula: vertices',int((m.w[:,IX['jw']]>.5).sum()))
rigid=k_>.999; print('   vertices de la cabeza',int(rigid.sum()),'de',len(m.v))
# Relieve: se acentua un poco el de los musculos (lo que sobresale de una version muy alisada), no en cabeza, manos ni pies
fine=m.w[:,[i for i,k in enumerate(NAMES) if '_f' in k and k[3].isdigit() or k.endswith(('_ha','_ft'))]].sum(1); g_=np.clip(1-fine*2,0,1)*(1-SS(-9,-3,h[:,1])*near_)
nn=normals(m.v,m.f); base_=smooth(m.v,m.f,30); rel=((m.v-base_)*nn).sum(1); rel=smooth(np.repeat(rel[:,None],3,1),m.f,2)[:,0]; m.v=m.v+nn*(np.clip(rel,-.6,.6)*.55*g_)[:,None]
par=np.arange(len(m.v))
while True:
    p=par.copy(); a=par[m.f].min(1); [np.minimum.at(p,m.f[:,q],a) for q in range(3)]; p=p[p]
    if (p==par).all(): break
    par=p
u,cn=np.unique(par[m.f[:,0]],return_counts=True); m=compact(Mesh(m.v,m.f[par[m.f[:,0]]==u[cn.argmax()]],m.w)); nn=normals(m.v,m.f)
hand=m.w[:,[i for i,k in enumerate(NAMES) if '_f' in k and k[3].isdigit() or k.endswith('_ha')]].sum(1)
near=lambda c_,R: np.exp(-(((m.v-np.array(c_))**2).sum(1))/(2*R*R))
sho=np.maximum(near([17,45,-1],9),near([-17,45,-1],9)); hip=np.maximum(near([10,-2,0],8),near([-10,-2,0],8)); nek=near([0,55,1],7)
kw=np.clip(np.maximum.reduce([sho,hip,nek])*1.4,0,1)*np.clip(1-3*hand,0,1)
rg=m.w[:,IX['hd']]+m.w[:,IX['jw']]>.999; w0=m.w.copy(); m.w=smooth(m.w,m.f,3,.5*np.clip(1-3*hand,0,1)[:,None]); m.w=smooth(m.w,m.f,22,.6*kw[:,None]); m.w=np.where(rg[:,None],w0,m.w); m.w/=m.w.sum(1,keepdims=True)
# Hombro: tronco -> clavicula -> escapula y deltoides (giran la mitad que el brazo) -> brazo, en orden y sin saltos.
ss=lambda x,a,b: (lambda q: q*q*(3-2*q))(np.clip((x-a)/(b-a),0,1))
for sd in 'rl':
    g=1 if sd=='l' else -1; C_=IX[f'{sd}_cl']; H_=IX[f'{sd}_sc']; U0=IX[f'{sd}_ua0']; U1=IX[f'{sd}_ua1']; S0=M[U0][:3,3]; u=(m.v-S0)@nz(np.array([.85*g,-.5,0]))
    for U in (U0,U1): k_=ss(u,-3,8); m.w[:,H_]+=m.w[:,U]*(1-k_); m.w[:,U]*=k_
    k_=ss(u,-10,-1); m.w[:,C_]+=m.w[:,H_]*(1-k_); m.w[:,H_]*=k_
m.w=np.where(rg[:,None],m.w,smooth(m.w,m.f,6,.5*np.clip(sho*1.6,0,1)[:,None])); m.w/=m.w.sum(1,keepdims=True)
# Se modela y se guarda en la postura de la app: de pie, con los brazos casi pegados. Asi el hombro es bueno donde mas se ve.
_b={n:float(re.search(n+r': ([-\d.]+)',full).group(1)) for n in('shoulderHalf','shoulderY','shoulderZ')}; M2=M.copy(); ARM=22
for i,y0 in enumerate(SPY): M2[IX[f'sp{i}']]=aff([0,y0,ZT],np.eye(3),(1,1,1))
M2[IX['nk']]=aff([0,53.5,ZT-.2],np.eye(3),(1,1,1)); M2[IX['hd']]=M2[IX['jw']]=aff([0,71.5,5.0],np.eye(3),(1,1,1))
nz2=lambda A: (lambda q: q[0]@q[2])(np.linalg.svd(A)) # giro a medio camino
unit=lambda A: A[:3,:3]/np.linalg.norm(A[:3,:3],axis=0)
for sd in 'rl':
    g=1 if sd=='l' else -1; M2[IX[f'{sd}_cl']]=M2[IX[f'{sd}_sc']]=aff([0,49,ZT],np.eye(3),(1,1,1))
    Ru=unit(M[IX[f'{sd}_ua0']]); d=-Ru[:,1]; tg=nz(np.array([np.sin(np.radians(ARM))*g,-np.cos(np.radians(ARM)),0])); ax=np.cross(d,tg); s_=np.linalg.norm(ax); c_=d@tg; K_=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); Q_=np.eye(3)+K_+K_@K_*((1-c_)/s_**2)
    sh=np.array([_b['shoulderHalf']*g,_b['shoulderY'],_b['shoulderZ']]); el=sh+tg*DIMS['ua']
    for k in('ua0','ua1'): M2[IX[f'{sd}_{k}']]=aff(sh,Q_@Ru,(1,1,1))
    M[IX[f'{sd}_sc']]=aff(M[IX[f'{sd}_ua0']][:3,3],np.eye(3),(1,1,1)); M2[IX[f'{sd}_sc']]=aff(sh,nz2(np.eye(3)+Q_),(1,1,1))
    for k in('fa0','fa1','fa2'): M2[IX[f'{sd}_{k}']]=aff(el,Q_@unit(M[IX[f'{sd}_{k}']]),(1,1,1))
    wr=el-(Q_@unit(M[IX[f'{sd}_fa0']]))[:,1]*DIMS['fa']; w0_=M[IX[f'{sd}_ha']][:3,3]; T_=np.eye(4); T_[:3,:3]=Q_; T_[:3,3]=wr-Q_@w0_
    for k in ['ha']+[f'f{i}{j}' for i in range(5) for j in range(3)]: M2[IX[f'{sd}_{k}']]=T_@M[IX[f'{sd}_{k}']]
    if sd=='l': print('   brazo en reposo de',np.degrees(np.arccos(-d[1])).round(0),'a',ARM)
LEG=5
for sd in 'rl':
    g=1 if sd=='l' else -1; Rt=unit(M[IX[f'{sd}_th0']]); tg=nz(np.array([np.sin(np.radians(LEG))*g,-np.cos(np.radians(LEG)),0])); Rn=basis(-tg,np.array([1.,0,0])); hp=np.array([9.6*g,0,0]); kn=hp+tg*DIMS['th']; an=kn+tg*DIMS['sh']
    for k in('th0','th1'): M2[IX[f'{sd}_{k}']]=aff(hp,Rn,(1,1,1))
    M2[IX[f'{sd}_sh0']]=aff(kn,Rn,(1,1,1)); M2[IX[f'{sd}_ft']]=aff(an,np.eye(3),(1,1,1))
    if sd=='l': print('   app/malla cadera',M[IX['l_th0']][:3,3].round(1),'rodilla',kn.round(1),M[IX['l_sh0']][:3,3].round(1),'tobillo',an.round(1),M[IX['l_ft']][:3,3].round(1),'hombro',M2[IX['l_ua0']][:3,3].round(1),M[IX['l_ua0']][:3,3].round(1),'codo',M[IX['l_fa0']][:3,3].round(1))
D_=np.einsum('bij,bjk->bik',M2,np.linalg.inv(M))
for sd in 'rl': M2[IX[f'{sd}_sc']][:3,:3]=np.eye(3)
m.v=np.einsum('vb,bij,vj->vi',m.w,D_[:,:3,:],np.concatenate([m.v,np.ones((len(m.v),1))],1)); M=M2
sho=np.maximum(near([16,46,-1],7.5),near([-16,46,-1],7.5)); nap=near([0,60,-3],5)*(1-rg); ing=np.maximum(near([10,-9,1],8),near([-10,-9,1],8))
for _ in range(3):   # rellena los hoyos entre trapecio, clavicula y deltoides, y el pliegue de la nuca
    nn=normals(m.v,m.f); hole=np.clip(((smooth(m.v,m.f,26)-m.v)*nn).sum(1),0,2); hole=smooth(np.repeat(hole[:,None],3,1),m.f,4)[:,0]; m.v=m.v+nn*(hole*np.clip(np.maximum.reduce([sho*.9,nap,ing*.5]),0,1)*.8)[:,None]
m.v=taubin(m.v,m.f,10,np.clip(np.maximum(sho*1.2,nap*1.2),0,1)); nn=normals(m.v,m.f)
print('huecos en la malla (aristas):',len(border(m.f)))
# ---------- archivo: medio cuerpo (el izquierdo; el otro es su espejo), en diferencias y comprimido ----------
from scipy.spatial import cKDTree as KD
mv=m.v*np.array([-1,1,1]); d_,mi=KD(m.v).query(mv); print('   simetria: peor desajuste %.3f cm'%d_.max()); m.v=(m.v+m.v[mi]*np.array([-1,1,1]))/2
SW=[IX[(('l' if k[0]=='r' else 'r')+k[1:]) if k[:2] in('r_','l_') else k] for k in NAMES]; m.w=(m.w+m.w[mi][:,SW])/2
mid=mi==np.arange(len(m.v)); m.v[mid,0]=0; side=np.where(mid,0,np.sign(m.v[:,0])); keep=(side[m.f]>=0).all(1)&(side[m.f]>0).any(1); assert keep.sum()*2==len(m.f),(keep.sum(),len(m.f)); f=m.f[keep]
# Triangulos vecinos seguidos y vertices en el orden en que se estrenan: las diferencias salen pequeñas
adj={}
for i,t_ in enumerate(f):
    for k in range(3): adj.setdefault((min(t_[k],t_[(k+1)%3]),max(t_[k],t_[(k+1)%3])),[]).append(i)
from collections import deque
seen=np.zeros(len(f),bool); order=[]
for s0 in range(len(f)):
    if seen[s0]: continue
    q=deque([s0]); seen[s0]=True
    while q:
        i=q.popleft(); order.append(i); t_=f[i]
        for k in range(3):
            for j in adj[(min(t_[k],t_[(k+1)%3]),max(t_[k],t_[(k+1)%3]))]:
                if not seen[j]: seen[j]=True; q.append(j)
f=f[order]; new=-np.ones(len(m.v),int); old=[]; F2=np.zeros_like(f)
for i,t_ in enumerate(f):
    for k in range(3):
        if new[t_[k]]<0: new[t_[k]]=len(old); old.append(t_[k])
    F2[i]=new[t_]
old=np.array(old); v=m.v[old]; w=m.w[old]; lo,hi=v.min(0),v.max(0); lo[0]=0; BITS=8191*2; P_=np.round((v-lo)/(hi-lo)*BITS).astype(int)
zig=lambda a: np.where(a>=0,a*2,-a*2-1).astype(np.uint16)
par_=np.zeros(len(v),int); hw=0
for t_ in F2:                                             # cada vertice se predice con un vecino ya conocido
    for k in range(3):
        if t_[k]==hw: par_[hw]=min([x for x in t_ if x<hw] or [hw],key=lambda x:-x) if hw else 0; hw+=1
dP=P_-np.where((np.arange(len(v))==par_)[:,None],0,P_[par_]); I_=[]; hw=0
for x in F2.reshape(-1): I_.append(hw-x); hw+=x==hw      # 0: vertice nuevo
si,sw=prune(w); sw=np.round(sw/255*63).astype(int); sw[:,0]+=63-sw.sum(1); si=np.where(sw>0,si,0)
planes=lambda a:(a&255).astype(np.uint8).tobytes()+(a>>8).astype(np.uint8).tobytes()
body=b''.join(planes(zig(dP[:,k])) for k in range(3))+planes(par_*0+np.arange(len(v))-par_)+planes(np.array(I_))+b''.join(si[:,k].astype(np.uint8).tobytes() for k in range(4))+b''.join(sw[:,k].astype(np.uint8).tobytes() for k in range(1,4))
meta=dict(bones=NAMES,spine=SPY,hand=HAND,lo=lo.round(4).tolist(),step=((hi-lo)/BITS).round(9).tolist(),verts=len(v),tris=len(F2),inv=[np.linalg.inv(q).T.round(4).reshape(-1).tolist() for q in M])
h=json.dumps(meta,separators=(',',':')).encode()
import zlib
c=zlib.compressobj(9,zlib.DEFLATED,31); z=c.compress(struct.pack('<I',len(h))+h+body)+c.flush(); open(OUT+'/mannequin.bin','wb').write(z); print('   cuerpo entero:',len(m.v),'vertices,',len(m.f),'triangulos;',len(z),'bytes'); np.savez_compressed(OUT+'/cuerpo.npz',v=m.v,f=m.f,w=m.w,M=M)
