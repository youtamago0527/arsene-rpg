// Staging only. Configure a dedicated HTTPS endpoint before a consented rollout.
(() => {
  const endpoint = 'https://arsene-save-vault-test.youtamago0527.workers.dev/v1/remix/save'; // e.g. https://.../v1/remix/save
  if (!endpoint || !window.indexedDB || !crypto.getRandomValues) return;
  const key='remix.vault.v1';
  let db, sending=false, timer, retry, last='', problem='', deletion=false;
  const state=()=>JSON.parse(localStorage.getItem(key)||'null');
  const notify=()=>{
    const s=state(), label=document.querySelector('[data-vault-status]');
    if(label)label.textContent=s?('ID '+(s.id||'発行待ち')+' ／ '+(problem||(s.done!==s.n?'同期待ち':'同期済み '+new Date(s.at).toLocaleString('ja-JP')))):'オフ';
  };
  function queue(mode,work){
    if(!db)db=new Promise((ok,fail)=>{
      const r=indexedDB.open('remix-backup',1);
      r.onupgradeneeded=()=>r.result.createObjectStore('pending',{keyPath:'n'});
      r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error);
    });
    return db.then(d=>new Promise((ok,fail)=>{
      const t=d.transaction('pending',mode), result=work(t.objectStore('pending'));
      t.oncomplete=()=>ok(result?.result);t.onabort=()=>fail(t.error);
    }));
  }
  async function drain(){
    if(sending||deletion||!state())return;
    sending=true;
    try{
      while(!deletion){
        const [row]=await queue('readonly',s=>s.getAll(null,1));
        const s=state(); if(!row||!s)break;
        const res=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+s.token,'Content-Type':'application/json'},body:JSON.stringify(row),signal:AbortSignal.timeout(20000)});
        if(res.status===403){
          const {player,pending}=await res.json();
          if(pending&&/^[a-f0-9]{24}$/.test(player)&&state()?.token===s.token){
            localStorage.setItem(key,JSON.stringify({...state(),id:player}));
            problem='運営の許可待ち・許可後に今すぐ同期';return;
          }
        }
        if(!res.ok)throw Error();
        const {player,n}=await res.json();
        const current=state();
        if(current?.token!==s.token||row.n!==n||!/^[a-f0-9]{24}$/.test(player))throw Error();
        localStorage.setItem(key,JSON.stringify({...current,id:player,done:n,at:Date.now()}));
        await queue('readwrite',o=>o.delete(n));
        problem='';notify();
      }
    }catch{problem='同期待ち・自動再試行';clearTimeout(retry);retry=setTimeout(drain,60000)}
    finally{sending=false;notify()}
  }
  function capture(g,kind='save',selected=[]){
    try{
      const s=state();if(!s||deletion||g.localScenario?.ephemeral)return;
      clearTimeout(timer);
      const p=g.profile,r=p.infiniteScore||{},balance=g.exchangeShopWallet?.().astra??p.exchangeShop?.astra??0;
      const gear=[...(p.otherWorldGear||[]),...(r.lootBag||[]).filter(x=>x.otherWorldGear)];
      const sig=JSON.stringify([balance,gear.map(x=>[x.uid,x.plus,x.ops]),p.bossDefeated]);
      if(kind==='save'&&last&&sig!==last)kind='change';
      last=sig;
      if(kind==='save'&&Date.now()-s.queued<60000){
        timer=setTimeout(()=>capture(g),61000-(Date.now()-s.queued));return;
      }
      const ids=Array.from({length:6},(_,i)=>'dungeon'+(i+1));
      const stats=Object.fromEntries(Object.entries(g.totalStats()).filter(([,v])=>Number.isFinite(v))),job=p.currentJob;
      const summary={job:ARSENE_DATA.jobs[job]?.name||job||'未選択',level:p.jobs[job]?.level||1,stats,
        unlocked:ids.map(x=>!!g.isDungeonUnlocked(x)),cleared:['zenacad','myrthi','seripes','astact','ostina','chromatia'].map(x=>!!g.isBossDefeated(x)),
        floor:r.floor||r.lastFloor||0,astra:balance,gear:gear.length};
      const n=s.n+1;
      const data={app:'arsene-rpg',v:1,exportedAt:new Date().toISOString(),save:p,
        meta:JSON.parse(localStorage.getItem(g.saveTransferMetaKey())||'null'),selected};
      const row=JSON.parse(JSON.stringify({n,kind,summary,data}));
      if(new TextEncoder().encode(JSON.stringify(row)).length>600000){problem='容量超過・端末のみ保存';notify();return}
      localStorage.setItem(key,JSON.stringify({...s,n,queued:Date.now()}));
      queue('readwrite',o=>{o.put(row);if(n>80)o.delete(IDBKeyRange.upperBound(n-80))})
        .then(()=>{notify();drain()}).catch(()=>{problem='端末のみ保存・再同期してください';notify()});
    }catch{problem='端末のみ保存・再同期してください'}
  }
  function mount(g,panel){
    const el=document.createElement('section');
    el.className='sound-settings save-transfer';
    el.innerHTML='<header><b>クラウドバックアップ</b><span>任意</span></header><p class="save-transfer-note">検証用。運営によるIDの許可が必要です。オンにすると名前を含むセーブ全体と進行・能力値・装備・通貨の記録を運営に送信します。障害調査・復旧と進行集計に利用し、各記録を7日間保管。端末のセーブは自動で上書きしません。オフにするとサーバーの記録を削除します。</p><p data-vault-status style="overflow-wrap:anywhere"></p><div class="system-actions"><button data-sync></button><button data-stop>オフにして削除</button></div>';
    panel.querySelector('.sys-body').prepend(el);
    const sync=el.querySelector('[data-sync]'), stop=el.querySelector('[data-stop]');
    function refresh(){sync.textContent=state()?'今すぐ同期':'同意してオンにする';stop.hidden=!state();notify()}
    sync.onclick=()=>{
      if(!state()){
        const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
        localStorage.setItem(key,JSON.stringify({token,n:0,queued:0}));
      }
      capture(g,'manual');refresh();
    };
    stop.onclick=async()=>{
      if(!state()||!confirm('バックアップを削除します。端末のセーブは残ります。'))return;
      if(sending){problem='同期完了後にもう一度押してください';notify();return}
      deletion=true;sync.disabled=stop.disabled=true;
      try{
        const res=await fetch(endpoint,{method:'DELETE',headers:{Authorization:'Bearer '+state().token},signal:AbortSignal.timeout(20000)});
        if(!res.ok||!(await res.json()).deleted)throw Error();
        await queue('readwrite',o=>o.clear());localStorage.removeItem(key);problem='';
      }catch{problem='削除未完了・再度お試しください'}
      finally{deletion=false;sync.disabled=stop.disabled=false;refresh()}
    };
    refresh();
  }
  window.ARSENE_HELP?.push({id:'cloudBackup',title:'クラウドバックアップ',titleEn:'BACKUP',
    body:['設定の「データ」で任意に有効化できます。端末への自動保存は続きます。','同期した記録は7日間保存されます。調査を依頼するときはサポートIDをお知らせください。再インストール前には引き継ぎコードを別途保管してください。']});
  window.saveVault={capture,mount,id:()=>state()?.id};
  addEventListener('online',drain);addEventListener('load',drain);
})();
