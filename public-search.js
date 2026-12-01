const result=(label,value,basis,source=null)=>({label,value,basis,source,privateValue:false});

export function publicQuery(input){
 let query=input.trim().normalize('NFKC').replace(/\s+/g,' ');
 if(/^https?:\/\//i.test(query)){
  const url=new URL(query);
  if(url.username||url.password)throw Error('Enter the public website without credentials.');
  query=url.hostname;
 }
 if(query.length<3||query.length>250)throw Error('Enter 3–250 characters about a public topic.');
 if(/\b[^\s@]+@[^\s@]+\.[^\s@]+\b|(?:^|\s)@[\w.]+|(?:\d[\s().+-]*){7,}/u.test(query)){
  throw Error('Remove personal email addresses, handles and long identifying numbers before searching.');
 }
 return query;
}

async function json(url){
 const response=await fetch(url,{signal:AbortSignal.timeout(8000)});
 if(response.status===429)throw Error('Source rate limit');
 if(!response.ok)throw Error('Source unavailable');
 return response.json();
}

function plain(value){
 return String(value??'').replace(/<[^>]*>/g,'').replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g,value=>({
  '&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&nbsp;':' '
 })[value]).trim();
}

async function wikipedia(query){
 const language=/[\u0900-\u097f]/.test(query)?'hi':'en';
 const site='https://'+language+'.wikipedia.org';
 const url=site+'/w/api.php?'+new URLSearchParams({
  action:'query',list:'search',srsearch:query,srlimit:'6',format:'json',origin:'*'
 });
 const data=await json(url);
 if(!Array.isArray(data.query?.search))throw Error('Invalid source response');
 return data.query.search.filter(row=>Number.isInteger(row.pageid)&&row.title).map(row=>
  result(row.title,plain(row.snippet)||'Description unavailable','Wikipedia search result',site+'/?curid='+row.pageid));
}

async function crossref(query){
 const url='https://api.crossref.org/works?'+new URLSearchParams({
  query,rows:'4',select:'DOI,title,container-title,published'
 });
 const data=await json(url);
 if(!Array.isArray(data.message?.items))throw Error('Invalid source response');
 return data.message.items.filter(row=>row.title?.[0]&&/^10\.\d{4,9}\/\S+$/i.test(row.DOI||''))
  .map(row=>{
   const year=row.published?.['date-parts']?.[0]?.[0];
   const subtitle=[row['container-title']?.[0],year].filter(Boolean).join(' · ');
   return result(plain(row.title[0]),plain(subtitle)||'Publication details unavailable',
    'Crossref publication catalog','https://doi.org/'+row.DOI.split('/').map(encodeURIComponent).join('/'));
  });
}

export async function searchPublic({query:raw}){
 const query=publicQuery(raw);
 const statuses=await Promise.allSettled([wikipedia(query),crossref(query)]);
 const findings=[];
 for(const [index,source] of ['Wikipedia','Crossref'].entries()){
  const status=statuses[index];
  if(status.status==='rejected')findings.push(result(source,'Could not verify',status.reason?.message==='Source rate limit'?'Source rate limit':'Source unavailable or timed out'));
  else if(!status.value.length)findings.push(result(source,'No results found','The source returned no matching records'));
  else findings.push(...status.value);
 }
 return findings;
}
