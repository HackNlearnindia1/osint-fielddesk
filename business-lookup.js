const api='https://www.wikidata.org/w/api.php';
const entityUrl=id=>'https://www.wikidata.org/wiki/'+id;
const ids=(item,property)=>(item.claims?.[property]||[]).filter(claim=>claim.rank!=='deprecated')
 .map(claim=>claim.mainsnak?.datavalue?.value?.id).filter(id=>/^Q\d+$/.test(id||''));
const normalized=value=>String(value??'').normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
const label=item=>item?.labels?.en?.value||item?.labels?.hi?.value;

async function lookup(parameters){
 const url=new URL(api);
 url.search=new URLSearchParams({format:'json',origin:'*',...parameters});
 const response=await fetch(url,{signal:AbortSignal.timeout(9000)});
 if(response.status===429)throw Error('Wikidata is limiting requests. Wait a moment and try again.');
 if(!response.ok)throw Error('Wikidata could not be reached. Try again later.');
 const data=await response.json();
 if(data.error)throw Error('Wikidata could not complete the lookup.');
 return data;
}

export async function businessCandidates(name,city){
 if(!name.trim())throw Error('Enter a business name.');
 const language=/[\u0900-\u097f]/.test(name)?'hi':'en';
 const result=await lookup({action:'wbsearchentities',search:name,language,type:'item',limit:'20'});
 const matches=(result.search||[]).filter(item=>/^Q\d+$/.test(item.id));
 if(!matches.length)return [];
 const data=await lookup({action:'wbgetentities',ids:matches.map(item=>item.id).join('|'),props:'claims|labels|descriptions',languages:'en|hi'});
 const businesses=matches.map(match=>data.entities?.[match.id]).filter(item=>item&&
  !ids(item,'P31').includes('Q5')&&ids(item,'P159').length);
 const locations=[...new Set(businesses.flatMap(item=>ids(item,'P159').slice(0,2)))].slice(0,50);
 const places=locations.length?(await lookup({action:'wbgetentities',ids:locations.join('|'),props:'labels|aliases|claims',languages:'en|hi'})).entities:{};
 const areaIds=[...new Set(Object.values(places).flatMap(place=>ids(place,'P131').slice(0,2)))].slice(0,50);
 const areas=areaIds.length?(await lookup({action:'wbgetentities',ids:areaIds.join('|'),props:'labels|aliases',languages:'en|hi'})).entities:{};
 const aliases=place=>[place?.labels?.en?.value,place?.labels?.hi?.value,
  ...(place?.aliases?.en||[]).map(alias=>alias.value),...(place?.aliases?.hi||[]).map(alias=>alias.value)];
 const wanted=normalized(city);
 return businesses.map(item=>({record:item,id:item.id,name:label(item)||item.id,source:entityUrl(item.id),
  locations:ids(item,'P159').slice(0,2).map(id=>{
   const place=places[id];
   const nearby=place?ids(place,'P131').slice(0,2).map(area=>areas[area]).filter(Boolean):[];
   return {name:[label(place)||id,...nearby.map(label).filter(Boolean)].join(', '),
    aliases:[...aliases(place),...nearby.flatMap(aliases)]};
  })
 })).filter(item=>!wanted||item.locations.some(place=>place.aliases.some(alias=>normalized(alias)===wanted)));
}

export async function businessDetails(candidate){
 const item=candidate.record;
 if(!item||ids(item,'P31').includes('Q5')||!ids(item,'P159').length)throw Error('The selected business record is no longer available.');
 const row=(label,value,basis,source=candidate.source)=>({label,value,basis,source,privateValue:false});
 const results=[row('Business record',label(item)||candidate.name,'Selected Wikidata identifier '+candidate.id),
  row('Listed headquarters',candidate.locations.map(place=>place.name).join(' · '),'Wikidata headquarters statements')];
 const description=item.descriptions?.en?.value||item.descriptions?.hi?.value;
 if(description)results.push(row('Description',description,'Wikidata description'));
 const links=(item.claims?.P856||[]).filter(claim=>claim.rank!=='deprecated').map(claim=>claim.mainsnak?.datavalue?.value);
 for(const value of new Set(links)){
  try{
   const url=new URL(value);
   if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password){
    results.push(row('Listed website',url.hostname,'Website listed on Wikidata; ownership unverified',url.href));
   }
  }catch{}
 }
 if(!results.some(item=>item.label==='Listed website'))results.push(row('Listed website','Unavailable','No website found in this Wikidata record'));
 return results;
}
