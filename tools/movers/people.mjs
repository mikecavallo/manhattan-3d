// Converts Microsoft Rocketbox avatars (MIT) into the compact files that people.js loads.
// usage: npm i three@0.186.1 meshoptimizer; ROCKETBOX=<clone> node people.mjs <out dir>
import fs from 'fs';import path from 'path';
import {THREE,RB,load} from './lib.mjs';import {MeshoptSimplifier as S} from 'meshoptimizer';
await S.ready;
const out=process.argv[2],B=['Pelvis','Spine','Spine1','Spine2','Neck','Head','L_Clavicle','L_UpperArm','L_Forearm','L_Hand','R_Clavicle','R_UpperArm','R_Forearm','R_Hand','L_Thigh','L_Calf','L_Foot','L_Toe0','R_Thigh','R_Calf','R_Foot','R_Toe0'],PAR=[-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20],BI=Object.fromEntries(B.map((b,i)=>['Bip01_'+b,i]));BI.Bip01=0;
const list=JSON.parse(fs.readFileSync('people.json'));
// clips: [file, first frame, frame count, output fps, metres per cycle (walks), blend seconds to close the loop]
const CLIPS={m:[['xy/m_walk_neutral_01'],['xy/m_walk_fast_01'],['static/m_idle_neutral_02',30,150,10,.8],['static/m_cell_phone_textmessage',240,180,10,.8],['static/m_gestic_talk_neutral_01',20,180,10,.8]],f:[['xy/f_walk_neutral_01'],['xy/f_walk_neutral_03'],['static/f_idle_neutral_01',30,150,10,.8],['static/f_cell_phone_textmessage',240,180,10,.8],['static/f_gestic_talk_neutral_01',20,180,10,.8]]};
const bonesOf=g=>{const m={};g.traverse(o=>{if(o.isBone&&!m[o.name])m[o.name]=o});return m};
const q=new THREE.Quaternion(),v=new THREE.Vector3(),sc=new THREE.Vector3();
const meta={bones:B,parent:PAR,clips:{},people:[]};
let fingers={};
{ const bytes=[];let off=0;
  for(const G of 'mf'){meta.clips[G]=[];
    for(const [f,a0=0,n0=0,fps=30,blend=0] of CLIPS[G]){
      const g=load(RB+'Animations/all_animations_max_motextr_'+f+'.max.fbx'),c=g.animations[0],mx=new THREE.AnimationMixer(g),act=mx.clipAction(c);act.play();const M=bonesOf(g),walk=!n0,hz=30,fr=[];
      const at=t=>{mx.setTime(Math.min(t,c.duration-1e-4));g.updateMatrixWorld(true);const r=[];for(const b of B){const o=M['Bip01_'+b];o.matrixWorld.decompose(v,q,sc);r.push(q.toArray())}M.Bip01_Pelvis.matrixWorld.decompose(v,q,sc);return{r,p:v.toArray()}};
      const N=walk?Math.round(c.duration*hz):Math.round(n0/hz*fps),dur=walk?c.duration:n0/hz,t0=a0/hz,first=at(0).p,last=at(c.duration).p,stride=walk?(last[2]-first[2])/100:0;
      for(let i=0;i<N;i++){const t=t0+i/N*dur,F=at(t);if(walk)F.p[2]-=(last[2]-first[2])*(t/c.duration);
        if(blend&&t-t0>dur-blend){const w=(t-t0-(dur-blend))/blend,H=at(t-dur);F.r=F.r.map((a,k)=>new THREE.Quaternion(...a).slerp(q.set(...H.r[k]),w).toArray());F.p=F.p.map((a,k)=>a+(H.p[k]-a)*w)}
        fr.push(F)}
      const cx=walk?fr.reduce((s,F)=>s+F.p[2],0)/N:fr.reduce((s,F)=>s+F.p[2],0)/N,cxx=fr.reduce((s,F)=>s+F.p[0],0)/N;
      const I=new Int16Array(N*(B.length*4+3));let k=0;for(const F of fr){for(const a of F.r)for(const x of a)I[k++]=Math.round(x*32767);I[k++]=Math.round((F.p[0]-cxx)*100);I[k++]=Math.round(F.p[1]*100);I[k++]=Math.round((F.p[2]-cx)*100)}
      bytes.push(Buffer.from(I.buffer));meta.clips[G].push({n:N,dur:+dur.toFixed(3),stride:+stride.toFixed(3),off});off+=I.length;
      if(/idle/.test(f)){at(t0);fingers[G]={};for(const n in M)if(/Finger/.test(n))fingers[G][n]=M[n].quaternion.clone()}
      console.log(f,'frames',N,'dur',dur.toFixed(2),'stride',stride.toFixed(2),'pelvis',fr[0].p.map(x=>x.toFixed(1)).join(','))}}
  fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'clips.txt'),Buffer.concat(bytes).toString('base64')); }
