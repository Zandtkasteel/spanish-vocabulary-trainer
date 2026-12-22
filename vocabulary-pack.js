/* v9.33: woordenlijst in 8 documenten (vocabularyPacks/{nummer}, één per categorie) in plaats van één document per woord.
   Eén keer laden kost zo ongeveer 8 leesacties in plaats van bijna 4.000 (gratis limiet Firestore: 50.000 per dag).
   vocabulary/{woord} blijft bestaan als bron en reserve: ontbreekt een pakket, dan leest de app die collectie zoals voorheen.
   Pakket: {cat, count, words, updatedAt}; words = JSON-tekst van [nl, es, onderwerp, id?] (id alleen als die afwijkt van wordId). */
import {collection,doc,getDocs,getDocsFromCache,onSnapshot,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
export const PACKS='vocabularyPacks';
export const PACK_CATS=['Woorden','Werkwoorden','Onregelmatige werkwoorden','Vervoegingen regelmatig','Vervoegingen onregelmatig','Getallen','Kloktijden','Jaardagen'];
const MAX_BYTES=900000;// Firestore staat maximaal 1 MiB per document toe
export const wordId=(cat,nl,es)=>encodeURIComponent(cat+'|'+nl+'|'+es).replaceAll('%','_');
const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;

export function packRef(db,cat){return doc(db,PACKS,String(PACK_CATS.indexOf(cat)+1));}
export function packData(cat,list){
 const words=JSON.stringify([...list].sort(byId).map(w=>{const row=[w.nl,w.es,w.subcat||'Overig'];if(w.id!==wordId(cat,w.nl,w.es))row.push(w.id);return row;}));
 if(new TextEncoder().encode(words).length>MAX_BYTES)throw Error('Categorie '+cat+' is te groot voor één document.');
 return {cat,count:list.length,words,updatedAt:serverTimestamp()};
}
/** Alle woorden uit de pakketten, of null als er een pakket ontbreekt of onleesbaar is. */
export function unpack(docs){
 const found=new Map(docs.map(d=>[d.id,d.data()])),all=[];
 for(let i=0;i<PACK_CATS.length;i++){
  const p=found.get(String(i+1));if(!p||p.cat!==PACK_CATS[i])return null;
  try{for(const [nl,es,subcat,id] of JSON.parse(p.words))all.push({id:id||wordId(p.cat,nl,es),cat:p.cat,nl,es,subcat});}catch(e){console.warn('Woordpakket onleesbaar:',p.cat,e);return null;}
 }
 return all.sort(byId);
}
const single=s=>s.docs.map(d=>({id:d.id,...d.data()}));
const loadSingles=async db=>single(await getDocs(collection(db,'vocabulary')));

/** Eenmalig ophalen. */
export async function fetchVocabulary(db){
 let words=null;
 try{words=unpack((await getDocs(collection(db,PACKS))).docs);}catch(e){if(e?.code!=='permission-denied')throw e;}
 return words||loadSingles(db);
}
/** Blijvend volgen. onWords(woorden); onMissing(woorden) als de server pakketten mist (de beheerder maakt ze dan aan). */
export function watchVocabulary(db,{onWords,onMissing,onError}){
 let stopped=false,packUnsub=null,oldUnsub=null,shown=false,asked=false;
 const stopOld=()=>{oldUnsub?.();oldUnsub=null;};
 const fallback=()=>{
  if(stopped||oldUnsub)return;
  oldUnsub=onSnapshot(collection(db,'vocabulary'),{includeMetadataChanges:true},s=>{
   if(stopped)return;const words=single(s);
   if(!shown||s.docChanges().length){shown=true;onWords(words);}
   if(!s.metadata.fromCache&&!asked&&words.length){asked=true;onMissing?.(words);}
  },onError);
 };
 packUnsub=onSnapshot(collection(db,PACKS),{includeMetadataChanges:true},s=>{
  if(stopped)return;const words=unpack(s.docs);
  if(words){stopOld();if(!shown||s.docChanges().length){shown=true;onWords(words);}return;}
  if(!s.metadata.fromCache){fallback();return;}
  // Offline of limiet bereikt en nog geen pakketten op dit apparaat: gebruik de woorden die hier al bewaard zijn (kost niets).
  if(!shown)getDocsFromCache(collection(db,'vocabulary')).then(c=>{if(!stopped&&!shown&&c.size){shown=true;onWords(single(c));}}).catch(()=>{});
 },e=>{if(e?.code==='permission-denied')fallback();else onError?.(e);});
 return ()=>{stopped=true;packUnsub?.();stopOld();};
}

/** Database onbereikbaar terwijl er wel internet is: vrijwel altijd een storing of de daglimiet. */
export function dbUnavailable(e){return navigator.onLine!==false&&(['unavailable','resource-exhausted'].includes(e?.code)||/client is offline|quota/i.test(String(e?.message||'')));}
const BUSY={
 nl:'De database is nu niet bereikbaar. Mogelijk is de daglimiet bereikt; die begint rond 09:00 uur (Nederlandse tijd) opnieuw. Probeer het later nog eens.',
 en:'The database cannot be reached right now. The daily limit may have been reached; it starts again around 09:00 (Dutch time). Please try again later.',
 es:'Ahora no se puede acceder a la base de datos. Es posible que se haya alcanzado el límite diario, que se reinicia hacia las 09:00 (hora neerlandesa). Inténtalo más tarde.'
};
export function dbErrorText(e){if(!dbUnavailable(e))return String(e?.message||e);let l='nl';try{l=localStorage.getItem('spaans-a1-ui-language')||'nl';}catch(_){}return BUSY[l]||BUSY.nl;}
