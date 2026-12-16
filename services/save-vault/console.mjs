import fs from 'node:fs';
import {randomBytes} from 'node:crypto';
import http from 'node:http';
import {execFile} from 'node:child_process';
const dir=process.env.HOME+'/Library/Application Support/ArseneSaveVault';
export const cloud='https://arsene-save-vault-test.youtamago0527.workers.dev';
export const {ADMIN}=JSON.parse(fs.readFileSync(dir+'/keys.json'));
if(process.argv[1]===decodeURIComponent(new URL(import.meta.url).pathname)){
 const nonce=randomBytes(32).toString('hex');
 const page=fs.readFileSync(new URL('./admin.html',import.meta.url),'utf8')
  .replace("prompt('管理用トークン')","(location.hash.slice(1)||sessionStorage.getItem('session'))")
  .replace("if(isDemo)","sessionStorage.setItem('session',token);history.replaceState(null,'','/');if(isDemo)")
  .replace('運営専用','Cloudflare 接続版 ／ 検証環境');
 const server=http.createServer(async(req,res)=>{
  const host='127.0.0.1:'+server.address().port;
  res.setHeader('Cache-Control','no-store');res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Referrer-Policy','no-referrer');
  if(req.headers.host!==host||(req.headers.origin&&req.headers.origin!=='http://'+host))return res.writeHead(403).end();
  if(req.url==='/'&&req.method==='GET')return res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(page);
  const route=req.method+' '+req.url;
  if(req.headers.authorization!=='Bearer '+nonce||!(/^(GET \/v1\/(remix|abyss)\/(players(\?after=[a-f0-9]{24})?|history\/[a-f0-9]{24}(\/\d+)?)|POST \/v1\/(remix|abyss)\/approve\/[a-f0-9]{24})$/.test(route)))return res.writeHead(403).end();
  try{
   const r=await fetch(cloud+req.url,{method:req.method,redirect:'error',headers:{authorization:'Bearer '+ADMIN}});
   res.writeHead(r.status,{'Content-Type':'application/json'}).end(await r.text());
  }catch{res.writeHead(502).end()}
 });
 server.listen(0,'127.0.0.1',()=>{
   const url='http://127.0.0.1:'+server.address().port+'/#'+nonce;
   if(process.env.CHECK_ONLY)fs.writeFileSync(dir+'/test.url',url,{mode:0o600});
   else execFile('open',[url]);
   console.log('管理画面を起動しました。このウィンドウを閉じると接続が終了します。');
 });
}
