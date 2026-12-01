import {tools} from './checks.js?v=5';

const byId=id=>document.getElementById(id);
const build=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;};
const storage='osint-fielddesk-case-v1';
let records=[];
try{const saved=JSON.parse(localStorage.getItem(storage)||'[]');if(Array.isArray(saved))records=saved;}catch{}
let current=tools[0], lastRun=null, runSequence=0;

function persist(){
 try{localStorage.setItem(storage,JSON.stringify(records));}
 catch{byId('feedback').textContent='Case saved for this session. Download a report before closing.';}
}

function choose(tool){
 runSequence++;
 current=tool;
 lastRun=null;
 byId('tool-title').textContent=tool.label;
 byId('tool-description').textContent=tool.description;
 byId('results').hidden=true;
 byId('candidates').hidden=true;
 byId('feedback').textContent='';
 byId('analyze').disabled=false;
 for(const tab of byId('tools').children)tab.setAttribute('aria-current',String(tab.dataset.tool===tool.id));
 const form=byId('fields');
 form.replaceChildren();
 for(const [name,caption,type,accept] of tool.fields){
  const label=build('label',caption);
  const input=build(type==='textarea'?'textarea':type==='region'?'select':'input');
  input.name=name;
  input.required=!['region','optional-url','optional-text'].includes(type);
  if(input.tagName==='INPUT')input.type=type.replace(/^optional-/,'');
  if(accept)input.accept=accept;
  if(type==='region'){
   const countries=['','IN','US','GB','CA','AU','AE','DE','FR','JP','SG','ZA'];
   const names=new Intl.DisplayNames(['en'],{type:'region'});
   for(const code of countries)input.append(new Option(code?names.of(code):'Use international prefix',code));
  }else if(type!=='file')input.maxLength=type==='textarea'?18000:2048;
  label.append(input);
  form.append(label);
 }
 if(tool.textPreview){
  const label=build('label','Preview a text file');
  const file=build('input');file.type='file';file.accept='.txt,.md,text/plain,text/markdown';
  label.append(file);form.append(label);
  const preview=build('textarea');preview.readOnly=true;preview.hidden=true;
  preview.setAttribute('aria-label','Select text to search');
  const use=build('button','Use selected text');use.type='button';use.className='quiet';use.hidden=true;
  file.onchange=async()=>{
   preview.hidden=use.hidden=true;
   const selected=file.files[0];
   if(!selected)return;
   if(!/\.(txt|md)$/i.test(selected.name)||selected.size>65536){
    byId('feedback').textContent='Choose a TXT or Markdown file up to 64 KB.';return;
   }
   try{
    const text=await selected.text();
    if(current!==tool||file.files[0]!==selected)return;
    preview.value=text;preview.hidden=use.hidden=false;
    byId('feedback').textContent='Select the public text you want to search. The file stays on this device.';
   }catch{if(current===tool)byId('feedback').textContent='The text file could not be read.';}
  };
  use.onclick=()=>{
   const text=preview.value.slice(preview.selectionStart,preview.selectionEnd).trim();
   if(!text||text.length>250){byId('feedback').textContent='Select 3–250 characters from the preview.';return;}
   const query=form.querySelector('[name="query"]');query.value=text;query.focus();
   byId('feedback').textContent='Review the query, then run the check.';
  };
  form.append(preview,use);
 }
}

for(const tool of tools){
 const button=build('button',tool.label);button.type='button';button.dataset.tool=tool.id;
 button.onclick=()=>choose(tool);
 byId('tools').append(button);
}

byId('tool-form').onsubmit=async event=>{
 event.preventDefault();
 const sequence=++runSequence, tool=current;
 const values=Object.fromEntries(new FormData(event.target));
 for(const key of Object.keys(values))if(typeof values[key]==='string')values[key]=values[key].trim();
 byId('feedback').textContent='Checking…';
 byId('results').hidden=true;
 byId('candidates').hidden=true;
 byId('analyze').disabled=true;
 try{
  const findings=await tool.run(values);
  if(sequence!==runSequence)return;
  if(tool.select)renderCandidates(tool,findings);else showFindings(tool,findings);
 }catch(error){
  if(sequence===runSequence)byId('feedback').textContent=error.message||'The check could not be completed.';
 }finally{
  if(sequence===runSequence)byId('analyze').disabled=false;
 }
};

