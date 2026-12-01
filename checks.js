import {searchPublic} from './public-search.js';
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

function profile({profile}){
 const input=profile.trim();
 let url;
 if(/^\d{5,25}$/.test(input)){
  url=new URL('https://www.facebook.com/profile.php');
  url.searchParams.set('id',input);
 }else if(/^@?[a-z0-9.]{3,80}$/i.test(input)){
  url=new URL(input.replace(/^@/,''), 'https://www.facebook.com/');
 }else{
  url=webUrl(input);
 }
 return [evidence('Profile source',url.hostname,'Supplied URL or Facebook identifier; profile not independently verified',url.href,true)];
}

export const tools=[
 {id:'public-search',label:'Public Search',description:'Search Wikipedia and Crossref for a public topic, business, website or question. Only the query you submit is sent to those sources.',fields:[['query','Search query','textarea']],run:searchPublic,textPreview:true},
 {id:'business-lookup',label:'Name Lookup',description:'Find public business records in Wikidata by name and optional headquarters city. Choose a record to see its sources.',fields:[['name','Business name','text'],['city','Headquarters city (optional)','optional-text']],run:({name,city})=>businessCandidates(name,city),select:businessDetails},
 {id:'phone',label:'Phone Check',description:'Check numbering format and region. Enter an international number or select its country.',fields:[['number','Phone number','tel'],['region','Country for local numbers','region']],run:phone},
 {id:'photo',label:'Photo Privacy',description:'Inspect embedded GPS, camera and date metadata in a photo you can review.',fields:[['file','Photo','file','image/*']],run:photo},
 {id:'profile',label:'Profile Link',description:'Save a Facebook ID, handle or public profile URL as a source in your case.',fields:[['profile','Facebook ID, handle or profile URL','text']],run:profile}
];
