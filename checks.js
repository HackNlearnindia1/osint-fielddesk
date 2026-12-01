import {businessCandidates,businessDetails} from './business-lookup.js';

const evidence=(label,value,basis,source=null,privateValue=false)=>({label,value:String(value),basis,source,privateValue});

function webUrl(input){
 const url=new URL(input);
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw Error('Enter a public HTTP or HTTPS URL without credentials.');
 return url;
}

function phone({number,region}){
 const parsed=globalThis.libphonenumber.parsePhoneNumberFromString(number,region||undefined);
 if(!parsed||!parsed.isPossible())return [evidence('Number format','Not a possible phone number','libphonenumber numbering rules')];
 const basis='Numbering-plan metadata';
 return [evidence('International format',parsed.number,basis,null,true),evidence('Valid format',parsed.isValid()?'Yes':'No',basis),
  evidence('Numbering region',parsed.country||'Unknown',basis),evidence('Line type',parsed.getType()||'Unavailable',basis)];
}

function link({url}){
 const target=webUrl(url);
 const host=target.hostname;
 return [evidence('Hostname',host,'Parsed from the supplied URL'),
  evidence('Scheme',target.protocol.slice(0,-1),'Parsed from the supplied URL'),
  evidence('Internationalized hostname',host.split('.').some(label=>label.startsWith('xn--'))?'Punycode label present':'No punycode label','Hostname syntax'),
  evidence('Port',target.port||'Default','Parsed from the supplied URL'),
  evidence('Reputation','Not checked','Local inspection of URL structure only')];
}

async function dns({domain}){
 const url=webUrl('https://'+domain);
 if(url.pathname!=='/'||url.search||url.hash||url.port||!url.hostname.includes('.')||!/^[a-z0-9.-]+$/i.test(url.hostname))throw Error('Enter a domain name, such as example.com.');
 const host=url.hostname;
 return Promise.all(['A','AAAA','MX','TXT'].map(async type=>{
  const source='https://dns.google/resolve?'+new URLSearchParams({name:host,type});
  try{
   const response=await fetch(source,{signal:AbortSignal.timeout(8000)});
   if(!response.ok)throw Error('Resolver error');
   const answer=await response.json();
   if(answer.Status===3)return evidence(type,'Domain not found','Google Public DNS returned NXDOMAIN',source);
   if(answer.Status!==0)return evidence(type,'Could not verify','Google Public DNS status '+answer.Status,source);
   return evidence(type,answer.Answer?.map(row=>row.data).join(' · ')||'No answer returned','Google Public DNS',source);
  }catch{return evidence(type,'Could not verify','Resolver unavailable or timed out',source);}
 }));
}

function email({header}){
 const unfolded=header.replace(/\r?\n[ \t]+/g,' ');
 const headerBlock=unfolded.split(/\r?\n\r?\n/,1)[0];
 const results=[...headerBlock.matchAll(/^Authentication-Results:\s*(.*)$/gim)];
 const checks=['spf','dkim','dmarc'].map(name=>{
  const values=results.flatMap(match=>[...match[1].matchAll(new RegExp('\\b'+name+'=([a-z_]+)','gi'))].map(item=>item[1]));
  return evidence(name.toUpperCase(),[...new Set(values)].join(', ')||'Not reported','Claim from supplied header, independently unverified');
 });
 const from=headerBlock.match(/^From:\s*(.*)$/im)?.[1];
 if(from)checks.unshift(evidence('From',from,'Supplied message header',null,true));
 return checks;
}

async function photo({file}){
 if(file.size>20_000_000)throw Error('Choose a file up to 20 MB.');
 const metadata=await globalThis.exifr.parse(file,{tiff:true,gps:true}).catch(()=>undefined);
 const results=[evidence('File',file.name,'Selected file on this device',null,true)];
 if(!metadata)return [...results,evidence('EXIF','No supported EXIF could be read','Local file inspection')];
 const hasGps=Number.isFinite(metadata.latitude)&&Number.isFinite(metadata.longitude);
 results.push(evidence('GPS metadata',hasGps?metadata.latitude.toFixed(5)+', '+metadata.longitude.toFixed(5):'No readable GPS coordinates','Coordinates embedded in the supplied file',null,true));
 for(const key of ['DateTimeOriginal','Make','Model'])if(metadata[key])results.push(evidence(key,metadata[key],'Embedded EXIF field',null,true));
 return results;
}

async function hash({file}){
 if(file.size>20_000_000)throw Error('Choose a file up to 20 MB.');
 const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 return [evidence('SHA-256',Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join(''),'Calculated from the selected file bytes'),
  evidence('File size',file.size+' bytes','Selected file on this device')];
}

function business({profile,website,social}){
 return Object.entries({Profile:profile,Website:website,'Linked page':social}).filter(([,value])=>value).map(([label,value])=>{
  const url=webUrl(value);
  return evidence(label,url.hostname,'User-provided business source; relationship unverified',url.href);
 });
}

function exam({question}){
 const query='"'+question.trim().replaceAll('"','')+'"';
 return [evidence('Question search','Open results to verify an exact match','Search query only','https://www.google.com/search?'+new URLSearchParams({q:query}))];
}

export const tools=[
 {id:'phone',label:'Phone Check',description:'Check numbering format and region. Enter an international number or select its country.',fields:[['number','Phone number','tel'],['region','Country for local numbers','region']],run:phone},
 {id:'link',label:'Link Inspection',description:'Inspect the structure of a suspicious URL without opening it.',fields:[['url','URL','url']],run:link},
 {id:'dns',label:'Domain DNS',description:'Look up public DNS records. This check sends the domain to Google Public DNS.',fields:[['domain','Domain','text']],run:dns},
 {id:'email',label:'Email Headers',description:'Read authentication claims in a pasted email header locally.',fields:[['header','Raw email headers','textarea']],run:email},
 {id:'photo',label:'Photo Privacy',description:'Inspect embedded GPS, camera and date metadata in a photo you can review.',fields:[['file','Photo','file','image/*']],run:photo},
 {id:'hash',label:'File Fingerprint',description:'Calculate a SHA-256 fingerprint locally for a file in your case.',fields:[['file','File','file']],run:hash},
 {id:'business-lookup',label:'Business Lookup',description:'Search Wikidata by public business name and optional headquarters city. Choose a result to retrieve its details.',fields:[['name','Business name','text'],['city','Headquarters city (optional)','optional-text']],run:({name,city})=>businessCandidates(name,city),select:businessDetails},
 {id:'business',label:'Business Sources',description:'Collect public business links and record where each came from.',fields:[['profile','Public business profile','url'],['website','Official website','optional-url'],['social','Other public business page','optional-url']],run:business},
 {id:'exam',label:'Exam Question Search',description:'Paste the text of a public exam question. Only include the question itself.',fields:[['question','Question text','textarea']],run:exam}
];
