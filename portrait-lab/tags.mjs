/** Теги НИП (state look генератора) → описание головы */
import{rnd}from'./core.mjs'
const SKIN={'светлая':'#e2b294','смуглая':'#b77f57','загорелая':'#c98d62','тёмная':'#6f4630','бледная':'#e6cdbd','красноватая':'#cf8a70','серая':'#72757e','пепельная':'#8d8d90','бронзовая':'#a8713f','медная':'#b06a3e','белая':'#dfe6ec','голубоватая':'#b8d0e0','голубая':'#6fa9cc','зеленоватая':'#8fbf9d','синяя':'#3f69ad','чёрная':'#33323d','тёмно-серая':'#54555f','тёмно-лиловая':'#4d3a5e','румяная':'#e0a083','зелёная':'#6f9447','серо-зелёная':'#7c8a69','оливковая':'#8a8a4a','красная':'#b33a3c','багровая':'#7f2637','лиловая':'#8a68a8','угольно-чёрная':'#352d2d','буро-серая':'#8c7d70','жёлтая':'#c5a740','оранжевая':'#cc7a34','бурая':'#80603f','золотистая':'#e3bd7c','голубовато-серая':'#8b9fae','розоватая':'#d99e97','серебристая':'#b9c4cf'}
const HAIR={'чёрные':'#1f1b20','тёмные':'#33261f','каштановые':'#5a3520','русые':'#8d6b45','рыжие':'#b4511f','светлые':'#d8b266','белые':'#e4e4e2','седые':'#a9aaad','серебристые':'#c3cbd6','серые':'#8b8c90','зелёные':'#3f7a55','синие':'#2c5597','тёмно-синие':'#26325f','бордовые':'#64182b','розовые':'#d67fa3','золотистые':'#dca640'}
const EYES={'карие':'#7a4a28','серые':'#8b98a3','голубые':'#5fa3d0','зелёные':'#5b9a52','чёрные':'#1c1a1e','белёсые':'#cfd6da','красные':'#d03a2c','золотые':'#e8b22e','серебряные':'#c9d6e2','светлые':'#a9cbdc','бирюзовые':'#38b5ab','лиловые':'#a06cd0','жёлтые':'#e0c23a','янтарные':'#d98c22','оранжевые':'#ee7a1e'}
const F={width:-.35,jaw:-.7,noseW:-.4,nose:-.2,lips:.7,eyes:.4,tilt:.35,cheek:.4,brow:-.6}
const D={
'дварф':{shape:{width:.7,jaw:.8,noseW:.8,nose:.5,brow:.5},neck:1.25,shoulders:1.12},'серый дварф':{shape:{width:.7,jaw:.7,noseW:.5,nose:.4,brow:.8,gaunt:.9},neck:1.2,shoulders:1.1},
'эльф':{ears:'long',shape:{width:-.4,jaw:-.4,noseW:-.4,cheek:.7,tilt:.8,eyes:.3,chin:.2},neck:.86,shoulders:.9},'дроу':{ears:'long',shape:{width:-.4,jaw:-.4,noseW:-.3,cheek:.9,tilt:.9,eyes:.3,slant:.4},neck:.86,shoulders:.9},
'полуэльф':{ears:'point',shape:{width:-.2,jaw:-.2,cheek:.4,tilt:.4}},'полурослик':{ears:'point',shape:{width:.3,jaw:.1,noseW:.2,eyes:.4,chin:-.6,cheek:.3},neck:.85,shoulders:.78},
'гном':{ears:'point',shape:{width:.3,jaw:-.2,noseW:.7,nose:1.1,eyes:.6,chin:-.4,forehead:.6},neck:.75,shoulders:.7},'глубинный гном':{ears:'point',shape:{width:.2,jaw:-.1,noseW:.6,nose:.9,eyes:.6,chin:-.4,gaunt:.6,forehead:.7},neck:.75,shoulders:.7},
'полуорк':{ears:'point',tusks:1,shape:{width:.5,jaw:.9,noseW:1,nose:-.4,brow:1,chin:.5,lips:.3},neck:1.4,shoulders:1.25},'тифлинг':{ears:'point',shape:{cheek:.8,slant:.6,jaw:-.2},noPupil:1},
'голиаф':{shape:{width:.4,jaw:.7,brow:.9,chin:.6,noseW:.4},neck:1.5,shoulders:1.35},'гоблин':{ears:'goblin',shape:{width:.3,jaw:-.8,noseW:.4,nose:1.4,hook:1,eyes:1,chin:-.5,slant:.4,smile:.6},neck:.7,shoulders:.7},
'фирболг':{ears:'point',shape:{width:.4,jaw:.4,noseW:1.7,nose:.4,brow:.3},neck:1.3,shoulders:1.2},'сатир':{ears:'point',shape:{cheek:.4,chin:.2,smile:.5}},'фея':{ears:'point',shape:{width:-.4,jaw:-.8,noseW:-.5,nose:-.5,eyes:1,tilt:.6,chin:-.2},neck:.72,shoulders:.7},
'тритон':{ears:'none',fins:1,shape:{width:-.2,cheek:.6,noseW:.1,nose:-.4,tilt:.3}},'генази огня':{shape:{cheek:.4,jaw:.1},noBrows:1}}
for(const[k,p]of[['лесной эльф','эльф'],['снежный эльф','эльф'],['морской эльф','эльф'],['лесной гном','гном']])D[k]=D[p]
/** Глаза народа: какие разрезы бывают, выкат (+) или глубокая посадка (−) */
const EYE={'дварф':[['hooded','narrow','almond'],-.4],'серый дварф':[['hooded','narrow','droopy'],-.9],'эльф':[['almond','slanted','wide'],0],'дроу':[['slanted','narrow','almond'],-.2],'полурослик':[['round','wide','almond'],.25],'гном':[['round','wide','droopy'],.7],'глубинный гном':[['round','wide'],1],'полуорк':[['narrow','hooded','almond'],-.7],'тифлинг':[['slanted','almond','narrow'],0],'голиаф':[['hooded','narrow'],-.9],'гоблин':[['round','wide','slanted'],1.1],'фирболг':[['droopy','round','hooded'],.1],'сатир':[['slanted','almond'],.1],'фея':[['wide','round','slanted'],.6],'тритон':[['wide','mono','almond'],.5]}
const ANY=['almond','almond','round','narrow','slanted','mono','mono','droopy','hooded','wide']
for(const[k,p]of[['лесной эльф','эльф'],['снежный эльф','эльф'],['морской эльф','эльф'],['лесной гном','гном']])EYE[k]=EYE[p]
export const drawable=t=>!!D[t.people]||t.people==='человек'
const CL=[[/фартук/,'#8a7a62','#5d4630'],[/ряса|облачен|накидк/,'#6b5a48','#b79a5a'],[/чёрн/,'#26242a','#5a5560'],[/доспех|кольчуг|кираса/,'#5b6068','#8f7440'],[/кож/,'#4b3626','#7c5a34'],[/бархат|дорог|нарядн|наряд/,'#5a2440','#c79a3c'],[/плащ/,'#39423c','#6d5a3a'],[/зелён|трав|венок/,'#3f5238','#8b7a45'],[/матрос|просмол|сапоги и вяз/,'#2f4258','#c5b890'],[/ярк|пёстр|лоскут|трико/,'#8a3b2c','#d8a83c'],[/мант|сюртук|камзол|жилет/,'#343a52','#8f7a48']]
const DUERGAR={'серая':'#4c4e57','пепельная':'#605f64'}
export function fromTags(t,seed=1){const r=rnd(seed),n=k=>(r()+r()-1)*k,f=t.sex==='f',P=D[t.people]||{},shape={}
 for(const src of[f?F:{},P.shape||{}])for(const[k,v]of Object.entries(src))shape[k]=(shape[k]||0)+v*(f&&src===P.shape&&/jaw|brow|noseW|width/.test(k)?.6:1)
 for(const[k,a]of Object.entries({width:.5,jaw:.55,cheek:.5,chin:.5,brow:.45,noseW:.5,nose:.7,hook:.6,lips:.5,eyes:.3,tilt:.35,slant:.3,gaunt:.4,smile:.4,forehead:.4}))shape[k]=(shape[k]||0)+n(a)
 const b=t.build||'';if(/худ|тощ|истощ|поджар/.test(b))shape.gaunt=(shape.gaunt||0)+.8,shape.width-=.25;if(/полн/.test(b))shape.width+=.6,shape.gaunt=-.9,shape.jaw+=.4;if(/широк|огром|мускул|крепк/.test(b))shape.jaw+=.25
 const big=/огром|мускул|широк/.test(b)?1.15:/худ|истощ/.test(b)?.9:/полн/.test(b)?1.1:1,cl=CL.find(c=>c[0].test(t.clothes||''))||[0,['#4a4038','#574b3c','#44504a','#5a4a4a'][Math.floor(r()*4)],'#7a6238']
 const o={seed,sex:t.sex,age:t.age==='старый'?'old':t.age==='молодой'?'young':'adult',skin:(t.people==='серый дварф'&&DUERGAR[t.skin])||SKIN[t.skin]||'#c98f6b',eyes:EYES[t.eyes]||'#7a4a28',...P,shape,neck:(P.neck||1)*(big>1?1.08:1),shoulders:(P.shoulders||1)*big*(f?.95:1),clothes:cl[1],trim:cl[2]}
 if(P.noPupil||t.eyes==='белёсые')o.eyeWhite=o.eyes;o.noPupil=!!P.noPupil
 const h=t.hair||'';o.hairColor=HAIR[h]||(o.age==='old'?'#a9aaad':'#33261f');const p=a=>a[Math.floor(r()*a.length)],long=f?['long','wavy','tail']:['long','wavy']
 o.hair=/лыс|брит/.test(h)||!h?'none':/плам|угл/.test(h)?'fire':t.hair_style==='коса'?'braid':t.hair_style==='длинные'?p(long):t.hair_style==='кудри'?'curly':f?p(['bob','bun','bob']):p(['short','swept','fringe','buzz','short'])
 if(h==='бритая голова'&&r()<.35)o.hair='buzz'
 if(t.beard){const base={'рыжая':'рыжие'}[t.beard]||t.beard.replace(/яя$/,'ие').replace(/ая$/,'ые');o.beardColor=HAIR[base]||HAIR[base.replace(/ые$/,'ие')]||o.hairColor;o.beard=/дварф/.test(t.people)?(f?'short':p(['full','long','long'])):p(['short','goatee','full','short']);if(o.beard==='long'&&r()<.5)o.beardBraids=1;if(o.hair==='none')o.browColor=o.beardColor}
 if(t.left_eye==='слепой')o.blind=t.right_eye?'both':'left';if(t.left_eye==='повязка')o.patch=1
 const s=t.scar||'';o.scar=/глаз/.test(s)?'eye':/щек/.test(s)?'cheek':/когт/.test(s)?'claw':undefined;if(t.nose==='сломан')shape.broken=1.2;if(t.ear==='серьга')o.earring=1
 if(t.nose==='красный')o.blush='#d0302a';if(t.dirt==='сажа')o.soot=1;if(t.glasses)o.glasses=1;if(t.brows)o.noBrows=1;if(/лба|лбу/.test(t.tattoo||''))o.tattoo='chin';else if(/светящ/.test(t.tattoo||''))o.tattoo='lines',o.tattooColor='#7fe8ff'
 if(t.skin_marks)o.tattoo='lines',o.tattooColor='#2b2d38'
 if(t.horns)o.horns=/назад/.test(t.horns)?'back':/корот|козь|малень/.test(t.horns)?'short':/вит/.test(t.horns)?'curled':/слом/.test(t.horns)?'broken':'cut'
 // глаза — своим потоком, чтобы остальное лицо от них не зависело
 {const q=rnd(seed*7+3),[set,base]=EYE[t.people]||[ANY,0];o.eyeShape=set[Math.floor(q()*set.length)];const e=base+(q()+q()-1)*1.0;o.bulge=Math.max(0,e);o.deep=Math.max(0,-e);o.spacing=(q()+q()-1)*.9;o.eyeOpen=.9+q()*.2-(o.age==='old'?.08:0);if(o.age==='old'&&q()<.4)o.eyeShape='hooded';if(/сутул|истощ/.test(b))o.tired=1
  o.collar=['none','band','band','roll'][Math.floor(q()*4)];if(/плащ|накидк/.test(t.clothes||''))o.collar='roll';if(/бархат|дорог|наряд|сюртук|мант/.test(t.clothes||''))o.collar='rich';if(!f&&!o.beard&&o.age!=='young'&&q()<.45&&!/эльф|дроу|гоблин|фея|тритон|голиаф|генази/.test(t.people))o.stubble=.4+q()*.5;if(t.people==='сатир')o.slit=1;o.freckles=t.face==='веснушки'}
 if(t.face==='остатки грима')o.makeup='#7a2f6a',o.lip='#b02a3a';if(t.nose==='красный')o.redNose=1;if(t.burn==='половина лица')o.burn=1;if(t.eyes_note)o.eyeGlow=1;if(/светящ/.test(t.tattoo||''))o.tattooGlow=1;if(t.skin==='пятнистая')o.spots=1
 if(/кож/.test(t.clothes||''))o.fabric='leather'
 if(t.wings)o.wings=p(['#8fd0c0','#c99ad8','#e0b45a']);return o}
