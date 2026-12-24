const fs=require('fs'); const {JSDOM}=require('jsdom');
let html=fs.readFileSync('/home/claude/repo-suflyor/index.html','utf8').replace('<script src="vosk.js"></script>','').replace('<script src="fb.js"></script>','<script>'+fs.readFileSync('mockfb2.js','utf8')+'</script>');
const plan=JSON.parse(fs.readFileSync('/tmp/posts_bot.json','utf8')).content;
const w=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://example.com/suflyor/'}).window, d=w.document, E=s=>w.eval(s), $=id=>d.getElementById(id);
w.confirm=()=>true; const errs=[]; w.addEventListener('error',e=>errs.push(e.message));
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m); const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{ await wait(20);
 $('loginEmail').value='test@example.com'; $('loginPass').value='x'; $('loginBtn').click(); await wait(50);
 d.querySelector('.tabbar button[data-tab=texts]').click();
 $('pasteBtn').click(); $('planText').value=plan; $('planSave').click(); await wait(100);
 const it=E('items'); console.log(it.map(x=>`${x.date} | ${x.kind} | ${x.label} | ${x.title} | ${x.tg} | ${x.pubDate} ${x.pubTime} | ${x.word}`).join('\n'));
 ok(it.length===3 && it.every(x=>x.kind==='post' && /^tg_m\d$/.test(x.tg) && x.pubTime==='20:30'),'3 поста с метками и временем');
 ok(it[2].title==='Анонс эфира','название из календаря: '+it[2].title);
 ok(/<|&/.test(it[0].html)||it[0].html.length>100,'html создан');
 // serializer
 const div=d.createElement('div'); div.innerHTML='Привет <b>жирный</b> и <i>курсив</i><br><blockquote>цитата <b>в</b> ней</blockquote>после <span class="tg-spoiler">тайна</span> <a href="https://x.ru">ссылка</a> &lt;3';
 const tg=E('editorToTg')(div); console.log(tg);
 ok(tg==='Привет <b>жирный</b> и <i>курсив</i>\n<blockquote>цитата <b>в</b> ней</blockquote>\nпосле <tg-spoiler>тайна</tg-spoiler> <a href="https://x.ru">ссылка</a> &lt;3','HTML для Telegram верный');
 const back=d.createElement('div'); back.innerHTML=E('tgToEditor')(tg); ok(E('editorToTg')(back)===tg,'туда-обратно без потерь');
 ok(E('tgToPlain')(tg).startsWith('Привет жирный'),'простой текст');
 // open editor for post
 [...d.querySelectorAll('#appBody .row')][1].click(); await wait(10);
 ok(!$('edPostBox').classList.contains('hidden') && $('edSpeechBox').classList.contains('hidden'),'редактор поста с оформлением');
 ok($('edTg').value==='tg_m2' && $('edPubTime').value==='20:30' && /00:30/.test($('edPubHint').textContent),'метка, время и Нячанг: '+$('edPubHint').textContent);
 // statuses
 const cur=E('current'); cur.ready=true; E('FB._cols').items.get(cur._doc).ready=true;
 E('FB._cols').pubstatus=E('FB._cols').pubstatus||new Map();
 ok(/ждёт Шефа/.test(E('stInfo')(cur).short),'статус «ждёт Шефа»');
 E('pubst')[cur._doc]={state:'wait_approval',hash:E('hashStr')(cur.html)}; E('showPubStatus()');
 ok(!$('edStatus').classList.contains('hidden') && $('edApprove'),'кнопка «Опубликовать»');
 E('pubst')[cur._doc]={state:'stopped',reason:'слово «искра» не активно',hash:E('hashStr')(cur.html)}; E('showPubStatus()');
 ok(/остановлен/i.test($('edStatus').textContent) && /искра/.test($('edStatus').textContent),'остановлен с причиной');
 E('pubst')[cur._doc]={state:'sent',link:'https://t.me/mezzdu/100',hash:'x'}; E('showPubStatus()');
 ok($('edStatus').querySelector('a'),'опубликован со ссылкой');
 $('edBack').click(); await wait(10);
 ok(/опубликован/.test($('appBody').textContent),'статус в списке');
 ok(!errs.length,'ошибок нет '+errs.join(';'));
 process.exit(0);})();
