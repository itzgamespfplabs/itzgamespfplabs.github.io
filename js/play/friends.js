import {HOST} from './net.js';
export function friends({getRoom,getName,join}){
  const $=id=>document.getElementById(id);
  const panel=$('friendsPanel'),status=$('friendStatus'),rows=$('friendList');
  let busy=false;
  async function send(action='list',to){
    if(busy)return;
    busy=true;
    try{
      let token=localStorage.getItem('pfp-social');
      if(!token){
        token=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
        localStorage.setItem('pfp-social',token);
      }
      const result=await fetch(HOST.replace(/^ws/,'http')+'/friends',{method:'POST',headers:{'Content-Type':'text/plain'},body:JSON.stringify({token,name:getName(),room:getRoom(),action,to}),signal:AbortSignal.timeout(6000)});
      if(!result.ok)throw Error();
      const data=await result.json();
      if(data.error){status.textContent=data.error;return}
      $('myCode').textContent=data.id;
      if(action==='request')$('friendCode').value='';
      status.textContent=action==='invite'?'Invite sent for two minutes.':action==='request'?'Request sent.':'';
      rows.replaceChildren();
      function row(label,actions){
        const line=document.createElement('div'),name=document.createElement('span');
        name.textContent=label;line.append(name);
        for(const [text,fn] of actions){
          const button=document.createElement('button');button.className='key small';button.textContent=text;button.onclick=fn;line.append(button)
        }
        rows.append(line);
      }
      for(const [id,name] of Object.entries(data.inbox))row(name+' · Request',[['Accept',()=>send('accept',id)],['Decline',()=>send('remove',id)]]);
      for(const [id,name] of Object.entries(data.friends)){
        const controls=[];
        if(getRoom())controls.push(['Invite',()=>send('invite',id)]);
        else if(data.invites[id])controls.push(['Join room',()=>{panel.close();join(data.invites[id].room)}]);
        controls.push(['Remove',()=>{if(confirm('Remove '+name+'?'))send('remove',id)}]);
        row(name,controls);
      }
      for(const [id,name] of Object.entries(data.sent))row(name+' · Pending',[['Cancel',()=>send('remove',id)]]);
      if(!rows.children.length)rows.textContent='Share your code with a friend to get started.';
    }catch{status.textContent='Friends unavailable. Check your connection.'}
    finally{busy=false}
  }
  for(const id of ['friendsMenu','friendsPause'])$(id).onclick=()=>{panel.showModal();send()};
  $('closeFriends').onclick=()=>panel.close();
  $('refreshFriends').onclick=()=>send();
  $('sendRequest').onclick=()=>send('request',$('friendCode').value.trim().toUpperCase());
  $('myCode').onclick=async()=>{try{await navigator.clipboard.writeText($('myCode').textContent);status.textContent='Code copied.'}catch{status.textContent='Select your code to copy it.'}};
  setInterval(()=>{if(panel.open&&!document.hidden)send()},12000);
}
