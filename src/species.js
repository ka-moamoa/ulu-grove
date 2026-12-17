// Editable scenarios expressed in metres, years, hours, annual mm and m ASL.
// Values are design examples, never site-specific recommendations.
export const layers=['Ground','Low','Middle','High','Emergent']
function plant(name,layer,height,width,mature,bear,sun,curve,rain,elev,drain,form,role){
 return {name,layer,height,width,mature,bear,sun,curve,rain,elev,drain,form,role}
}
export const specs={
 ulu:plant('ʻUlu',3,6.5,8,10,5,6,1,[60*25.4,157*25.4],1500*.3048,true,'tree','Staple fruit'),
 niu:plant('Niu',4,14,6,10,7,7,.85,[1200,3000],500,true,'palm','Coconut'),
 koa:plant('Koa',4,16,9,10,0,6,.7,[900,4500],2200,true,'tree','Native nitrogen fixer'),
 avocado:plant('Avocado',3,8,7,8,4,6,.8,[1000,2500],1100,true,'tree','Fruit'),
 maia:plant('Maiʻa',2,4.5,4,2,2,6,.65,[1600,3500],800,true,'herb','Banana mat'),
 cacao:plant('Cacao',2,4,3.5,6,3,4,.82,[1500,3000],500,true,'tree','Shade-tolerant understory'),
 noni:plant('Noni',2,4.8,4,5,2,5,.9,[800,3500],600,false,'tree','Fruit'),
 ki:plant('Kī',1,2.4,1.8,4,2,3,.68,[1200,4000],1000,true,'shrub','Leaves'),
 aalii:plant('ʻAʻaliʻi',1,2.6,2.8,5,0,6,.77,[500,2600],2000,true,'shrub','Native shrub'),
 awapuhi:plant('ʻAwapuhi',1,1.4,4,1,1,3,1,[1400,4000],1000,true,'bed','Ginger'),
 olena:plant('ʻŌlena',1,1,4,1,1,4,1,[1200,3200],900,true,'bed','Turmeric'),
 kalo:plant('Loʻi kalo',0,.85,4,1,2,5,1,[0,Infinity],1000,false,'bed','Flowing water required'),
 uala:plant('ʻUala',0,.35,4,1,1,6,1,[600,2200],1000,true,'bed','Early staple'),
 cover:plant('White clover',0,.2,4,1,0,4,1,[800,2400],2400,true,'bed','Living cover · nitrogen fixer'),
 path:plant('Access lane',0,0,5,1,0,0,1,[0,Infinity],Infinity,false,'path','5 × 5 m reserved')
}
export const canPrune=kind=>specs[kind]?.form==='tree'
export const isCrown=kind=>['tree','palm','herb','shrub'].includes(specs[kind]?.form)
export const isBed=kind=>specs[kind]?.form==='bed'
export const short={ulu:'U',niu:'Ni',koa:'Ko',avocado:'Av',maia:'Ma',cacao:'Ca',noni:'No',ki:'Ki',aalii:'Aa',awapuhi:'Aw',olena:'Ol',kalo:'Lo',uala:'Ua',cover:'Cl',path:'Ln'}
