"""Referência independente. Requer bpy 4.5 e numpy. Rode exportar-referencia.mjs antes."""
import sys, json, math, time, zlib, struct
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:]
raiz = Path(args[0]).resolve()
foto = Path(args[args.index('--foto')+1]) if '--foto' in args else None
cupula = '--cupula' in sys.argv
teto = '--teto' in sys.argv
out = Path('fotos/cupula60' if cupula else 'fotos/dispersao60' if teto else 'fotos/natural60')
if foto: out = foto.parent
out.mkdir(parents=True,exist_ok=True)
dados = json.loads((raiz/'cena.json').read_text())
teste = '--teste' in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
cena=bpy.context.scene
cena.render.engine='CYCLES'
pref=bpy.context.preferences.addons['cycles'].preferences
if sys.platform=='darwin':
    pref.compute_device_type='METAL'
    pref.refresh_devices()
    for d in pref.devices:
        d.use=d.type=='METAL'
        if d.use: cena.cycles.device='GPU'
cena.cycles.samples=6 if teste else 16
cena.cycles.use_adaptive_sampling=True
cena.cycles.adaptive_threshold=.05
cena.cycles.adaptive_min_samples=4 if teste else 6
cena.cycles.max_bounces=7
cena.cycles.diffuse_bounces=5
cena.cycles.glossy_bounces=4
cena.cycles.use_denoising=True
cena.cycles.denoiser='OPENIMAGEDENOISE'
cena.cycles.sample_clamp_indirect=12
cena.render.use_persistent_data=True
cena.render.resolution_x=768 if teste else 3840
cena.render.resolution_y=432 if teste else 2160
cena.render.resolution_percentage=100
cena.render.image_settings.file_format='OPEN_EXR'
cena.render.image_settings.color_depth='16'
cena.render.image_settings.color_mode='RGB'
cena.render.filepath=str(raiz/'linear.exr')
def objeto(nome,data):
    ob=bpy.data.objects.new(nome,data)
    cena.collection.objects.link(ob)
    return ob
def xyz(v):return Vector((v[0],-v[2],v[1]))
def imagem(nome):
    im=bpy.data.images.load(str(raiz/(nome+'.png')))
    im.colorspace_settings.name='Non-Color'
    return im
def textura(arvore,im,tipo='TexImage'):
    tex=arvore.nodes.new('ShaderNode'+tipo)
    tex.image=im
    gam=arvore.nodes.new('ShaderNodeGamma')
    gam.inputs[1].default_value=2.
    arvore.links.new(tex.outputs[0],gam.inputs[0])
    return gam.outputs[0]

