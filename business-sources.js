const api='https://www.wikidata.org/w/api.php';
const platforms=[
 ['P2013','Facebook','https://www.facebook.com/'],
 ['P2003','Instagram','https://www.instagram.com/'],
 ['P2002','X','https://x.com/'],
 ['P2397','YouTube','https://www.youtube.com/channel/'],
 ['P4264','LinkedIn','https://www.linkedin.com/company/'],
];
const values=(entity,property)=>(entity.claims?.[property]||[])
 .filter(statement=>statement.rank!=='deprecated')
 .map(statement=>statement.mainsnak?.datavalue?.value).filter(value=>value!=null);
const label=entity=>entity.labels?.en?.value||entity.labels?.hi?.value||entity.id;
const normalize=value=>String(value).normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const digits=value=>String(value).replace(/[\s().-]/g,'');
const row=(label,value,basis,source=null)=>({label,value,basis,source});

async function fetchWiki(parameters){
 const url=api+'?'+new URLSearchParams({format:'json',origin:'*',...parameters});
 const response=await fetch(url,{signal:AbortSignal.timeout(8500)});
 if(response.status===429)throw Error('Source rate limit');
 if(!response.ok)throw Error('Source unavailable');
 const body=await response.json();
 if(body.error)throw Error('Source unavailable');
 return body;
}

export async function searchBusinessSources(query,phone){
 const language=/[\u0900-\u097f]/.test(query)?'hi':'en';
 const matches=await fetchWiki({action:'wbsearchentities',search:query,language,type:'item',limit:'12'});
 if(!Array.isArray(matches.search))throw Error('Invalid source response');
 const ids=matches.search.map(item=>item.id).filter(id=>/^Q\d+$/.test(id));
 if(!ids.length)return [];
 const details=await fetchWiki({action:'wbgetentities',ids:ids.join('|'),props:'labels|aliases|claims',languages:'en|hi'});
 if(!details.entities)throw Error('Invalid source response');
 const named=ids.map(id=>details.entities[id]).filter(entity=>{
  if(!entity||values(entity,'P31').some(type=>type.id==='Q5')||!values(entity,'P159').length||!values(entity,'P856').length)return false;
  const names=[...Object.values(entity.labels||{}),...Object.values(entity.aliases||{}).flat()].map(item=>normalize(item.value));
  return names.includes(normalize(query));
 });
 if(!named.length)return [];
 const findings=[];
 for(const entity of named.slice(0,4)){
  const name=label(entity),source='https://www.wikidata.org/wiki/'+entity.id;
  findings.push(row(name,'Business record matched by name','Wikidata '+entity.id,source));
  if(phone){
   const numbers=values(entity,'P1329').map(digits).filter(value=>/^\+\d{7,15}$/.test(value));
   const match=numbers.includes(phone);
   findings.push(row(name+' · Business number',match?'Exact number match':numbers.length?'No matching number in this record':'No business number listed',
    'Compared on this device against Wikidata contact statements',source));
   if(!match)continue;
  }
  for(const [property,platform,prefix] of platforms){
   const handles=[...new Set(values(entity,property))].filter(handle=>typeof handle==='string'&&/^[a-z0-9._-]{1,100}$/i.test(handle));
   for(const handle of handles.slice(0,3)){
    findings.push(row(name+' · '+platform,handle,'Listed on Wikidata '+entity.id+'; account ownership not independently verified',prefix+encodeURIComponent(handle)));
   }
  }
  if(!findings.some(item=>item.label.startsWith(name+' · ')&&item.source!==source)){
   findings.push(row(name+' · Social profiles','No supported social profile listed','Wikidata business record',source));
  }
 }
 return findings;
}
