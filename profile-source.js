const providers={
 'github.com':'GitHub',
 'instagram.com':'Instagram',
 'facebook.com':'Facebook',
 'linkedin.com':'LinkedIn',
 'snapchat.com':'Snapchat',
 'reddit.com':'Reddit',
 'x.com':'X',
};
const finding=(provider,label,value,basis,source)=>({provider,label,value,basis,source});

export function profileAddress(input){
 let url;
 try{url=new URL(input.trim());}catch{return null;}
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password)return null;
 const hostname=url.hostname.toLowerCase().replace(/^www\./,'');
 const provider=providers[hostname];
 if(!provider)return null;
 if(provider==='GitHub'){
  const handle=url.pathname.match(/^\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/?$/)?.[1];
  if(!handle)return null;
  return {provider,handle,source:'https://github.com/'+handle};
 }
 const id=hostname==='facebook.com'&&url.pathname==='/profile.php'?url.searchParams.get('id'):null;
 const source='https://'+hostname+url.pathname+(id&&/^\d{1,25}$/.test(id)?'?id='+id:'');
 return {provider,source};
}

export async function readPublicProfile(profile){
 const {provider,handle,source}=profile;
 const note=(value,basis)=>[finding(provider,'Profile',value,basis,source)];
 if(provider!=='GitHub')return note('Profile data unavailable','Supplied public URL. This source is not connected for metadata retrieval.');
 const endpoint='https://api.github.com/users/'+encodeURIComponent(handle);
 try{
  const response=await fetch(endpoint,{signal:AbortSignal.timeout(8500),headers:{Accept:'application/vnd.github+json'}});
  if(response.status===404)return note('Profile not found','GitHub returned no public account for this exact handle.');
  if(!response.ok)return note('Could not verify','GitHub did not return a usable response.');
  const record=await response.json();
  if(typeof record.login!=='string'||record.login.toLowerCase()!==handle.toLowerCase()){
   return note('Could not verify','GitHub did not return the requested handle.');
  }
  const exactSource='https://github.com/'+record.login;
  const basis='Public GitHub API for this exact handle';
  const rows=[
   finding(provider,'Handle',record.login,basis,exactSource),
   finding(provider,'Display name',record.name||'Not listed',basis,exactSource),
   finding(provider,'Bio',record.bio||'Not listed',basis,exactSource),
  ];
  if(typeof record.blog==='string'&&record.blog.trim()){
   const blog=record.blog.trim();
   try{
    const url=new URL(/^[a-z][a-z\d+.-]*:/i.test(blog)?blog:'https://'+blog);
    if(['https:','http:'].includes(url.protocol)&&!url.username&&!url.password){
     rows.push(finding(provider,'Website listed on this profile',url.hostname,'Link declared by the GitHub account',url.href));
    }
   }catch{}
  }
  return rows;
 }catch{return note('Could not verify','GitHub was unavailable or timed out.');}
}