# Os dados do motor usam Y para cima. A rotação para Z mantém a orientação.
b=np.fromfile(raiz/'vertices',dtype=np.uint8).reshape(-1,40)
f=b.view('<f4')
P=f[:,[0,2,1]].copy();P[:,1]*=-1
N=b[:,28:34].copy().view('<i2').astype('f')/32767
N=N[:,[0,2,1]].copy();N[:,1]*=-1
tri=np.fromfile(raiz/'indices',dtype='<u4').reshape(-1,3)
atlas=imagem('albedo')
emissores=[]
for especial in (False,True):
    selecao=np.array([m.get('noBlock',False) for m in dados['materiais']])[b[tri[:,0],34]]==especial
    faces=tri[selecao]
    if not len(faces):continue
    geo=bpy.data.meshes.new('Apartamento')
    geo.from_pydata(P.tolist(),[],faces.tolist())
    geo.update()
    ob=objeto('Apartamento',geo)
    if especial: ob.visible_shadow=False
    geo.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
    geo.normals_split_custom_set_from_vertices(N.tolist())
    uv=geo.uv_layers.new()
    uv.data.foreach_set('uv',f[faces.ravel(),5:7].copy().ravel())
    ids=b[faces[:,0],34].astype('i')
    grupos=b[faces[:,0],35].astype('i')
    emissor=np.array([m['special'] in [4,6] for m in dados['materiais']])[ids]
    codigos,indices=np.unique(ids+256*grupos*emissor,return_inverse=True)
    for cod in codigos:
        m=dados['materiais'][cod%256]
        mat=bpy.data.materials.new(m['name']);mat.use_nodes=True
        geo.materials.append(mat)
        ar=mat.node_tree
        bs=ar.nodes.get('Principled BSDF')
        cor=textura(ar,atlas)
        ar.links.new(cor,bs.inputs['Base Color'])
        bs.inputs['Roughness'].default_value=.135 if m['name']=='inoxSemipolido' else m['rough']
        bs.inputs['Metallic'].default_value=m['metal']
        bs.inputs['Sheen Weight'].default_value=m.get('sheen',0.)
        if m['name']=='mirror':
            ar.links.remove(bs.inputs[0].links[0])
            bs.inputs[0].default_value=(.91,.93,.92,1)
            bs.inputs['Metallic'].default_value=1
            bs.inputs['Roughness'].default_value=.018
        if m['special'] in [4,6]:
            emissores.append((bs,int(cod//256),m))
        if m.get('thin') or m['name']=='shade':
            tr=ar.nodes.new('ShaderNodeBsdfTranslucent')
            ar.links.new(cor,tr.inputs[0])
            mix=ar.nodes.new('ShaderNodeMixShader');mix.inputs[0].default_value=.35
            ar.links.new(bs.outputs[0],mix.inputs[1]);ar.links.new(tr.outputs[0],mix.inputs[2])
            ar.links.new(mix.outputs[0],ar.nodes.get('Material Output').inputs[0])
    geo.polygons.foreach_set('material_index',indices.astype('i'))
# Vidro fino com Fresnel nas duas interfaces.
for g in dados['vidros']:
    pts=[]
    for i,j in [(0,0),(1,0),(1,1),(0,1)]:
        v=[g['c'],g['y'][j],g['a'][i]]
        pts.append(xyz(v if g['n']==0 else v[::-1]))
    geo=bpy.data.meshes.new('Vidro');geo.from_pydata(pts,[],[(0,1,2,3)]);geo.update()
    ob=objeto('Vidro',geo)
    mat=bpy.data.materials.new('Vidro');mat.use_nodes=True;geo.materials.append(mat)
    ar=mat.node_tree;bs=ar.nodes.get('Principled BSDF')
    bs.inputs['Metallic'].default_value=1;bs.inputs['Roughness'].default_value=.025
    tr=ar.nodes.new('ShaderNodeBsdfTransparent');tr.inputs[0].default_value=(.975,.99,.982,1)
    fr=ar.nodes.new('ShaderNodeFresnel');fr.inputs[0].default_value=1.76
    mix=ar.nodes.new('ShaderNodeMixShader')
    for k,n in enumerate([fr,tr,bs]):ar.links.new(n.outputs[0],mix.inputs[k])
    ar.links.new(mix.outputs[0],ar.nodes.get('Material Output').inputs[0])

def criar_luz(tipo,pos,d):
    l=bpy.data.lights.new(tipo,tipo);ob=objeto(tipo,l);ob.location=xyz(pos)
    ob.rotation_euler=xyz(d).to_track_quat('-Z','Y').to_euler()
    return l,ob
sol,_=criar_luz('SUN',[0,0,0],[-i for i in dados['sol']]);sol.angle=.0093
luzes=[]
for spec in dados['luzes']:
    t=spec['type'];r=spec.get('r',0)
    l,ob=criar_luz('POINT' if t=='bulb' else 'AREA',spec['p'],spec.get('d',[0,-1,0]))
    if t=='bulb':
        l.shadow_soft_size=r;pot=4*math.pi
    elif t=='disk':
        l.shape='DISK';l.size=2*r;pot=math.pi**2*r*r
    else:
        l.shape='RECTANGLE';l.size=spec['w'];l.size_y=spec['h']
        pot=math.pi*l.size*l.size_y*(math.pi if t=='strip' else 1)
    luzes.append((l,spec['g'],pot*spec['k']))
cam=objeto('Câmera',bpy.data.cameras.new('Câmera'));cena.camera=cam
cam.data.sensor_fit='VERTICAL';cam.data.clip_start=.04
cam.data.lens=cam.data.sensor_height/(2*math.tan(dados['dia']['fov']/2))
mundo=bpy.data.worlds.new('Céu');mundo.use_nodes=True;cena.world=mundo
ar=mundo.node_tree
fundo=ar.nodes.get('Background')
panorama=ar.nodes.new('ShaderNodeBackground')
panorama.inputs[1].default_value=4.
raio=ar.nodes.new('ShaderNodeLightPath')
soma=ar.nodes.new('ShaderNodeMath');soma.operation='MAXIMUM'
ar.links.new(raio.outputs['Is Camera Ray'],soma.inputs[0]);ar.links.new(raio.outputs['Is Glossy Ray'],soma.inputs[1])
mix=ar.nodes.new('ShaderNodeMixShader')
for k,n in enumerate([soma,fundo,panorama]):ar.links.new(n.outputs[0],mix.inputs[k])
ar.links.new(mix.outputs[0],ar.nodes.get('World Output').inputs[0])

# Mesma curva ACES do motor sobre os valores lineares do integrador.
def revelar(ref,destino):
    im=bpy.data.images.load(cena.render.filepath,check_existing=False)
    w,h=im.size
    assert (w,h)==(cena.render.resolution_x,cena.render.resolution_y)
    buf=np.empty(w*h*4,dtype='f');im.pixels.foreach_get(buf);bpy.data.images.remove(im)
    rgb=buf.reshape(h,w,4)[::-1,:,:3]
    def bloco(k,v):return struct.pack('>I',len(v))+k+v+struct.pack('>I',zlib.crc32(k+v))
    with destino.open('wb') as png:
        png.write(b'\x89PNG\r\n\x1a\n'+bloco(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0)))
        comp=zlib.compressobj(3)
        for j in range(0,h,64):
            c=rgb[j:j+64]*np.array(ref['wb'],dtype='f')*ref['exp']*1.42
            y=c@np.array([.2126,.7152,.0722],dtype='f')
            c*=((1+.33*np.exp(-6*y))/(1+.15*y)**.39)[:,:,None]
            c=c@np.array([[.59719,.076,.0284],[.35458,.90834,.13383],[.04823,.01566,.83777]],dtype='f')
            c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081)
            c=np.clip(c@np.array([[1.60475,-.10208,-.00327],[-.53108,1.10813,-.07276],[-.07367,-.00605,1.07602]],dtype='f'),0,1)
            y=(c@np.array([.2126,.7152,.0722],dtype='f'))[:,:,None]
            t=np.clip((y-.35)/.51,0,1);c=np.clip(c+.13*(1-t*t*(3-2*t))*(c-y),0,1)
            c=np.where(c<=.0031308,12.92*c,1.055*c**(1/2.4)-.055)
            for linha in np.rint(c*255).astype('uint8'):
                b=comp.compress(b'\0'+linha.tobytes())
                if b:png.write(bloco(b'IDAT',b))
        png.write(bloco(b'IDAT',comp.flush())+bloco(b'IEND',b''))

for hora in ['dia','noite']:
    if foto and foto.stem.split('-')[1] != hora: continue
    st=dados[hora]
    ar.links.new(textura(ar,imagem(hora),'TexEnvironment'),panorama.inputs[0])
    def cor(g,t='G'):return st[t][3*g:3*g+3]
    fundo.inputs[0].default_value=(*cor(0),1)
    def iluminar(l,rgb,fator):
        k=max(max(rgb),.00001);l.color=[x/k for x in rgb];l.energy=k*fator
    iluminar(sol,cor(1),1)
    for l,g,pot in luzes:iluminar(l,cor(g),pot)
    for bs,g,m in emissores:
        bs.inputs['Emission Color'].default_value=(*cor(g,'E'),1)
        bs.inputs['Emission Strength'].default_value=.16 if m['name']=='shade' else 1
    for nome in ['sala','quarto'] if cupula else ['teto'] if teto else ['sala','quarto','cozinha','banheiro','jantar','varanda']:
        if foto and foto.stem.split('-')[0] != nome: continue
        if teste and nome not in ['sala','cozinha']:continue
        id=foto.stem if foto else nome+'-'+hora
        destino=out/(('teste-' if teste else 'PT-')+id+'.png')
        if not teste and destino.exists():continue
        arquivo = foto or (out if teto or cupula else Path('fotos/luz60'))/(id+'.json')
        ref=json.loads(arquivo.read_text())
        if foto:
            w,h=ref['w'],ref['h']
            cena.render.resolution_x=w
            cena.render.resolution_y=h
            # Com ajuste vertical o Blender mede ambos os deslocamentos em alturas.
            cam.data.lens=cam.data.sensor_height/(2*math.tan(ref['fov']/2))
            cam.data.shift_x=ref['sx']*w/h
            cam.data.shift_y=ref['sy']
        cam.location=xyz(ref['de']);cam.rotation_euler=(xyz(ref['para'])-cam.location).to_track_quat('-Z','Y').to_euler()
        inicio=time.time()
        bpy.ops.render.render(write_still=True)
        revelar(ref,destino)
        print('CONCLUÍDO',id,round(time.time()-inicio,2),flush=True)