const only=process.argv.slice(3);
for(const [i,P] of list.entries()){
  const [dir,G]=P,name=dir.split('/')[1],g=load(RB+`Avatars/${dir}/Export/${name}.fbx`);g.updateMatrixWorld(true);
  let m;g.traverse(o=>{if(o.isSkinnedMesh&&(!m||o.geometry.attributes.position.count>m.geometry.attributes.position.count))m=o});
  const M=bonesOf(g),geo=m.geometry,ap=geo.attributes.position,an=geo.attributes.normal,au=geo.attributes.uv,ai=geo.attributes.skinIndex,aw=geo.attributes.skinWeight,sk=m.skeleton.bones,mats=Array.isArray(m.material)?m.material:[m.material];
  const map=sk.map(b=>{let o=b;while(o&&BI[o.name]===undefined)o=o.parent;return o?BI[o.name]:0});
  // relax the fingers: pose them as in the idle clip, then weld them to the hand
  const bind=sk.map(b=>b.matrixWorld.clone()),posed=new Map();
  const poseOf=b=>{if(posed.has(b))return posed.get(b);let r;if(/Finger/.test(b.name)){const l=new THREE.Matrix4().compose(b.position,(fingers[G][b.name]||b.quaternion),b.scale);r=poseOf(b.parent).clone().multiply(l)}else r=b.matrixWorld;posed.set(b,r);return r};
  const FM=sk.map((b,k)=>/Finger/.test(b.name)?poseOf(b).clone().multiply(bind[k].clone().invert()):null);
  const nT=ap.count/3,grp=new Uint8Array(nT);for(const r of geo.groups.length?geo.groups:[{start:0,count:ap.count,materialIndex:0}])grp.fill(r.materialIndex,r.start/3,(r.start+r.count)/3);
  const kind=mats.map(x=>/glasses/i.test(x.name)?-1:/opacity|helmet/i.test(x.name)?2:/head/i.test(x.name)?1:0);
  const V=new Map(),pos=[],nor=[],uv=[],bw=[],idx=[],kd=[],mw=m.matrixWorld,nm=new THREE.Matrix3().getNormalMatrix(mw),n3=new THREE.Vector3(),t=new THREE.Vector3(),tn=new THREE.Vector3();
  const RECT=[[0,0,.5,1],[.5,0,.5,.625],[.5,.625,.5,.375]];
  for(let f=0;f<nT;f++){const K=kind[grp[f]];if(K<0)continue;const tri=[];
    for(let c=0;c<3;c++){const a=f*3+c;let u=au.getX(a),w=au.getY(a);u-=Math.floor(u-1e-6);w-=Math.floor(w-1e-6);
      const key=[ap.getX(a).toFixed(3),ap.getY(a).toFixed(3),ap.getZ(a).toFixed(3),u.toFixed(4),w.toFixed(4),K,an.getX(a).toFixed(1),an.getY(a).toFixed(1),an.getZ(a).toFixed(1)].join();
      let id=V.get(key);if(id===undefined){id=pos.length/3;V.set(key,id);
        v.fromBufferAttribute(ap,a).applyMatrix4(mw);n3.fromBufferAttribute(an,a).applyMatrix3(nm).normalize();const W=new Float32Array(22);t.set(0,0,0);tn.set(0,0,0);let sum=0;
        for(let k=0;k<4;k++){const wt=aw.getComponent(a,k),bi=ai.getComponent(a,k);if(!wt)continue;sum+=wt;W[map[bi]]+=wt;const X=FM[bi];const p2=v.clone(),q2=n3.clone();if(X){p2.applyMatrix4(X);q2.transformDirection(X)}t.addScaledVector(p2,wt);tn.addScaledVector(q2,wt)}
        t.multiplyScalar(1/(sum||1));tn.normalize();pos.push(t.x/100,t.y/100,t.z/100);nor.push(tn.x,tn.y,tn.z);const R=RECT[K];uv.push(R[0]+Math.min(.998,Math.max(.002,u))*R[2],R[1]+(1-Math.min(.998,Math.max(.002,w)))*R[3]);
        const o=[...W].map((x,k)=>[x/(sum||1),k]).sort((x,y)=>y[0]-x[0]).slice(0,3),s=o[0][0]+o[1][0]+o[2][0];bw.push(o[0][1],o[1][1],o[2][1],o[0][0]/s,o[1][0]/s);kd.push(K)}
      tri.push(id)}
    if(tri[0]!==tri[1]&&tri[1]!==tri[2]&&tri[0]!==tri[2]){idx.push(...tri)}}
  const nV=pos.length/3,Pf=new Float32Array(pos),At=new Float32Array(nV*5),I0=new Uint32Array(idx);for(let k=0;k<nV;k++){At.set([nor[k*3],nor[k*3+1],nor[k*3+2],uv[k*2]*2,uv[k*2+1]*2],k*5)}
  const solid=[],hair=[];for(let k=0;k<I0.length;k+=3)(kd[I0[k]]===2?hair:solid).push(I0[k],I0[k+1],I0[k+2]);
  // far levels lose the eyelashes and the inside of the mouth, which only smear once the face is simplified
  const par=new Map(),fd=a=>{while((par.get(a)??a)!==a)a=par.get(a);return a},pk=a=>[0,1,2].map(c=>Pf[a*3+c].toFixed(3)).join();const rep=new Map();
  for(const a of hair){const q=pk(a);if(!rep.has(q))rep.set(q,a)}const R1=a=>rep.get(pk(a));for(let k=0;k<hair.length;k+=3){const a=fd(R1(hair[k]));for(const b of [hair[k+1],hair[k+2]]){const c=fd(R1(b));if(c!==a)par.set(c,a)}}
  const box=new Map();for(const a of hair){const r=fd(R1(a)),b=box.get(r)||[9,9,9,-9,-9,-9];for(let c=0;c<3;c++){b[c]=Math.min(b[c],Pf[a*3+c]);b[c+3]=Math.max(b[c+3],Pf[a*3+c])}box.set(r,b)}
  const farHair=[],farSolid=[];for(let k=0;k<hair.length;k+=3){const b=box.get(fd(R1(hair[k])));if(Math.hypot(b[3]-b[0],b[4]-b[1],b[5]-b[2])>.055)farHair.push(hair[k],hair[k+1],hair[k+2])}
  for(let k=0;k<solid.length;k+=3){const a=solid[k],u=(uv[a*2]-.5)*2,w=uv[a*2+1]/.625;if(kd[a]===1&&u<.205&&w>.6)continue;farSolid.push(a,solid[k+1],solid[k+2])}
  const simp=(a,n,e,flags=[])=>{if(!a.length)return[];const[r,er]=S.simplifyWithAttributes(new Uint32Array(a),Pf,3,At,5,[.35,.35,.35,.6,.6],null,Math.min(a.length,n*3),e,flags);return[...r]};
  const helm=P[2]==='helmet',L=[[...simp(solid,3400,.02),...simp(hair,900,.05)],[...simp(farSolid,1150,.08,['Prune']),...simp(farHair,helm?120:160,.2)],[...simp(farSolid,300,.5,['Prune']),...(helm?simp(farHair,60,.3):[])]];
  // reorder vertices by first use, coarse level first, so each level only touches a prefix
  const rm=new Int32Array(nV).fill(-1);let n=0;const ends=[];for(const l of [2,1,0]){for(const a of L[l])if(rm[a]<0)rm[a]=n++;ends[l]=n}
  const hdr=[n,L[0].length,L[1].length,L[2].length],vb=Buffer.alloc(n*20);let mn=[1e9,1e9,1e9],mxx=[-1e9,-1e9,-1e9];
  for(let k=0;k<nV;k++){const o=rm[k]*20;if(rm[k]<0)continue;for(let c=0;c<3;c++){vb.writeInt16LE(Math.round(Pf[k*3+c]*10000),o+c*2);mn[c]=Math.min(mn[c],Pf[k*3+c]);mxx[c]=Math.max(mxx[c],Pf[k*3+c]);vb.writeInt8(Math.round(nor[k*3+c]*127),o+8+c)}
    vb.writeUInt16LE(Math.round(uv[k*2]*65535),o+12);vb.writeUInt16LE(Math.round(uv[k*2+1]*65535),o+14);const b=bw.slice(k*5,k*5+5);vb.writeUInt8(b[0],o+6);vb.writeUInt8(b[1],o+7);vb.writeUInt8(b[2],o+11);const w0=Math.round(b[3]*255),w1=Math.min(255-w0,Math.round(b[4]*255));vb.writeUInt8(w0,o+16);vb.writeUInt8(w1,o+17);vb.writeUInt8(255-w0-w1,o+18);vb.writeUInt8(kd[k],o+19)}
  const ib=Buffer.alloc((L[0].length+L[1].length+L[2].length)*2);let k=0;for(const l of L)for(const a of l){ib.writeUInt16LE(rm[a],k);k+=2}
  fs.writeFileSync(path.join(out,i+'.txt'),Buffer.concat([Buffer.from(new Uint32Array(hdr).buffer),vb,ib]).toString('base64'));
  const bp=[],bq=[];for(const b of B){M['Bip01_'+b].matrixWorld.decompose(v,q,sc);bp.push(...v.toArray().map(x=>+(x/100).toFixed(4)));bq.push(...q.toArray().map(x=>+x.toFixed(5)))}
  meta.people.push({g:G,p:bp,q:bq,h:+mxx[1].toFixed(3)});
  console.log(i,name,'verts',nV,'->',n,'tris',I0.length/3,'->',L.map(l=>l.length/3).join('/'),'y',mn[1].toFixed(2),mxx[1].toFixed(2),'kB',((vb.length+ib.length)/1024).toFixed(0),mats.map(x=>x.name).join(' '));
}
fs.writeFileSync(path.join(out,'people.json'),JSON.stringify(meta));
