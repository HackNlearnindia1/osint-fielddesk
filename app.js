import {searchPublic} from './public-search.js?v=8';

const byId=id=>document.getElementById(id);
const build=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node;};

byId('search-form').onsubmit=async event=>{
 event.preventDefault();
 const button=byId('search');
 button.disabled=true;
 byId('results').hidden=true;
 byId('feedback').textContent='Searching…';
 try{
  const findings=await searchPublic({query:byId('query').value});
  const container=byId('findings');
  container.replaceChildren();
  const groups=new Map();
  for(const finding of findings){
   const provider=finding.provider||'Source';
   if(!groups.has(provider))groups.set(provider,[]);
   groups.get(provider).push(finding);
  }
  for(const [provider,rows] of groups){
   const section=build('section','');
   section.className='source-group';
   const heading=build('h3',provider);
   section.append(heading);
   for(const {label,value,basis,source} of rows){
    const row=build('article','');row.className='finding';
    if(source){
     const link=build('a',label);
     link.href=source;link.target='_blank';link.rel='noopener noreferrer';
     row.append(build('h4',''));row.firstChild.append(link);
    }else if(label!==provider)row.append(build('h4',label));
    row.append(build('p',value),build('small',basis));
    section.append(row);
   }
   container.append(section);
  }
  byId('checked-at').textContent='Checked '+new Date().toLocaleString();
  byId('results').hidden=false;
  byId('feedback').textContent='';
 }catch(error){byId('feedback').textContent=error.message||'Search could not be completed.';}
 finally{button.disabled=false;}
};
