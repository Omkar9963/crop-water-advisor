# Village parcel shapefile -> small file for the app. Keeps survey number and shape only.
import shapefile,json,sys,math
from shapely.geometry import shape,Polygon
src,out=sys.argv[1:3];r=shapefile.Reader(src);V={}
for sr in r.iterShapeRecords():
    a=sr.record.as_dict();a={k.lower():v for k,v in a.items()};g=shape(sr.shape.__geo_interface__)
    if g.geom_type=='MultiPolygon': g=max(g.geoms,key=lambda x:x.area)
    s=Polygon(g.exterior).simplify(1/110600,preserve_topology=True);k=(a['vill_code'],a['village'],a['mandal'],a['district']);V.setdefault(k,[]).append((str(a['survey_no']),s,float(a['area_ha']),len(g.interiors)))
o=[]
for (c,v,m,d),P in V.items():
    x0=round(min(p[1].bounds[0] for p in P),6);y0=round(min(p[1].bounds[1] for p in P),6);L={}
    for n,s,_,_ in P:
        q=[(round((x-x0)*1e6),round((y-y0)*1e6)) for x,y in s.exterior.coords[:-1]];e=[];px=py=0
        for x,y in q: e+= [x-px,y-py];px,py=x,y
        L[n]=e
    o.append({'code':c,'village':v,'mandal':m,'district':d,'o':[x0,y0],'p':L})
json.dump({'kind':'cwa-parcels','source':'Bhu Naksha, Andhra Pradesh','villages':o},open(out,'w'),separators=(',',':'),ensure_ascii=False)
A=[p[2] for P in V.values() for p in P];n=[len(p[1].exterior.coords)-1 for P in V.values() for p in P]
d=[abs(p[1].area*110600*111320*math.cos(math.radians(15.77))/1e4-p[2]) for P in V.values() for p in P]
print(len(A),'median ha',sorted(A)[len(A)//2],'<0.1ha',sum(a<.1 for a in A),'>6ha',sum(a>6 for a in A),'max',max(A),'verts med/max',sorted(n)[len(n)//2],max(n),'max area diff ha',round(max(d),3),'holes',sum(p[3]>0 for P in V.values() for p in P))
