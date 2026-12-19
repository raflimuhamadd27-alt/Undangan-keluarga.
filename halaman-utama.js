// Tampilan halaman utama: pembuka dan nama tamu (?to=).
(function(){
  var $=function(i){return document.getElementById(i)};
  var p=0,t=setInterval(function(){p=Math.min(100,p+Math.ceil(Math.random()*14));$('pct').textContent=p+'%';
    if(p>=100){clearInterval(t);$('pre').style.opacity=0;setTimeout(function(){$('pre').remove()},650)}},90);
  var to=new URLSearchParams(location.search).get('to');
  if(to)$('guest').textContent=to.replace(/[-_+]/g,' ').slice(0,60);
  $('open').onclick=function(){$('cover').classList.add('gone');document.body.classList.remove('locked');window.scrollTo(0,0);
    setTimeout(function(){$('cover').style.display='none'},950)};
})();
