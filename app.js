import {searchPublic} from './public-search.js?v=7';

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
  for(const {label,value,basis,source} of findings){
   const row=build('article','');row.className='finding';
   row.append(build('h3',label),build('p',value));
   const detail=build('small',basis);
   if(source){
    const link=build('a','View source');
    link.href=source;link.target='_blank';link.rel='noopener noreferrer';
    detail.append(' · ',link);
   }
   row.append(detail);container.append(row);
  }
  byId('checked-at').textContent='Checked '+new Date().toLocaleString();
  byId('results').hidden=false;
  byId('feedback').textContent='';
 }catch(error){byId('feedback').textContent=error.message||'Search could not be completed.';}
 finally{button.disabled=false;}
};
