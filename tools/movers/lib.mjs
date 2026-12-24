import fs from 'fs';
globalThis.self=globalThis;globalThis.window=globalThis;globalThis.document={createElementNS:()=>({addEventListener(){},removeEventListener(){},set src(v){}}),createElement:()=>({})};
export const THREE=await import('three');const {FBXLoader}=await import('three/examples/jsm/loaders/FBXLoader.js');
export const RB=process.env.ROCKETBOX.replace(/\/+$/,'')+'/Assets/'; // clone of github.com/microsoft/Microsoft-Rocketbox
export const load=f=>{const b=fs.readFileSync(f);const w=console.warn;console.warn=()=>{};try{return new FBXLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')}finally{console.warn=w}};