function showFindings(tool,findings){
 lastRun={tool:tool.label,checkedAt:new Date().toISOString(),findings};
 byId('checked-at').textContent='Checked '+new Date(lastRun.checkedAt).toLocaleString();
 renderFindings(findings);
 byId('results').hidden=false;
 byId('add-case').disabled=false;
 byId('feedback').textContent='';
}
function renderCandidates(tool,candidates){
 const list=byId('candidate-list');list.replaceChildren();
 byId('feedback').textContent=candidates.length?'':'No matching business in Wikidata. Try a different city or business name.';
 byId('candidates').hidden=!candidates.length;
 for(const candidate of candidates){
  const item=build('div');item.className='candidate';
  const summary=build('div');
  summary.append(build('strong',candidate.name),build('small',candidate.locations.map(place=>place.name).join(' · ')));
  const source=build('a','Wikidata '+candidate.id);source.href=candidate.source;source.target='_blank';source.rel='noopener noreferrer';
  summary.append(source);
  const button=build('button','Select');button.type='button';button.className='quiet';
  button.setAttribute('aria-label','Select '+candidate.name+' — '+candidate.locations.map(place=>place.name).join(', '));
  button.onclick=async()=>{
   const sequence=++runSequence;button.disabled=true;byId('results').hidden=true;
   byId('feedback').textContent='Loading selected business…';
   try{
    const findings=await tool.select(candidate);
    if(sequence===runSequence)showFindings(tool,findings);
   }catch(error){
    if(sequence===runSequence)byId('feedback').textContent=error.message||'Could not load this business.';
   }finally{button.disabled=false;}
  };
  item.append(summary,button);list.append(item);
 }
}

function renderFindings(findings){
 const target=byId('findings');
 target.replaceChildren();
 for(const {label,value,basis,source} of findings){
  const row=build('div');row.className='finding';
  row.append(build('strong',label),build('span',value));
  const description=build('small',basis);
  if(source){
   const link=build('a','View source');link.href=source;link.target='_blank';link.rel='noopener noreferrer';
   description.append(' · ',link);
  }
  row.append(description);target.append(row);
 }
}
function renderCase(){
 byId('case-count').textContent=records.length;
 const container=byId('case-items');container.replaceChildren();
 if(!records.length)container.append(build('p','No findings in this case yet.'));
 for(const [index,record] of records.entries()){
  const item=build('div');item.className='case-item';
  item.append(build('strong',record.tool),build('p',record.findings.length+' findings · '+new Date(record.checkedAt).toLocaleString()));
  const remove=build('button','Remove');remove.type='button';remove.className='quiet';
  remove.onclick=()=>{records.splice(index,1);persist();renderCase();};
  item.append(remove);container.append(item);
 }
 byId('download').disabled=!records.length;
}
byId('add-case').onclick=()=>{
 if(!lastRun)return;
 records.push(lastRun);persist();renderCase();
 byId('add-case').disabled=true;
 byId('feedback').textContent='Added to case.';
};
byId('open-case').onclick=()=>{renderCase();byId('case-panel').showModal();};
byId('close-case').onclick=()=>byId('case-panel').close();
byId('download').onclick=()=>{
 const redact=byId('redact').checked;
 const out={product:'OSINT Fielddesk',exportedAt:new Date().toISOString(),checks:records.map(record=>({
  ...record,findings:record.findings.map(row=>redact&&row.privateValue?{...row,value:'[hidden]',source:null}:row)
 }))};
 const url=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}));
 const link=build('a');link.href=url;link.download='osint-fielddesk-report.json';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
};
choose(current);
renderCase();
