const fs=require('fs'); const {JSDOM}=require('jsdom');
let html=fs.readFileSync('/home/claude/repo-suflyor/index.html','utf8').replace('<script src="vosk.js"></script>','').replace('<script src="fb.js"></script>','<script>'+fs.readFileSync('mockfb2.js','utf8')+'</script>');
const reels=fs.readFileSync('/mnt/user-data/uploads/f672216b-attachment.txt','utf8'), posts=fs.readFileSync('/home/claude/out/posts.txt','utf8');
const w=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://example.com/suflyor/'}).window, d=w.document, E=s=>w.eval(s), $=id=>d.getElementById(id);
w.confirm=()=>true; const errs=[]; w.addEventListener('error',e=>errs.push(e.message));
const ok=(c,m)=>console.log((c?'OK  ':'FAIL')+' '+m); const wait=ms=>new Promise(r=>setTimeout(r,ms));
const paste=async t=>{ $('pasteBtn').click(); $('planText').value=t; $('planSave').click(); await wait(80); };
(async()=>{ await wait(20);
 $('loginEmail').value='test@example.com'; $('loginPass').value='x'; $('loginBtn').click(); await wait(50);
 d.querySelector('.tabbar button[data-tab=texts]').click(); await paste(reels); await paste(posts);
 d.querySelector('.tabbar button[data-tab=cal]').click(); await wait(20);
 ok($('tabTitle').textContent==='Календарь' && !$('addTaskBtn').classList.contains('hidden'),'вкладка Календарь, кнопка «+ Дело»');
 ok(d.querySelectorAll('.grid .day').length>=28,'сетка месяца: '+d.querySelectorAll('.grid .day').length+' дней');
 // go to 24.12 (items)
 d.querySelector('.day[data-d="2026-12-24"]').click(); await wait(10);
 const rows=[...d.querySelectorAll('[data-item]')].map(r=>r.textContent.replace(/\s+/g,' ').trim());
 ok(rows.length>0,'24.12: из плана '+rows.length+' → '+rows.join(' | '));
 // add task
 $('addTaskBtn').click(); await wait(10);
 ok(!$('task').classList.contains('hidden') && $('tDate').value==='2026-12-24','форма открыта на выбранном дне');
 $('tTitle').value='Эфир 3.01'; $('tDate').value='2027-01-03'; $('tTime').value='16:00'; $('tTime').dispatchEvent(new w.Event('input'));
 ok(/за сутки и за час/.test($('tRemind').textContent),'подсказка напоминания: '+$('tRemind').textContent);
 d.querySelector('#tProj button[data-v=family]').click(); ok(/3 часа/.test($('tRemind').textContent),'Семья → '+$('tRemind').textContent);
 d.querySelector('#tProj button[data-v=mezhdu]').click(); d.querySelector('#tUrg button[data-v="1"]').click(); d.querySelector('#tWho button[data-v=both]').click();
 $('tSave').click(); await wait(30);
 const t=[...E('FB._cols').tasks.values()][0];
 ok(t && t.title==='Эфир 3.01' && t.date==='2027-01-03' && t.time==='16:00' && t.project==='mezhdu' && t.urgent && t.who==='both' && t.done===false,'дело сохранено: '+JSON.stringify({...t,updatedAt:0}));
 ok(d.querySelector('.mhead b').textContent==='Январь 2027','календарь перешёл на январь');
 const row=d.querySelector('[data-task]'); ok(row && /Эфир/.test(row.textContent) && /срочно/.test(row.textContent),'дело в списке дня');
 // no-time task, family
 $('addTaskBtn').click(); $('tTitle').value='Купить форму Феликсу'; $('tNoTime').click(); d.querySelector('#tProj button[data-v=family]').click(); $('tSave').click(); await wait(30);
 ok(d.querySelectorAll('[data-task]').length===2,'второе дело без времени');
 ok(d.querySelector('[data-task] .tag.urg'),'срочное сверху');
 d.querySelector('[data-task] .check').click(); await wait(20);
 ok([...E('FB._cols').tasks.values()].some(x=>x.done),'галочка «сделано» сохраняется');
 // filter
 d.querySelector('.chip[data-p=coffee]').click(); await wait(10);
 ok(d.querySelectorAll('[data-task]').length===0,'фильтр Кофейня скрывает чужие');
 d.querySelector('.chip[data-p=all]').click(); await wait(10);
 // edit + delete
 d.querySelector('[data-task]').click(); await wait(10); ok(!$('tDel').classList.contains('hidden'),'открыть дело на правку');
 $('tDel').click(); await wait(20); ok(E('FB._cols').tasks.size===1,'удаление');
 d.querySelector('.tabbar button[data-tab=prompter]').click(); await wait(10); ok($('addTaskBtn').classList.contains('hidden'),'суфлёр без «+ Дело»');
 ok(!errs.length,'ошибок JS нет '+errs.join(';'));
 process.exit(0); })();
