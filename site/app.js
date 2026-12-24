/* Niu Phớt Diệt Nôm – mã giao diện (tách từ index.html). __BUILD__ được thay bằng mã commit lúc đăng web. */
/* Thiết bị cảm ứng: không tự phóng to. iOS/iPadOS phóng to khi bấm ô nhập; meta maximum-scale=1 chặn việc này mà vẫn cho người dùng tự chụm 2 ngón để phóng to. */
(function(){try{var t=(navigator.maxTouchPoints||0)>0||"ontouchstart" in window;if(t)document.documentElement.classList.add("touch");
 var ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
 if(ios){var m=document.querySelector('meta[name=viewport]');if(m)m.setAttribute("content","width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover");}
 ["gesturestart","dblclick"].forEach(function(ev){document.addEventListener(ev,function(e){if(ev==="gesturestart")return;if(t&&e.target.closest&&!e.target.closest("a,button,input,textarea,select,summary"))e.preventDefault();},{passive:false});});}catch(e){}})();
(function(){
"use strict";
var D=null,approved=[],pending=[],db=null,user=null,isAdmin=false,view="home",curG=null,statusF="all",localPending=[],MY=[],myNote="",myId=null,role="khach",canWrite=false,isOwner=false;
var ROLES={khach:["Khách","Chỉ đọc"],thanhvien:["Thành viên","Đọc và gửi bài"],quanly:["Quản lý","Duyệt bài"],chunhiem:["Chủ nhiệm","Toàn quyền"]};
var KIND={ly:"Nguyên lý",qt:"Quy tắc / quy chuẩn",sl:"Số liệu kích thước",gt:"Giáo trình",da:"Đồ án tham khảo"};
var ST={hl:["Đang hiệu lực","b-hl"],sap:["Sắp có hiệu lực","b-sap"],thay:["Sắp bị thay thế","b-thay"],kt:["Cần kiểm tra hiệu lực","b-kt"],hh:["Hết hiệu lực","b-hh"],dt:["Dự thảo / chưa ban hành","b-sap"]};
var LOAI={tcn:"Tiêu chuẩn ngành / quy phạm cũ",luat:"Luật",nq:"Nghị quyết",cv:"Công văn hướng dẫn",nd:"Nghị định",tt:"Thông tư",qd:"Quyết định",qcvn:"QCVN",tcvn:"TCVN"};
var CD={"phap-ly":"Pháp lý xây dựng, đất đai, nhà ở","kien-truc":"Kiến trúc & thiết kế công trình","quy-hoach":"Quy hoạch & đô thị","ha-tang":"Hạ tầng kỹ thuật & giao thông","pccc":"Phòng cháy chữa cháy","ket-cau":"Kết cấu & nền móng","khao-sat":"Khảo sát & trắc địa","co-dien":"Cơ điện (điện, nước, chiếu sáng, HVAC)","vat-lieu":"Vật liệu xây dựng","thi-cong":"Thi công, nghiệm thu, kiểm định & an toàn","noi-that":"Nội thất & hoàn thiện","canh-quan":"Cảnh quan & cây xanh","nang-luong":"Năng lượng, khí hậu & môi trường","di-san":"Di sản & bảo tồn"};
var vfF="all",loaiF="all",cdF="all",qF="",gF="all",yF="all",cqF="all",sortF="y",pageN=40,khoF=false;
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]});}
function $(id){return document.getElementById(id);}
function foldCh(c){return c==="đ"||c==="Đ"?"d":c.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();}
function fold(s){var o="";s=String(s||"");for(var i=0;i<s.length;i++)o+=foldCh(s[i]);return o;}
function gname(id){if(id==="all")return "Mọi nhóm";var g=D.groups.filter(function(x){return x.id===id})[0];return g?g.name:id;}
function allEntries(){return D.entries.map(function(e){return {id:e.id,g:e.g,k:e.k,t:e.t,x:e.x,s:e.s,rv:e.rv,link:e.link,val:e.val,unit:e.unit,d:e.d,rf:e.rf,bk:e.bk,st:e.rv?"da-duyet":"ai"};}).concat(approved);}

/* ---------- BM25 dùng chung ---------- */
var STOP={"va":1,"la":1,"cua":1,"cho":1,"cac":1,"mot":1,"trong":1,"voi":1,"co":1,"nen":1,"the":1,"nhu":1,"khi":1,"duoc":1};
function toks(t){var w=fold(t).split(/[^a-z0-9]+/).filter(function(x){return x&&!STOP[x]});var o=w.slice();for(var i=0;i<w.length-1;i++)o.push(w[i]+"_"+w[i+1]);return o;}
function bm25(items,q,minCov){
 var qt=toks(q);if(!qt.length||!items.length)return [];
 var fq=fold(q).trim();
 var L=items.map(function(d){var t=toks(d.text),f={};t.forEach(function(w){f[w]=(f[w]||0)+1});return {d:d,f:f,n:t.length||1,ft:fold(d.text)};});
 var N=L.length,avg=L.reduce(function(a,d){return a+d.n},0)/N,df={};
 L.forEach(function(x){for(var w in x.f)df[w]=(df[w]||0)+1;});
 var res=[];
 L.forEach(function(x){var s=0,hit=0;qt.forEach(function(w){var tf=x.f[w];if(!tf)return;hit++;var idf=Math.log(1+(N-df[w]+.5)/(df[w]+.5));s+=idf*tf*2.5/(tf+1.5*(.25+.75*x.n/avg));});
  if(fq.length>2&&x.ft.indexOf(fq)>=0){s+=3;hit=qt.length;}
  var cov=hit/qt.length;if(s>0&&cov>=minCov)res.push({d:x.d,s:s,cov:cov});});
 res.sort(function(a,b){return b.s-a.s});return res;
}
/* ---------- Tìm tài liệu cho Trợ lý AI ----------
   Khác bm25() ở trên: hiểu dấu tiếng Việt ("chợ" khác "cho", "gió" khác "giờ"), tính cặp từ liền nhau, tên mục nặng hơn phần chi tiết,
   câu hỏi dài không bị loại vì thiếu vài từ, và nhận một số cách gọi khác nhau của cùng một thứ (QSYN). */
var QSTOP={},QSTOPF={};
"va là và của cho các một những trong với có nên thì khi được bị bởi tại từ đến ở ra vào lên xuống này đó kia ấy tôi mình bạn em anh chị ta họ ai gì nào sao đâu mấy bao nhiêu thế như vậy phải cần muốn hãy xin giúp biết hỏi cách làm về theo để mà nếu hay hoặc không chưa còn đã đang sẽ cũng rất quá nhất hơn nhé ạ nhỉ à cái chiếc việc điều loại kiểu mỗi mọi gồm bằng do lưu ý chú xem tìm".split(" ").forEach(function(w){QSTOP[w]=1});
"va la cua cac mot nhung trong voi co nen thi khi duoc bi boi den ra vao len xuong nay toi minh ta ai gi nao sao bao nhieu the nhu vay phai can muon hay xin giup biet hoi cach lam ve de ma neu hoac khong chua con da dang se cung rat qua nhat hon nhe gom bang cho".split(" ").forEach(function(w){QSTOPF[w]=1});
var QSYN=[["cứu hỏa","chữa cháy"],["pccc","phòng cháy chữa cháy"],["phòng cháy","chống cháy","an toàn cháy"],["cháy lan","lan truyền cháy","khoảng cách phòng cháy"],["xe lăn","người khuyết tật","tiếp cận"],["nhà phố","nhà ở riêng lẻ","nhà ở liên kế"],["nhà riêng","nhà ở riêng lẻ"],["chung cư","nhà chung cư","căn hộ"],["hoàn công","nghiệm thu","bàn giao"],["xin phép","giấy phép xây dựng","cấp phép"],["giấy tờ","hồ sơ","thành phần hồ sơ"],["ảnh","hình ảnh","bộ sưu tập ảnh"],["sách","giáo trình"],["tác giả","kiến trúc sư"],["lô đất","thửa đất","khu đất"],["máy lạnh","điều hòa"],["pin mặt trời","điện mặt trời"],["chỗ để xe","chỗ đỗ xe","bãi đỗ xe"],["rác","chất thải rắn"],["cũ","cải tạo"],["văn phòng","trụ sở","công sở"],["bệnh viện","y tế"],["trường học","trường"],["nhà thờ","công trình tôn giáo"],["lùi","khoảng lùi"],["nhô ra","đua ra","ban công"],["kính","mặt kính","vách kính"],["kho","nhà kho"],["tải trọng gió","tải trọng và tác động"]];
function qnorm(s){return String(s||"").normalize("NFC").toLowerCase();}
function qwords(s){return s.split(/[^a-z0-9\u00c0-\u1ef9]+/).filter(Boolean);}
function qgrams(s,stop){var w=qwords(s),o=[];stop=stop||{};for(var i=0;i<w.length;i++){if(stop[w[i]])continue;o.push(w[i]);if(i<w.length-1&&!stop[w[i+1]])o.push(w[i]+"_"+w[i+1]);}return o;}
var QP={t:3,x:1,d:.4,bi:.9,fold:.2,b:.7,k:1.3,cov:.4,syn:.6,old:.45,hh:.6,ov:.85};
var qIdx=null;
function qIndex(items){
 var key=items.length+"|"+vnToday();if(qIdx&&qIdx.key===key&&qIdx.src===D)return qIdx;
 var L=items.map(function(it){var a={},f={},n=0;[["title",QP.t],["text",QP.x],["detail",QP.d]].forEach(function(p){var s=qnorm(it[p[0]]);if(!s)return;
   qgrams(s).forEach(function(g){a[g]=(a[g]||0)+p[1];var h=fold(g);f[h]=(f[h]||0)+p[1];});n+=p[1]*qwords(s).length;});return {a:a,f:f,n:n||1};});
 var da={},df={},s=0;L.forEach(function(x){var g;for(g in x.a)da[g]=(da[g]||0)+1;for(g in x.f)df[g]=(df[g]||0)+1;s+=x.n;});
 return qIdx={key:key,src:D,L:L,da:da,df:df,avg:s/L.length};}
function qRank(items,q){
 var X=qIndex(items),N=X.L.length,s=qnorm(q),dau=s!==fold(s),ST0=dau?QSTOP:QSTOPF,T={},add=function(g,w){if(!T[g]||T[g]<w)T[g]=w;};
 qgrams(s,ST0).forEach(function(g){add(g,g.indexOf("_")>0?QP.bi:1)});
 var base=Object.keys(T),flat=" "+qwords(s).join(" ")+" ",ff=fold(flat);
 QSYN.forEach(function(S){var hit=S.some(function(p){return dau?flat.indexOf(" "+p+" ")>=0:ff.indexOf(" "+fold(p)+" ")>=0});if(hit)S.forEach(function(p){qgrams(dau?p:fold(p),ST0).forEach(function(g){add(g,QP.syn*(g.indexOf("_")>0?QP.bi:1))});});});
 var terms=Object.keys(T).map(function(g){var h=fold(g),d=dau&&X.da[g]?X.da[g]:(X.df[h]||0);return {g:g,h:h,w:T[g],idf:d?Math.log(1+(N-d+.5)/(d+.5)):0,b:base.indexOf(g)>=0};});
 var tot=0;terms.forEach(function(t){if(t.b)tot+=t.idf*t.w});if(!tot)return [];
 var res=[];X.L.forEach(function(x,i){var sc=0,cov=0;terms.forEach(function(t){if(!t.idf)return;var a=x.a[t.g]||0,f=x.f[t.h]||0,tf=dau?a+QP.fold*(f-a):f;if(tf<=0)return;
   var v=t.idf*t.w*tf*(QP.k+1)/(tf+QP.k*(1-QP.b+QP.b*x.n/X.avg));sc+=v;if(t.b)cov+=t.idf*t.w*Math.min(1,tf);});
  if(sc>0){cov/=tot;res.push({d:items[i],s:sc*(1-QP.cov+QP.cov*cov)*(items[i].m||1),cov:cov});}});
 return res.sort(function(a,b){return b.s-a.s});}
function hl(text,q){
 var words=fold(q).split(/[^a-z0-9]+/).filter(function(w){return w.length>1&&!STOP[w]});
 if(!words.length)return esc(text);
 var f=fold(text),mark=new Array(text.length+1).fill(0);
 words.forEach(function(w){var i=-1;while((i=f.indexOf(w,i+1))>=0){for(var k=i;k<i+w.length&&k<text.length;k++)mark[k]=1;}});
 var o="",inM=false;
 for(var i=0;i<text.length;i++){if(mark[i]&&!inM){o+="<mark>";inM=true;}else if(!mark[i]&&inM){o+="</mark>";inM=false;}o+=esc(text[i]);}
 return o+(inM?"</mark>":"");
}
function snippet(text,q,len){
 if(text.length<=len)return text;
 var f=fold(text),words=fold(q).split(/[^a-z0-9]+/).filter(function(w){return w.length>1&&!STOP[w]}),p=-1;
 for(var i=0;i<words.length&&p<0;i++)p=f.indexOf(words[i]);
 if(p<0)p=0;var a=Math.max(0,p-Math.floor(len/3)),b=Math.min(text.length,a+len);
 return (a>0?"… ":"")+text.slice(a,b)+(b<text.length?" …":"");
}

/* ---------- thẻ hiển thị ---------- */
function bd(c,t,n){return '<span class="bd '+c+(n?" b-n":"")+'">'+esc(t)+'</span>';}
function entryCard(e){
 var st=e.st==="da-duyet"?bd("b-ok",e.rv?"Đã đối chiếu · "+e.rv:"Đã duyệt bởi giảng viên"):e.st==="cho-duyet"?bd("b-cho","Chờ duyệt"):"";
 var extra=(e.k==="sl"&&(e.val||e.unit))?'<p><b>Giá trị:</b> '+esc(e.val)+' '+esc(e.unit)+'</p>':"";
 if(e.link&&/^https?:\/\//i.test(e.link)){extra+=(/\.(png|jpe?g|gif|webp|svg)(\?|$)/i.test(e.link)?'<p><img src="'+esc(e.link)+'" alt="" loading="lazy" style="max-width:100%;border-radius:8px"></p>':"")+'<p><a href="'+esc(e.link)+'" target="_blank" rel="noopener">'+(/google\.[a-z.]+\/search/.test(e.link)?'Tìm tài liệu gốc ↗':'Mở liên kết / tài liệu ↗')+'</a></p>';}
 var more=e.d?'<details class="ly-more"'+(openEntry===e.id?' open':'')+'><summary><span class="lm-o">Xem chi tiết nguyên lý</span><span class="lm-c">Thu gọn</span></summary><div class="ly-d">'+fmtD(e.d)+'</div>'+relLinks(e)+'</details>':(e.rf||e.bk?relLinks(e):"");
 return '<div class="card entry lay '+esc(e.k)+(openEntry===e.id?' open':'')+'" id="en-'+esc(e.id)+'"><h4>'+esc(e.t)+'</h4><div class="badges">'+bd("b-"+e.k,KIND[e.k]||"")+st+'</div><p class="lay-sum">'+esc(e.x)+'</p><div class="lay-more">'+extra+more+'<div class="src">'+esc(gname(e.g))+' · Nguồn / đối chiếu: '+esc(e.s||"chưa ghi")+(e.by?' · Người gửi: '+esc(e.by):'')+'</div></div><button class="lay-tog" type="button" aria-expanded="false"><span class="lt-o">Xem chi tiết</span><span class="lt-c">Thu gọn</span></button></div>';
}
var openEntry=null;
/* Nội dung chi tiết: dòng "## " là tiêu đề, "- " là gạch đầu dòng, **chữ đậm** */
function fmtD(t){var out="",inL=false,b=function(x){return esc(x).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>")};
 String(t||"").split("\n").forEach(function(l){l=l.trim();if(!l)return;
  if(/^- /.test(l)){if(!inL){out+="<ul>";inL=true;}out+="<li>"+b(l.slice(2))+"</li>";return;}
  if(inL){out+="</ul>";inL=false;}
  out+=/^## /.test(l)?"<h5>"+b(l.slice(3))+"</h5>":"<p>"+b(l)+"</p>";});
 return out+(inL?"</ul>":"");}
function regById(id){return D.regs.filter(function(r){return r.id===id})[0];}
function entById(id){return allEntries().filter(function(e){return e.id===id})[0];}
/* Văn bản + sách liên quan của một mục: bấm văn bản -> mở tab Văn bản đã lọc; có link gốc thì kèm ↗ */
function relLinks(e){
 var R=(e.rf||[]).map(regById).filter(Boolean),B=(e.bk||[]).map(entById).filter(Boolean);if(!R.length&&!B.length)return "";
 var h='<div class="rel">';
 if(R.length)h+='<div class="rel-r"><span>Văn bản liên quan</span>'+R.map(function(r){var s=ST[r.st]||ST.kt;return '<span class="rf"><a href="#" class="'+s[1]+'" data-k="r" data-i="'+esc(r.c)+'" title="'+esc(r.n+" – "+s[0])+'">'+esc(String(r.c).replace(/\s*\(.*?\)/g,""))+'</a>'+(r.url&&/^https:\/\//.test(r.url)?'<a class="rel-x" href="'+esc(r.url)+'" target="_blank" rel="noopener" title="Văn bản gốc">↗</a>':'')+'</span>'}).join("")+'</div>';
 if(B.length)h+='<div class="rel-b"><span>Sách, giáo trình</span>'+B.map(function(b){return '<a href="#" data-k="b" data-i="'+esc(b.t)+'">'+esc(b.t.replace(/\s*\(.*?\)\s*$/,""))+'</a>'}).join("")+'</div>';
 return h+'</div>';}
/* Văn bản "dùng được" = đã rõ trạng thái, hoặc văn bản pháp luật/QCVN, hoặc tiêu chuẩn từ 2010. Còn lại vào Kho tham khảo. */
/* Tự đổi trạng thái theo ngày (giờ Việt Nam): tới ngày thì "sắp có hiệu lực" -> "đang hiệu lực"; qua ngày cuối thì "sắp bị thay thế" -> "hết hiệu lực". Trùng scripts/trang_thai.py */
function vnToday(){return new Date(Date.now()+7*36e5).toISOString().slice(0,10);}
function autoSt(regs,today){today=today||vnToday();var iso=function(m){return m[3]+"-"+("0"+m[2]).slice(-2)+"-"+("0"+m[1]).slice(-2)};
 (regs||[]).forEach(function(r){var ef=String(r.ef||"").trim(),m;
  if(r.st==="sap"&&(m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(ef))&&iso(m)<=today)r.st="hl";
  else if(r.st==="thay"&&(m=/^đến (?:hết )?(?:ngày )?(\d{1,2})\/(\d{1,2})\/(\d{4})/i.exec(ef))&&iso(m)<today){r.st="hh";r.ef="Hết hiệu lực sau "+("0"+m[1]).slice(-2)+"/"+("0"+m[2]).slice(-2)+"/"+m[3];}});}
function isCore(r){return r.st==="hl"||r.st==="sap"||r.st==="thay"||r.st==="dt"||(r.st==="kt"&&((r.y||0)>=2010||/^(luat|nd|tt|qcvn|qd|nq|cv)$/.test(r.loai||"")));}
function regLinks(r){
 var code=String(r.c||"").replace(/\s*\(.*?\)\s*/g," ").trim(),out=[],u=r.url&&/^https:\/\//.test(r.url)?r.url:"",news=/news\.google\.|baomoi\.|vnexpress\.|tuoitre\.|thanhnien\./.test(u);
 if(u&&!news)out.push('<a href="'+esc(u)+'" target="_blank" rel="noopener"><b>Văn bản gốc ↗</b></a>');
 out.push('<a href="https://thuvienphapluat.vn/page/tim-van-ban.aspx?keyword='+encodeURIComponent(code)+'" target="_blank" rel="noopener">Thư viện Pháp luật ↗</a>');
 if(r.loai==="tcvn"||r.loai==="tcn")out.push('<a href="https://www.google.com/search?q='+encodeURIComponent('"'+code+'" site:tieuchuan.vsqi.gov.vn OR site:tcvn.gov.vn')+'" target="_blank" rel="noopener">Cổng tiêu chuẩn ↗</a>');
 else out.push('<a href="https://www.google.com/search?q='+encodeURIComponent('"'+code+'" site:vbpl.vn OR site:chinhphu.vn OR site:moc.gov.vn')+'" target="_blank" rel="noopener">Cổng Chính phủ ↗</a>');
 if(u&&news)out.push('<a href="'+esc(u)+'" target="_blank" rel="noopener">Tin báo ↗</a>');
 return out.join(" · ");
}
/* Kiểm chứng văn bản (mục kiểm chứng): robot đề xuất ≠ đã xác thực */
var GOV=/(\.gov\.vn|chinhphu\.vn|quochoi\.vn|vbpl\.vn)(\/|$)/i;
function vfKey(r){return r.vf?"vf":r.auto?"auto":(r.url&&GOV.test(String(r.url).replace(/^https:\/\/([^\/]+).*/,"$1")+"/"))?"gov":"none";}
var VFO=[["vf","Đã xác thực (người kiểm chứng)"],["auto","Robot thu thập, đã duyệt đăng"],["gov","Có link nguồn chính thức"],["none","Tổng hợp, chưa xác thực"]];
function vfBadge(r){var k=vfKey(r);return k==="vf"?bd("b-ok","✓ Đã xác thực · "+r.vf):k==="auto"?bd("b-cho","Robot thu thập "+r.auto,1):k==="gov"?bd("","Nguồn chính thức",1):"";}
function regCard(r){
 var s=ST[r.st]||ST.kt;
 var ef=r.ef?(/^\d/.test(r.ef)?"Hiệu lực: "+r.ef:r.ef):"";
 return '<div class="card lay'+(isCore(r)?'':' kho')+'" id="rg-'+esc(r.id)+'"><h4>'+esc(r.c)+(typeof flStar==="function"?flStar(r.id):"")+'</h4><p class="lay-sum">'+esc(r.n)+'</p><div class="badges">'+bd(s[1],s[0])+(r.tinh?bd("b-tinh",r.tinh,1):"")+(ef?bd("",ef,1):"")+'</div><div class="lay-more">'+stampHTML(r)+'<div class="badges">'+(isCore(r)?"":bd("b-kt","Kho tham khảo",1))+(r.loai&&LOAI[r.loai]?bd("",LOAI[r.loai],1):"")+(r.cd&&CD[r.cd]?bd("",CD[r.cd],1):"")+(r.y?bd("","Năm "+r.y,1):"")+vfBadge(r)+'</div>'+(r.note?'<p class="lay-note">'+esc(r.note)+'</p>':"")+'<div class="src">'+(r.cq?esc(r.cq)+' · ':'')+'Tra văn bản: '+regLinks(r)+'</div></div><button class="lay-tog" type="button" aria-expanded="false"><span class="lt-o">Xem chi tiết</span><span class="lt-c">Thu gọn</span></button></div>';
}

/* ---------- điều hướng ---------- */
var NAVI={home:['<circle cx="11" cy="11" r="7"/><path d="M16.5 16.5L21 21"/>',"Tra cứu"],
 regs:['<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',"Văn bản"],
 doan:['<path d="M4 21V9l8-5 8 5v12"/><path d="M9 21v-6h6v6"/>',"Đồ án"],
 tools:['<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',"Dụng cụ"],
 about:['<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',"Tụi tui"],
 mine:['<path d="M3 6h6l2 2h10v11H3z"/>',"Tài liệu"],
 contrib:['<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',"Góp bài"],
 review:['<path d="M5 12l4 4 10-10"/>',"Duyệt"],
 forum:['<path d="M4 5h16v10H9l-5 4z"/><path d="M8 9h8M8 12h5"/>',"Diễn đàn"]};
function nav(){
 var it=[["home","Tra cứu"],["forum","Diễn đàn"],["mine","Tài liệu của tôi"],["contrib","Đóng góp"],["tools","Dụng cụ học tập"],["about","Tụi tui là ai"]];
 if(isAdmin&&pending.length)it.push(["review","Duyệt bài"+(pending.length?" · "+pending.length:"")]);
 $("nav").innerHTML=it.map(function(i){var on=view===i[0]||((view==="steps"||view==="regs")&&i[0]==="home")||(view==="group"&&i[0]==="home")||((view==="cat"||view==="calc")&&i[0]==="home")||(view==="doan"&&i[0]==="home")||(view==="search"&&i[0]==="home")||(view==="about"&&i[0]==="about");var ic=NAVI[i[0]]||NAVI.home;
  return '<button data-v="'+i[0]+'" class="'+(on?"on":"")+'"'+(on?' aria-current="page"':'')+' aria-label="'+esc(i[1])+'"><svg class="ni" viewBox="0 0 24 24" aria-hidden="true">'+ic[0]+'</svg><span class="nl">'+esc(i[1])+'</span><span class="ns">'+esc(ic[1])+'</span></button>';}).join("");
 Array.prototype.forEach.call($("nav").querySelectorAll("button"),function(b){b.onclick=function(){view=b.getAttribute("data-v");if(view==="forum")forumP="";render();window.scrollTo(0,0);};});
}

/* ---------- biểu tượng nét mảnh (thay emoji ở danh mục, mệnh đề) + chuyển động ---------- */
var ICS={spark:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>',heart:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/></svg>',bag:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 016 0"/></svg>',search:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/></svg>'};
var ICO={"✍️":'<path d="M4 20c4-1 5-4 8-8s5-7 8-8c0 5-3 9-8 12-3 1.5-5 2-8 4z"/><path d="M9 15l3-3"/>',"🔧":'<path d="M20 7a5 5 0 01-7 5l-7 8-3-3 8-7a5 5 0 015-7l-3 4 3 3z"/>',"🌊":'<path d="M3 9c3-3 6-3 9 0s6 3 9 0M3 15c3-3 6-3 9 0s6 3 9 0"/>',"📋":'<rect x="5" y="5" width="14" height="16" rx="1"/><path d="M9 3h6v4H9zM8 12h8M8 16h6"/>',"📰":'<path d="M3 5h15v15H5a2 2 0 01-2-2zM18 9h3v9a2 2 0 01-2 2"/><path d="M6 9h9M6 13h4M6 16h4M13 13h2M13 16h2"/>',"📚":'<path d="M4 4h4v16H4zM8 4h4v16H8z"/><path d="M13.5 5l4-1 3.5 15-4 1z"/>',"🪜":'<path d="M3 20h5v-5h5v-5h5V5h3"/>',"♿":'<path d="M3 19h18L3 10z"/>',"🚗":'<path d="M4 16v-4l2-5h12l2 5v4z"/><path d="M4 12h16"/><circle cx="8" cy="17" r="2"/><circle cx="16" cy="17" r="2"/>',"📐":'<path d="M4 4v16h16z"/><path d="M8 13v3h3"/>',"☀️":'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',"🎒":'<rect x="5" y="8" width="14" height="13" rx="2"/><path d="M9 8V6a3 3 0 016 0v2M8 14h8"/>',"📄":'<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/>',"🗿":'<path d="M8 21v-3l-2-2 1-9a5 5 0 0110 0v11l-2 3"/><path d="M10 9h1M14 9h1M12 10v4h1M10 17h4"/>',"👜":'<path d="M4 9h16l-1 11H5z"/><path d="M8 9a4 4 0 018 0"/>',"🧰":'<rect x="3" y="8" width="18" height="12" rx="1"/><path d="M9 8V5h6v3M3 13h18M12 12v3"/>',"🌐":'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',"🔒":'<rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8 11V8a4 4 0 018 0v3"/>',"📣":'<path d="M4 10v4h3l9 5V5l-9 5z"/><path d="M19 9v6"/>',"🧪":'<path d="M9 3h6M10 3v6L5 19a1.5 1.5 0 001.5 2h11a1.5 1.5 0 001.5-2L14 9V3"/><path d="M8 14h8"/>',"🤍":'<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z"/>',"📲":'<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M12 7v7M9.5 11.5L12 14l2.5-2.5"/>',"🏛️":'<path d="M3 10l9-6 9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>',"📜":'<path d="M7 3h8l4 4v14H7z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>',"📘":'<path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z"/><path d="M5 17a3 3 0 013-3h11M9 8h6"/>',"✏️":'<path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/>',"⚙️":'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>',"🧱":'<path d="M3 6h18v4H3zM3 14h18v4H3z"/><path d="M9 6v4M15 14v4M12 10v4"/>',"🏗️":'<path d="M4 21h16M7 21V8l5-4 5 4v13"/><path d="M10 12h4M10 16h4"/>',"🎨":'<path d="M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a3 3 0 003-3A9 9 0 0012 3z"/><circle cx="8" cy="10" r="1"/><circle cx="12" cy="7.5" r="1"/><circle cx="16" cy="10" r="1"/>',"👤":'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',"🖼️":'<rect x="3" y="4" width="18" height="16" rx="1"/><circle cx="9" cy="10" r="1.5"/><path d="M3 18l5-5 4 4 3-3 6 5"/>',"🗺️":'<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',"🧭":'<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5L13.5 13.5 8.5 15.5 10.5 10.5z"/>',"📏":'<path d="M3 16L16 3l5 5L8 21z"/><path d="M7 12l2 2M10 9l2 2M13 6l2 2"/>',"🛒":'<path d="M3 4h3l2 12h11l2-8H7"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',"🧮":'<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2M16 11v6"/>',"🌳":'<path d="M12 21v-6M12 15a5 5 0 01-4-8 4 4 0 018 0 5 5 0 01-4 8z"/>',"📁":'<path d="M3 6h6l2 2h10v11H3z"/>'};
function ico(e){e=String(e||"");return ICO[e]?'<svg viewBox="0 0 24 24" aria-hidden="true">'+ICO[e]+'</svg>':esc(e);}
var RM=window.matchMedia&&matchMedia("(prefers-reduced-motion:reduce)").matches;
function cntUp(el){var t=parseInt(String(el.textContent).replace(/\D/g,""),10);if(RM||!t||t<2||el.dataset.cu)return;el.dataset.cu=1;var d=700,t0=0;el.textContent="0";function f(ts){if(!t0)t0=ts;var p=Math.min(1,(ts-t0)/d),e=1-Math.pow(1-p,3);el.textContent=Math.round(t*e);if(p<1)requestAnimationFrame(f);else el.textContent=t;}requestAnimationFrame(f);}
/* ===== CHUYỂN ĐỘNG NÉT VẼ (23/12/2026) – lấy ý từ web Noron Group, đổi sang chất bản vẽ kiến trúc.
   Mọi thứ tắt khi máy bật "giảm chuyển động" (RM). CSS ở khối cùng tên cuối app.css. ===== */
function motionIn(cut){var m=$("main");if(!m||RM)return;
 if(!cut&&!document.documentElement.classList.contains("intro-on")){m.classList.add("pg-in");setTimeout(function(){m.classList.remove("pg-in")},800);}
 Array.prototype.forEach.call(m.querySelectorAll(".cat-c,.st-tile,.gc"),function(el,i){el.style.setProperty("--i",Math.min(i,14));
  Array.prototype.forEach.call(el.querySelectorAll(".cat-ic svg *,.st-ic svg *"),function(p){p.setAttribute("pathLength","1")});el.classList.add("ink-in");});
 Array.prototype.forEach.call(m.querySelectorAll(".cat-c i,.st-n"),cntUp);
 if(view==="about")sayIn(m.querySelectorAll("#ab-web .ab-sec>p:first-of-type,.ab-letter p"));}
/* Chuyển trang bằng đường cắt A–A: chụp trang cũ thành lớp phủ, đường cắt quét qua lộ trang mới.
   Trang mới đã dựng xong và bấm được ngay trong lúc quét. Chỉ chạy khi thật sự sang trang khác. */
var pgKey=null,pgDir=1,pgOld=null;
function pgPre(force){try{if(RM||pgSkip||pgKey===null||document.hidden||!Element.prototype.animate||(!force&&navKey(navState())===pgKey))return null;
 var m=$("main"),t=document.querySelector(".top");if(!m||!t||!m.firstChild||m.getElementsByTagName("*").length>5000)return null;
 var y0=Math.max(0,t.getBoundingClientRect().bottom),r=m.getBoundingClientRect(),g=document.createElement("div"),c=m.cloneNode(true),
  A=m.querySelectorAll(".f-msgs,.f-evs,input"),B=c.querySelectorAll(".f-msgs,.f-evs,input");
 g.className="pg-ghost";g.setAttribute("aria-hidden","true");g.inert=true;g.style.top=y0+"px";
 c.removeAttribute("id");c.classList.remove("pg-in");Array.prototype.forEach.call(c.querySelectorAll("[id]"),function(e){e.removeAttribute("id")});
 c.style.cssText="position:absolute;margin:0;box-sizing:border-box;left:"+r.left+"px;top:"+(r.top-y0)+"px;width:"+r.width+"px";var w=document.createElement("div");w.className="pg-w";w.appendChild(c);g.appendChild(w);
 var pA=m.querySelectorAll(".pin"),pB=c.querySelectorAll(".pin");Array.prototype.forEach.call(pA,function(a,i){var q=a.getBoundingClientRect().top-a.parentNode.getBoundingClientRect().top;pB[i].style.position="relative";pB[i].style.top=q+"px";});
 g._sc=function(){Array.prototype.forEach.call(A,function(a,i){if(!B[i])return;if(a.tagName==="INPUT"){if(a.type!=="file")B[i].value=a.value;}else if(a._y)B[i].scrollTop=a._y;});};
 Array.prototype.forEach.call(A,function(a){a._y=a.scrollTop});return g;}catch(e){return null;}}
function pgPost(g){var k=navKey(navState());if(k===pgKey)return;pgKey=k;var d=pgDir;pgDir=1;if(g)pgCut(g,d);motionIn(!!g);}
function pgCut(g,dir){if(pgOld)pgOld();var h=document.documentElement,o={duration:560,easing:"cubic-bezier(.65,0,.2,1)",fill:"forwards"},c=dir>0?1:-1;
 /* khung trượt một chiều, ruột trượt ngược lại đúng bằng thế: trang cũ đứng yên, chỉ mép cắt chạy (chỉ dùng transform nên mượt trên điện thoại) */
 if(c<0)g.classList.add("pg-r");document.body.appendChild(g);g._sc();h.classList.add("pg-cut");if(c>0)window.scrollTo({top:0,behavior:"instant"});
 var end=pgOld=function(){if(pgOld===end)pgOld=null;g.remove();if(!pgOld)h.classList.remove("pg-cut");};
 g.animate([{transform:"none"},{transform:"translateX("+100*c+"%)"}],o).onfinish=end;
 g.firstChild.animate([{transform:"none"},{transform:"translateX("+(-100*c)+"%)"}],o);setTimeout(function(){if(g.parentNode)end();},1200);}
/* Mặt đứng tự vẽ trên banner đầu trang chủ (mục ads có "ve":1). w = trễ (giây), t = thời gian vẽ */
function elevSVG(){var P=function(d,w,t){return '<path class="d" pathLength="1" style="--w:'+w.toFixed(2)+'s;--t:'+(t||1)+'s" d="'+d+'"/>'},f="",m="",n="",i;
 f+=P("M820 430V96H960V430",.3,1.3);for(i=1;i<11;i++)f+=P("M820 "+(96+i*30)+"H960",.7+i*.05,.6);f+=P("M867 96V430M913 96V430",.9,1.2)+P("M840 96V70H900V96",1.3,.6)+P("M150 430V210H250V430M150 250H250M150 290H250M150 330H250M150 370H250M200 210V430",.5,1.4);
 m+=P("M990 430V214H1080V430",.5)+P("M984 214H1086M990 286H1080M990 358H1080",.8,.8)+P("M1006 278V240H1064V278M1006 350V312H1064V350M1012 430V382H1058V430",1,1.1)+P("M1000 286V270H1070V286M1000 358V342H1070V358",1.2,.8);
 n+=P("M330 322C372 318 398 288 418 236H662C682 288 708 318 750 322",.6,1.3)+P("M330 322C322 320 318 312 320 304M750 322C758 320 762 312 760 304",1.5,.5)+P("M410 236C404 226 408 218 416 216M670 236C676 226 672 218 664 216M418 226H662",1.4,.7)+P("M330 322H750M372 334H708",1,.8);
 [384,460,500,580,620,696].forEach(function(x,k){n+=P("M"+x+" 334V418M"+(x+8)+" 334V418",1.1+k*.05,.6)});
 n+=P("M356 418H724M342 430H738",1.3,.7)+P("M508 418V350H580V418M544 350V418",1.5,.7)+P("M404 398V356H452V398ZM636 398V356H684V398ZM428 356V398M660 356V398",1.6,.8)+P("M290 430V372M290 384C262 384 252 356 270 340C262 312 312 304 314 334C334 346 322 384 290 384",1.2,1)+P("M780 430V390M780 398C762 398 758 378 768 368C766 350 796 350 794 368C804 380 798 398 780 398",1.4,.9);
 var ax=P("M0 430H1200",0,1.5)+[340,540,740].map(function(x,k){return P("M"+x+" 196V72",.2+k*.08,.8)+P("M"+(x-22)+" 50a22 22 0 1 0 44 0a22 22 0 1 0 -44 0",.5+k*.08,.6)+'<text class="fd" x="'+x+'" y="58" style="--w:'+(.9+k*.08)+'s">'+(k+1)+'</text>'}).join(""),
  dm=P("M340 466H740",1.7,.8)+[340,540,740].map(function(x){return P("M"+x+" 456V476M"+(x-6)+" 472L"+(x+6)+" 460",2,.4)}).join("");
 return '<svg class="ev" viewBox="0 22 1200 458" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g class="ev-a">'+ax+'</g><g class="ev-a ev-1">'+f+'</g><g class="ev-b ev-2">'+m+'</g><g class="ev-3">'+n+'</g><g class="ev-a">'+dm+'</g></svg>';}
function elevHTML(){return '<div class="hbn-ve">'+elevSVG()+'<div class="ve-t"><b>Niu Phớt Diệt Nôm</b><span>Cẩm nang tra cứu dữ liệu Kiến trúc online</span><small>'+(D.cats||[]).length+' danh mục · '+D.regs.length+' văn bản · Trợ lý AI</small></div></div>';}
function elevPlay(v){if(RM||!v)return;v.classList.remove("play");var w=Math.max(0,(window.__introEnd||0)-performance.now());clearTimeout(v._t);v._t=setTimeout(function(){void v.offsetWidth;v.classList.add("play")},w);if(!w){void v.offsetWidth;v.classList.add("play");}}
/* Dải chữ trôi chậm: văn bản mới + công trình, phong cách, vật liệu. Dừng khi rê chuột, khi có con trỏ bàn phím hoặc khi ra khỏi màn hình */
function mqBox(){var ds=function(x){var q=String(x||"").split("/");return q.length===3?q[2]+q[1]+q[0]:""},
 A=D.regs.filter(function(r){return r.auto&&isCore(r)&&r.st!=="hh"}).sort(function(a,b){return ds(b.auto)<ds(a.auto)?-1:1}).slice(0,12).map(function(r){return ["r",r.id,r.c]}),
 B=(D.res||[]).filter(function(x){return x.cat==="du-an"||x.cat==="phong-cach"||x.cat==="vat-lieu"}).map(function(x){return ["x",x.id,x.t.replace(/\s*\(.*?\)\s*$/,"")]});
 var k=Math.floor(Date.now()/864e5)%Math.max(1,B.length);B=B.concat(B).filter(function(x,i){return i>=k&&(i-k)%4===0}).slice(0,12);
 if(A.length<4||B.length<4)return "";
 var row=function(L,c){var one=function(dup){return L.map(function(x){return '<button type="button" data-k="'+x[0]+'" data-i="'+esc(x[1])+'"'+(dup?' tabindex="-1" aria-hidden="true"':'')+'>'+esc(x[2])+'</button>'}).join("")};return '<div class="mq-r '+c+'"><div class="mq-t">'+one()+(RM?"":one(1))+'</div></div>'};
 return '<div class="sec-h"><h3>Lướt nhanh</h3><span>Văn bản mới, công trình và phong cách</span></div><div class="mq" id="mq">'+row(A,"mq-a")+row(B,"mq-b")+'</div>';}
function mqBind(){var q=$("mq");if(!q)return;q.onclick=function(e){var b=e.target.closest("button");if(!b)return;var k=b.getAttribute("data-k"),id=b.getAttribute("data-i");
  if(k==="r"){var r=regById(id);if(r)goRef("r",r.c,"rg-"+r.id);}else{goRef("x",id);window.scrollTo(0,0);setTimeout(function(){var t=$("rs-"+id);if(t)t.scrollIntoView({behavior:"smooth",block:"start"})},650);}};
 if(RM)return;Array.prototype.forEach.call(q.querySelectorAll(".mq-t"),function(t,i){t.style.animationDuration=Math.max(30,Math.round(t.scrollWidth/2/(i?26:34)))+"s"});
 if(window.IntersectionObserver)new IntersectionObserver(function(es){es.forEach(function(e){q.classList.toggle("off",!e.isIntersecting)})}).observe(q);}
/* ===== NHỊP TRANG CHỦ (23/12/2026): sảnh (nhanh) → ngôi nhà 11 phòng (chậm) → con số (lặng) → vạch thời gian (đi ngang) → lướt nhanh → diễn đàn ===== */
/* Mặt cắt ngôi nhà: mỗi danh mục một phòng [x,y,rộng,cao, nét vẽ trong phòng theo tọa độ của phòng] */
var ROOMS={
 "the-loai":[90,390,270,130,"M24 130V92H62V130M24 92L43 76L62 92M84 130V58H112V130M91 70H105M91 84H105M91 98H105M136 130V88H186V130M130 88L161 68L192 88M148 130V106H160V130M212 130V74H246V130M212 88H246M212 102H246M212 116H246"],
 "van-ban":[360,390,270,130,"M20 130V30H110V130M20 62H110M20 96H110M30 62V40M40 62V40M50 62V40M62 62V44H82V62M30 96V72M42 96V72M54 96V76H74V96M88 96V72M98 96V72M30 130V106M44 130V106H64V130M142 130V96H236V130M134 96H244M168 96V78H198V96M174 84H192M174 90H192M214 96V84a7 7 0 1 1 12 0V96"],
 "sach":[90,270,180,120,"M20 120V22H104V120M20 54H104M20 87H104M28 54V30M36 54V28M44 54V32M54 54L62 30M74 54V28M84 54V32M94 54V30M28 87V62M38 87V66M48 87V62M60 87V60M72 87L80 64M94 87V62M30 120V96M42 120V94M56 120V98M70 120V94M84 120V98M122 120V96H156V120M128 96V74M128 74C140 70 150 78 146 88"],
 "do-an":[270,270,180,120,"M34 88L126 66M34 88L36 92L128 70L126 66M52 86L42 120M108 74L122 120M46 106H116M60 80L84 56L98 72M132 120V46L108 32M108 32L98 44H120ZM146 120V98H164V120"],
 "du-an":[450,270,180,120,"M30 120V88H78V120M24 88H84M34 88V70L54 54L74 70V88M48 88V76H60V88M104 28H160V68H104ZM112 60L126 44L136 54L144 46L154 60M112 120V96M156 120V96M106 96H162"],
 "phong-cach":[90,150,180,120,"M24 120H56M27 114H53M31 114V46M49 114V46M37 114V46M43 114V46M26 46H54M24 40H56M26 46a5 5 0 1 1 6 -5M54 46a5 5 0 1 0 -6 -5M80 120V66a22 22 0 0 1 44 0V120M88 120V68a14 14 0 0 1 28 0V120M146 120V60L158 38L170 60V120M146 60H170"],
 "chuyen-gia":[270,150,180,120,"M38 62a10 10 0 1 0 .1 0M24 120V98C24 84 52 84 52 98V120M66 120V92H124V120M60 92H130M82 92V74H108V92M146 58a9 9 0 1 0 .1 0M134 120V92C134 80 158 80 158 92V120M78 26H112V52H78ZM84 44H106"],
 "thu-vien":[450,150,180,120,"M22 24H66V58H22ZM28 52L40 38L48 46L54 40L60 52M80 24H112V74H80ZM86 66V32H106V66M126 24H162V52H126ZM132 46H156M132 38H156M34 120V88H70V120M28 88H76M42 88V76H62V88M62 80L74 74V88M100 120V96H150V120"],
 "vat-lieu":[90,520,270,90,"M20 90V62H92V90M20 76H92M44 62V76M68 62V76M32 76V90M56 76V90M80 76V90M34 62V48H78V62M56 48V62M116 90V52M126 90V52M136 90V52M112 60H140M112 76H140M160 90C160 66 206 66 206 90M170 82L176 78M186 80L192 84M224 90V40H232V90M242 90V48H250V90"],
 "cong-nghe":[360,520,270,90,"M0 20H270M0 30H270M46 30V60H96M56 30V50H96M96 42H142V74H96ZM106 50V66M118 50V66M130 50V66M142 58H176M196 58m-18 0a18 18 0 1 0 36 0a18 18 0 1 0 -36 0M196 58m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0M196 40V34M196 82V76M220 58H214M178 58H172M236 30V90M246 30V90M112 74V90M126 74V90"],
 "quy-hoach":[640,330,130,190,"M10 190V96H42V190M18 110H34M18 126H34M18 142H34M18 158H34M50 190V60H78V190M58 74H70M58 90H70M58 106H70M58 122H70M58 138H70M100 190V150M100 156C84 156 80 140 90 132C88 116 114 116 114 132C122 142 116 156 100 156M122 190V166M122 168C112 168 112 154 122 152C132 154 132 168 122 168"]};
function catSample(c){var L=[],T=function(x,n){x=String(x||"").replace(/\s*\(.*?\)\s*$/,"");return x.length>(n||44)?x.slice(0,(n||44)-1).replace(/\s+\S*$/,"")+"…":x;},ds=function(x){var q=String(x||"").split("/");return q.length===3?q[2]+q[1]+q[0]:""};
 if(c.id==="the-loai")L=D.groups.slice(0,4).map(function(g){return ["g",g.id,g.name]});
 else if(c.id==="van-ban")L=D.regs.filter(function(r){return r.st==="hl"&&!r.tinh&&isCore(r)}).sort(function(a,b){return (ds(b.auto)||b.y||0)>(ds(a.auto)||a.y||0)?1:-1}).slice(0,3).map(function(r){return ["r",r.id,r.c]});
 else if(c.id==="do-an")L=[];
 else{L=resAll().filter(function(x){return x.cat===c.id&&x.vs!=="robot"}).slice(0,c.id==="cong-nghe"?2:3).map(function(x){return ["x",x.id,T(x.t)]});if(c.id==="cong-nghe")L.unshift(["n","","Công cụ tính cầu thang, ram dốc, chiếu sáng"]);}
 return L.map(function(x){return '<button type="button" data-k="'+x[0]+'" data-i="'+esc(x[1])+'">'+esc(x[2])+'</button>'}).join("");}
function houseHTML(){var C=(D.cats||[]).filter(function(c){return ROOMS[c.id]});if(C.length<11)return "";
 var P=function(d){return '<path class="d" pathLength="1" d="'+d+'"/>'};
 var rooms=C.map(function(c,k){var r=ROOMS[c.id],o=c.id==="quy-hoach";return '<g class="rm'+(o?" rm-o":"")+'" data-c="'+esc(c.id)+'" tabindex="0" role="button" style="--k:'+k+'" aria-label="'+esc(c.n+". "+c.t)+'" transform="translate('+r[0]+' '+r[1]+')"><rect class="rf" width="'+r[2]+'" height="'+r[3]+'"/><path class="rd" d="'+r[4]+'"/><text class="rn" x="'+(r[2]-12)+'" y="24">'+c.n+'</text></g>'}).join("");
 var svg='<svg class="hs-svg" viewBox="0 0 780 640" role="group" aria-label="Mặt cắt ngôi nhà 11 phòng"><g class="hs-lv">'+[["+9.900",150],["+6.300",270],["+2.700",390],["±0.000",520],["−2.700",610]].map(function(l){return '<path d="M14 '+l[1]+'H76M58 '+l[1]+'l-6 -8h12z"/><text x="14" y="'+(l[1]-7)+'">'+l[0]+'</text>'}).join("")+'</g>'
  +'<g class="hs-rf">'+P("M66 150L360 46L654 150Z")+P("M150 150V121M255 150V84M360 150V46M465 150V84M570 150V121M150 150L255 84M255 150L360 46M465 150L360 46M570 150L465 84")+P("M520 104V62H546V113")+'</g>'+rooms
  +'<g class="hs-w">'+P("M90 150V610H630V150")+P("M80 610H640")+'<g class="iw">'+P("M91.5 270H628.5M91.5 390H628.5M91.5 520H628.5")+P("M270 151V390M450 151V390M360 390V608")+'</g>'+P("M0 520H90M630 520H780")+'</g>'
  +'<g class="vis"><circle cx="0" cy="-33" r="5.5"/><path d="M0 -27V-12M0 -22L-7 -15M0 -22L7 -16M0 -12L-5 0M0 -12L6 0"/></g></svg>';
 var card=function(n,b){return '<div class="hs-c" data-n="'+n+'">'+b+'</div>'};
 var cards=card(0,'<h2>Một ngôi nhà,<br>mười một phòng</h2><p>Mỗi danh mục là một căn phòng. Cuộn chậm để đi từng phòng, hoặc bấm thẳng vào phòng bạn cần.</p>')
  +C.map(function(c,i){var n=catCount(c),sm=catSample(c);return card(i+1,'<div class="hs-n"><b>'+c.n+'</b><span>'+(n?n+(c.id==="van-ban"?" văn bản":" mục"):"Còn trống")+'</span></div><h2>'+esc(c.t)+'</h2><p class="hs-p">'+esc(c.x)+'</p>'+(sm?'<div class="hs-s">'+sm+'</div>':'<p class="hs-e">Phòng này đang chờ bản vẽ đầu tiên. Bạn có đồ án muốn chia sẻ không?</p>')+'<button type="button" class="hs-go" data-c="'+esc(c.id)+'">'+(n?"Vào phòng này":"Góp bản vẽ")+' <span aria-hidden="true">→</span></button>')}).join("")
  +card(12,'<h2>Cả ngôi nhà<br>đã sáng đèn</h2><p>'+D.regs.length.toLocaleString("vi-VN")+' văn bản, '+resAll().length+' tài nguyên, '+D.groups.length+' nhóm công trình. Bấm vào phòng bất kỳ để vào, hoặc hỏi thẳng Trợ lý AI.</p><button type="button" class="hs-go" data-ai="1">Hỏi Trợ lý AI <span aria-hidden="true">→</span></button>');
 return '<section class="house bleed" id="house" aria-label="11 danh mục dưới dạng ngôi nhà"><div class="hs-st pin"><div class="hs-in">'+svg+'<div class="hs-cs">'+cards+'</div></div><button type="button" class="hs-skip">Bỏ qua <span aria-hidden="true">↓</span></button></div></section>';}
function houseBind(){var H=$("house");if(!H)return;var st=H.querySelector(".hs-st"),svg=H.querySelector(".hs-svg"),R=H.querySelectorAll(".rm"),C=H.querySelectorAll(".hs-c"),V=H.querySelector(".vis"),cur=-1,w=false,order=(D.cats||[]).map(function(c){return c.id});
 var flat,fl=function(){flat=RM||window.innerHeight<540;H.classList.toggle("flat",flat);};fl();
 var set=function(n){if(n===cur)return;H.classList.toggle("back",n<cur);cur=n;H.setAttribute("data-s",n);
  Array.prototype.forEach.call(R,function(g){var i=order.indexOf(g.getAttribute("data-c"))+1;g.classList.toggle("on",i===n||n===12);g.classList.toggle("was",i<n&&n<12);});
  Array.prototype.forEach.call(C,function(c,i){c.classList.toggle("on",i===n);c.classList.toggle("up",i<n);c.inert=i!==n;});
  var r=ROOMS[order[Math.max(0,Math.min(10,n-1))]],x=n===0?30:n===12?690:r[0]+r[2]*(n===11?.62:.5)+(n===11?6:0),y=n===0||n>10?520:r[1]+r[3];V.style.transform="translate("+x+"px,"+y+"px)";};
 var f=function(){w=false;if(!document.body.contains(H)){window.removeEventListener("scroll",g);window.removeEventListener("resize",rz);document.body.classList.remove("in-house");return;}
  if(flat){set(12);document.body.classList.remove("in-house");return;}var r=H.getBoundingClientRect(),top=parseFloat(getComputedStyle(st).top)||0,tot=r.height-st.offsetHeight,p=(top-r.top)/Math.max(1,tot);document.body.classList.toggle("in-house",r.top<window.innerHeight*.55&&r.bottom>window.innerHeight*.5);set(p<=0?0:Math.min(12,Math.floor(p*13)));},g=function(){if(!w){w=true;requestAnimationFrame(f);}};
 window.addEventListener("scroll",g,{passive:true});var rz=function(){fl();g();};window.addEventListener("resize",rz);f();
 if(window.IntersectionObserver&&!RM)new IntersectionObserver(function(e,o){if(e[0].isIntersecting){H.classList.add("draw");o.disconnect();}},{threshold:.12}).observe(H);
 var pick=function(e){var a=e.target.closest(".hs-s button,.hs-go,.rm,.hs-skip");if(!a)return;
  if(a.classList.contains("hs-skip")){var n=H.nextElementSibling;if(n)window.scrollTo({top:n.getBoundingClientRect().top+window.scrollY-90,behavior:"smooth"});return;}
  if(a.getAttribute("data-ai")){chatToggle(true);return;}
  var c=a.getAttribute("data-c");if(c){if(a.classList.contains("hs-go")&&c==="do-an"&&!catCount(catById(c))){contribCat=c;view="contrib";render();window.scrollTo(0,0);return;}return roomIn(c,svg.querySelector('.rm[data-c="'+c+'"] .rf'));}
  var k=a.getAttribute("data-k"),id=a.getAttribute("data-i");if(k==="g"){curG=id;view="group";render();window.scrollTo(0,0);}else if(k==="n"){view="calc";render();window.scrollTo(0,0);}else if(k==="r"){var q=regById(id);if(q)goRef("r",q.c,"rg-"+q.id);}else{goRef("x",id);window.scrollTo(0,0);}};
 H.addEventListener("click",pick);H.addEventListener("keydown",function(e){if((e.key==="Enter"||e.key===" ")&&e.target.closest(".rm")){e.preventDefault();pick(e);}});}
/* Bước vào phòng: ô phòng sáng phóng to phủ kín màn hình rồi mở trang danh mục */
var pgSkip=false;
function roomIn(id,el){if(RM||!el||!Element.prototype.animate){openCat(id);return;}var r=el.getBoundingClientRect(),o=document.createElement("div"),W=window.innerWidth,Hh=window.innerHeight;o.className="room-in";o.style.background=getComputedStyle(el.closest(".house")).getPropertyValue("--bg");document.body.appendChild(o);
 var go=function(){if(!o._d){o._d=1;pgSkip=true;openCat(id);pgSkip=false;o.animate([{opacity:1},{opacity:0}],{duration:320,delay:60,fill:"forwards",easing:"ease-out"}).onfinish=function(){o.remove()};setTimeout(function(){o.remove()},900);}};
 o.animate([{transform:"translate("+r.left+"px,"+r.top+"px) scale("+r.width/W+","+r.height/Hh+")"},{transform:"none",backgroundColor:getComputedStyle(document.body).backgroundColor}],{duration:480,easing:"cubic-bezier(.7,0,.15,1)",fill:"both"}).onfinish=go;setTimeout(go,700);}
/* Khoảng lặng: một con số lớn, chữ số lăn như công tơ */
function restHTML(){var n=D.regs.length.toLocaleString("vi-VN");return '<section class="rest" id="rest"><div class="odo" aria-label="'+n+'">'+n.split("").map(function(c,i){return /\d/.test(c)?'<span class="od" aria-hidden="true"><i style="--n:'+c+';--i:'+i+'">0<br>1<br>2<br>3<br>4<br>5<br>6<br>7<br>8<br>9</i></span>':'<span aria-hidden="true">'+c+'</span>'}).join("")+'</div><p class="rest-p">văn bản pháp luật, quy chuẩn và tiêu chuẩn. Mỗi sáng sáu giờ, robot đi tìm văn bản mới. Người đọc lại trước khi đăng. Bạn chỉ cần tra.</p></section>';}
function restBind(){var r=$("rest");if(!r)return;if(RM||!window.IntersectionObserver){r.classList.add("on");return;}new IntersectionObserver(function(e,o){if(e[0].isIntersecting){r.classList.add("on");o.disconnect();}},{threshold:.35}).observe(r);sayIn(r.querySelectorAll(".rest-p"));}
/* Vạch thời gian: công trình tiêu biểu, đi ngang theo cuộn dọc (máy tính), vuốt ngang (cảm ứng). Nét vẽ giản lược để gợi hình */
var LINE=[["da-my-son","TK 4 – 13","M72 170V90H128V170M66 170H134M90 170V134C90 122 100 113 100 113C100 113 110 122 110 134V170M68 90H132M78 90V74H122V90M74 74H126M84 74V59H116V74M80 59H120M90 59V45H110V59M94 45L100 26L106 45M80 170V98M120 170V98"],
 ["da-chua-mot-cot","1049","M94 170V122M106 170V122M94 142L68 110M106 142L132 110M56 110H144M60 102H140M60 102V110M140 102V110M74 102V84M126 102V84M88 102V84M112 102V84M48 86C62 82 72 72 78 58H122C128 72 138 82 152 86ZM78 58C74 54 76 50 80 50M122 58C126 54 124 50 120 50M30 170H170M40 176H72M118 176H156"],
 ["da-van-mieu","1070","M62 170V102M72 170V102M128 170V102M138 170V102M52 102H148M56 96H144M56 96V102M144 96V102M70 96V68M130 96V68M100 82m-12 0a12 12 0 1 0 24 0a12 12 0 1 0 -24 0M100 70V62M88 82H78M112 82H122M91 73L85 67M109 73L115 67M91 91L86 96M109 91L114 96M48 70C62 66 70 60 74 50H126C130 60 138 66 152 70ZM68 50C76 47 82 41 84 34H116C118 41 124 47 132 50M50 170H150"],
 ["da-hoi-an","TK 16 – 19","M20 150H180M40 170V150M160 170V150M52 170a18 18 0 0 1 36 0M112 170a18 18 0 0 1 36 0M34 150V114M166 150V114M58 150V114M82 150V114M118 150V114M142 150V114M34 136H82M118 136H166M18 116C36 112 46 102 52 90H148C154 102 164 112 182 116ZM76 90C86 87 90 81 92 74H108C110 81 114 87 124 90M100 150V124"],
 ["da-kinh-thanh-hue","1805 – 1832","M16 170L26 114H174L184 170ZM90 170V140a10 10 0 0 1 20 0V170M62 170V146H74V170M126 170V146H138V170M36 114V98M52 114V98M66 114V88M80 114V88M94 114V88M106 114V88M120 114V88M134 114V88M148 114V98M164 114V98M26 98C36 95 42 91 46 84H62M174 98C164 95 158 91 154 84H138M58 88C72 84 80 76 84 66H116C120 76 128 84 142 88ZM84 66H116"],
 ["da-nha-tho-duc-ba","1863 – 1880","M56 170V84H82V170M118 170V84H144V170M56 84L69 32L82 84M118 84L131 32L144 84M69 32V20M65 25H73M131 32V20M127 25H135M82 106L100 90L118 106M100 120m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M91 170V150a9 9 0 0 1 18 0V170M63 112V100a6 6 0 0 1 12 0V112M125 112V100a6 6 0 0 1 12 0V112M56 128H144M46 170H154"],
 ["da-nha-hat-lon","1901 – 1911","M26 170V106H174V170M20 106H180M62 106V88H138V106M72 88C72 64 128 64 128 88M100 70V58M32 106C32 90 58 90 58 106M142 106C142 90 168 90 168 106M70 160V126a7 7 0 0 1 14 0V160M93 160V126a7 7 0 0 1 14 0V160M116 160V126a7 7 0 0 1 14 0V160M38 160V132H50V160M150 160V132H162V160M60 160H140M52 170V160H148V170M64 160V106M88 119V106M112 119V106M136 160V106"],
 ["da-dinh-doc-lap","1962 – 1966","M22 170V110H178V170M14 110H186M14 104H186V110M14 104V110M22 130H178M22 150H178M76 104V84H124V104M68 84H132M100 84V56H116V66H100M84 170V150H116V170M36 130V110M48 130V110M60 130V110M72 130V110M84 130V110M96 130V110M108 130V110M120 130V110M132 130V110M144 130V110M156 130V110M168 130V110"],
 ["da-bitexco","2010","M82 170C70 122 76 62 106 22C122 62 126 122 116 170ZM80 150H118M78 130H120M77 110H121M79 92H120M84 74H118M90 56H114M97 40H111M114 82H146C146 90 126 94 118 92M56 170H144"],
 ["da-landmark81","2018","M60 170V116H72V170M72 116V88H82V170M82 88V58H92V170M92 58V34H108V170M108 58H118V170M118 88H128V170M128 116H140V170M100 34V12M96 34V22H104V34M66 128H72M77 100V160M87 70V160M100 46V160M113 70V160M123 100V160M134 128V160M46 170H154"]];
function lineHTML(){var L=LINE.map(function(l){var x=resById(l[0]);if(!x)return "";var d=String(x.x||"").split(/[;.](?:\s|$)/)[0];if(d.length>130)d=d.slice(0,128).replace(/\s+\S*$/,"")+"…";
  return '<button type="button" class="tl-i" data-i="'+esc(x.id)+'"><svg viewBox="0 0 200 184" aria-hidden="true"><path pathLength="1" d="'+l[2]+'"/></svg><i class="tl-k"></i><b class="tl-y">'+esc(l[1])+'</b><span class="tl-t">'+esc(x.t.replace(/\s*\(.*?\)\s*$/,""))+'</span><small>'+esc(d)+'</small></button>'}).filter(Boolean);if(L.length<6)return "";
 return '<section class="tline bleed" id="tline"><div class="tl-st pin"><div class="tl-h"><h2>Mười công trình trên một vạch kẻ</h2><p>Từ Thánh địa Mỹ Sơn đến Landmark 81. Nét vẽ giản lược để gợi hình, bấm vào để đọc kỹ.</p></div><div class="tl-w"><div class="tl-r"><span class="tl-l"><i></i></span>'+L.join("")+'<button type="button" class="tl-i tl-all" data-c="du-an"><span class="tl-t">Xem tất cả công trình tiêu biểu →</span></button></div></div></div></section>';}
function lineBind(){var S=$("tline");if(!S)return;var st=S.querySelector(".tl-st"),w=S.querySelector(".tl-w"),r=S.querySelector(".tl-r"),bar=S.querySelector(".tl-l i"),q=false,dist=0;
 var pin=function(){return !RM&&window.innerWidth>900&&window.innerHeight>560&&!document.documentElement.classList.contains("touch")};
 var size=function(){var on=pin();S.classList.toggle("go",on);if(on){dist=Math.max(0,r.scrollWidth-window.innerWidth);S.style.height=(st.offsetHeight+dist)+"px";}else{S.style.height="";r.style.transform="";dist=0;}f();};
 var f=function(){q=false;if(!document.body.contains(S)){window.removeEventListener("scroll",g);window.removeEventListener("resize",size);return;}
  var p;if(dist){p=Math.max(0,Math.min(1,((parseFloat(getComputedStyle(st).top)||0)-S.getBoundingClientRect().top)/dist));r.style.transform="translate3d("+(-p*dist).toFixed(1)+"px,0,0)";}else p=w.scrollWidth>w.clientWidth?w.scrollLeft/(w.scrollWidth-w.clientWidth):1;
  bar.style.transform="scaleX("+(.06+p*.94).toFixed(4)+")";},g=function(){if(!q){q=true;requestAnimationFrame(f);}};
 window.addEventListener("scroll",g,{passive:true});w.addEventListener("scroll",g,{passive:true});window.addEventListener("resize",size);size();
 var I=S.querySelectorAll(".tl-i");if(RM||!window.IntersectionObserver)Array.prototype.forEach.call(I,function(i){i.classList.add("in")});else{var o=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");o.unobserve(e.target);}})},{threshold:.3});Array.prototype.forEach.call(I,function(i){o.observe(i)});}
 w.addEventListener("focusin",function(e){if(!dist)return;w.scrollLeft=0;var i=e.target.closest(".tl-i");if(i&&e.target.matches(":focus-visible")){var x=Math.min(dist,Math.max(0,i.offsetLeft-window.innerWidth/3));window.scrollTo({top:S.getBoundingClientRect().top+window.scrollY-(parseFloat(getComputedStyle(st).top)||0)+x});}});
 S.addEventListener("click",function(e){var i=e.target.closest(".tl-i");if(!i)return;var c=i.getAttribute("data-c");if(c){openCat(c);return;}goRef("x",i.getAttribute("data-i"));window.scrollTo(0,0);var id=i.getAttribute("data-i");setTimeout(function(){var t=$("rs-"+id);if(t)t.scrollIntoView({behavior:"smooth",block:"start"})},650);});}
/* Chữ sáng dần theo nhịp đọc: sáng tới đâu theo vị trí cuộn, mỗi từ cách nhau một nhịp, đã sáng thì giữ */
function sayIn(P){if(RM||!P.length)return;var W=[],busy=false;Array.prototype.forEach.call(P,function(p){p.classList.add("say");var walk=function(n){Array.prototype.slice.call(n.childNodes).forEach(function(c){if(c.nodeType===3){var f=document.createDocumentFragment();c.nodeValue.split(/(\s+)/).forEach(function(w){if(!w)return;if(/^\s+$/.test(w)){f.appendChild(document.createTextNode(w));return;}var x=document.createElement("span");x.className="sw";x.textContent=w;f.appendChild(x);W.push([x,p]);p._n=(p._n||0)+1;});n.replaceChild(f,c);}else if(c.nodeType===1)walk(c);});};walk(p);});
 var i=0,last=0,tick=function(ts){if(i>=W.length||!document.body.contains(W[i][0])){busy=false;removeEventListener("scroll",go);return;}
   if(W[i][0].getBoundingClientRect().top>window.innerHeight*.86){busy=false;return;}
   if(W[i][0].getBoundingClientRect().bottom<0){while(i<W.length&&W[i][0].getBoundingClientRect().bottom<0)W[i++][0].classList.add("on");}
   else if(ts-last>26){last=ts;for(var k=Math.ceil(W[i][1]._n/24);k>0&&i<W.length;k--)W[i++][0].classList.add("on");}requestAnimationFrame(tick);},
  go=function(){if(!busy){busy=true;requestAnimationFrame(tick);}};addEventListener("scroll",go,{passive:true});go();}
/* Compa quay thay ba dấu chấm khi đang tìm / đang tải */
var COMPA='<svg class="compa" viewBox="0 0 100 100" aria-hidden="true"><path class="cp-a" pathLength="1" d="M50 12A38 38 0 1 1 49.9 12"/><circle cx="50" cy="50" r="3"/><g class="cp-l"><path d="M50 50L68 28L50 12M68 28L74 18"/></g></svg>';
/* Con dấu hiệu lực: đóng xuống khi mở chi tiết văn bản */
function stampHTML(r){if(r.st==="kt"||!ST[r.st])return "";var s=ST[r.st];return '<span class="stamp '+s[1]+'" aria-hidden="true">'+esc(s[0])+'</span>';}
/* Thước tỉ lệ ở mép dưới thanh đầu trang: chỉ hiện ở trang dài hơn 2,2 màn hình */
(function(){var t=document.querySelector(".top");if(!t)return;var d=document.createElement("div"),on=false,w=false;d.className="ruler";d.setAttribute("aria-hidden","true");d.innerHTML="<i></i><b></b>";t.appendChild(d);var b=d.lastChild;
 var f=function(){w=false;var h=document.documentElement.scrollHeight,H=window.innerHeight,s=view!=="home"&&h>H*2.2;if(s!==on){on=s;d.classList.toggle("on",s);}if(s)b.style.transform="scaleX("+Math.min(1,window.scrollY/Math.max(1,h-H)).toFixed(4)+")";},
  g=function(){if(!w){w=true;requestAnimationFrame(f);}};window.addEventListener("scroll",g,{passive:true});window.addEventListener("resize",g);if(window.ResizeObserver&&$("main"))new ResizeObserver(g).observe($("main"));})();
/* ---------- giao diện sáng / tối ---------- */
function themeNow(){return document.documentElement.getAttribute("data-theme")==="dark"?"dark":"light";}
function themeSet(t,save){var h=document.documentElement;h.classList.add("tt");h.setAttribute("data-theme",t);if(save){try{localStorage.setItem("nd_theme",t)}catch(e){}}
 var mt=document.querySelector('meta[name="theme-color"]');if(mt)mt.setAttribute("content",t==="dark"?"#0b0b0c":"#eceef0");
 var b=$("thbtn");if(b){b.setAttribute("aria-pressed",t==="dark");b.setAttribute("aria-label",t==="dark"?"Chuyển sang giao diện ngày":"Chuyển sang giao diện đêm");b.setAttribute("data-tip",t==="dark"?"Giao diện ngày":"Giao diện đêm");}
 setTimeout(function(){h.classList.remove("tt")},320);}
/* Ngày/đêm loang thành vòng tròn từ nút; trình duyệt cũ thì đổi màu êm như trước */
function themeFlip(b){var t=themeNow()==="dark"?"light":"dark";if(RM||!document.startViewTransition||document.hidden){themeSet(t,true);return;}
 var r=b.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,R=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
 var v=document.startViewTransition(function(){themeSet(t,true);document.documentElement.classList.remove("tt");});
 v.ready.then(function(){document.documentElement.animate({clipPath:["circle(0px at "+x+"px "+y+"px)","circle("+R+"px at "+x+"px "+y+"px)"]},{duration:650,easing:"cubic-bezier(.65,0,.2,1)",pseudoElement:"::view-transition-new(root)"});}).catch(function(){});}
function themeBtn(){if($("thbtn"))return;var a=$("acct");if(!a||!a.parentNode)return;var b=document.createElement("button");b.id="thbtn";b.type="button";b.className="th-btn";
 b.innerHTML='<svg class="th-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/></svg><svg class="th-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/></svg>';
 b.onclick=function(){themeFlip(b);};a.parentNode.insertBefore(b,a);themeSet(themeNow(),false);}
try{if(matchMedia){matchMedia("(prefers-color-scheme:dark)").addEventListener("change",function(e){var s="";try{s=localStorage.getItem("nd_theme")}catch(x){}if(!s)themeSet(e.matches?"dark":"light",false);});}}catch(e){}
function render(){var g=pgPre();_render();try{themeBtn()}catch(e){}try{pushNav()}catch(e){}try{pgPost(g)}catch(e){}}
function _render(){document.body.classList.remove("in-house");prevV=lastV;lastV=view;nav();crumbTail="";try{tnTrack({v:view,g:curG||curCat||""})}catch(e){}affOff=false;setTimeout(function(){try{affShow()}catch(e){}try{dnShow()}catch(e){}try{mstripPaint()}catch(e){}try{stripAd()}catch(e){}try{miniSync()}catch(e){}try{flPost();flBell()}catch(e){}try{forumBox()}catch(e){}try{crumbs()}catch(e){}},0);var m=$("main");
 if(view==="home")return home(m);if(view==="group")return group(m);if(view==="regs"||view==="steps"){if(view==="regs")regs(m);else steps(m);return segVB(m);}if(view==="doan")return doan(m);if(view==="calc")return calcView(m);if(view==="cat")return catView(m);if(view==="acc")return acctView(m);if(view==="admin")return adminView(m);if(view==="forum")return forumView(m);if(view==="khao-sat")return survey(m);if(view==="thuc-nghiem")return tnView(m);if(view==="tools")return tools(m);if(view==="about")return about(m);
 if(view==="contrib")return contrib(m);if(view==="review")return review(m);if(view==="mine")return mine(m);
}
function searchBox(val,ph){return '<div class="search"><input id="q" value="'+esc(val||"")+'" placeholder="'+esc(ph)+'"><button class="btn p" id="go">Tìm kiếm</button></div>';}
function bindSearch(){$("go").onclick=showSearch;$("q").onkeydown=function(e){if(e.key==="Enter")showSearch();};}
function home(m){
 var E=allEntries(),mx=Math.max.apply(null,D.groups.map(function(g){return E.filter(function(e){return e.g===g.id}).length}))||1;
 var h='<p class="upd upd-top">Dữ liệu cập nhật lần gần nhất: '+esc(updStamp()||updTxt||"đang cập nhật")+' · '+D.regs.length+' văn bản, '+(D.res||[]).length+' tài nguyên</p>'+adBox()+'<div class="hero"><h1 class="h1x">Tra cứu tài nguyên số <span class="hl">chuyên ngành kiến trúc</span></h1><div class="notice nt-s"><i>!</i><div>Công cụ tra cứu ứng dụng thông qua metadata (tổng hợp dữ liệu) và AI agent do nhà sáng lập tạo nên – hãy đối chiếu văn bản gốc.</div></div>'+'<div class="sq2"><div class="sq-c"><span class="sq-l">Tìm kiếm tài liệu</span>'+searchBox("","Ví dụ: thoát nạn, QCVN 06…")+'</div><div class="sq-c sq-ai"><span class="sq-l">Hỏi Trợ lý AI</span><div class="search"><input id="aiq" placeholder="Hỏi bằng câu tự nhiên…" maxlength="300"><button class="btn p" id="aigo" type="button">Hỏi</button></div></div></div><div class="rs-cta"><a href="#/khao-sat">Tham gia khảo sát nhu cầu tra cứu (5 phút)</a><a href="#/thuc-nghiem">Thực nghiệm tra cứu</a></div><div id="appslot"></div></div>';
 var dts=[];(D.regs||[]).forEach(function(r){if(r.auto)dts.push(r.auto)});(D.res||[]).forEach(function(x){if(x.lv)dts.push(x.lv)});
 var upd=dts.map(function(x){var q=String(x).split("/");return q.length===3?q[2]+q[1]+q[0]:""}).sort().pop();
 var updTxt=upd?upd.slice(6,8)+"/"+upd.slice(4,6)+"/"+upd.slice(0,4):"";
 h+=catGrid().replace('class="cat-grid"','class="cat-grid cat-q"')+houseHTML()+restHTML()+lineHTML()+mqBox();
 h+='<p class="note" id="dbnote">'+esc(window.__dbnote||"")+'</p>';
 m.innerHTML=h;bindSearch();bindCatGrid(m);adStart(m);mqBind();houseBind();restBind();lineBind();appPaint();var aiAsk=function(){var q=($("aiq").value||"").trim();try{chatToggle(true)}catch(e){}if(q){$("aiq").value="";setTimeout(function(){try{chatSend(q)}catch(e){}},60);}};
 $("aigo").onclick=aiAsk;$("aiq").onkeydown=function(e){if(e.key==="Enter")aiAsk();};
}
var curSec="",secOf="";
var secKeep=false,prevV="",lastV="";
function secSync(key){if(!secKeep&&(prevV!==view||secOf!==key))curSec="";secOf=key;secKeep=false;}
function goSec(k){curSec=k;render();window.scrollTo(0,0);}
var GSEC=[["ly","Nguyên lý thiết kế","🧭","Nguyên tắc tổ chức không gian, công năng, hình khối"],["qt","Quy tắc & quy chuẩn","📏","Yêu cầu, chỉ tiêu trích từ QCVN, TCVN"],["sl","Các hình ảnh, số liệu tham khảo","🖼️","Hình ảnh, sơ đồ, số liệu kích thước tham khảo"],["gt","Giáo trình","📘","Giáo trình, sách học cho nhóm công trình này"],["da","Đồ án tham khảo","✏️","Đồ án sinh viên để tham khảo cách làm"],["vb","Văn bản – quy định pháp luật","📜","Luật, nghị định, QCVN, TCVN áp dụng cho nhóm"]];
function secTiles(T){return '<div class="sec-tiles">'+T.map(function(t){return '<button type="button" class="st-tile" data-sec="'+esc(t.k)+'"><span class="st-ic" aria-hidden="true">'+ico(t.ic)+'</span><span class="st-b"><b>'+esc(t.n)+'</b><small>'+esc(t.x||"")+'</small></span><i class="st-n">'+t.c+'</i><span class="st-go" aria-hidden="true">›</span></button>'}).join("")+'</div>';}
function secSwitch(T,cur){return '<div class="secnav sec-sw">'+T.map(function(t){return '<a href="#" data-sec="'+esc(t.k)+'"'+(t.k===cur?' class="on" aria-current="true"':'')+'>'+esc(t.n)+'<i>'+t.c+'</i></a>'}).join("")+'</div>';}
function bindSec(m,T){Array.prototype.forEach.call(m.querySelectorAll("[data-sec]"),function(b){b.onclick=function(e){e.preventDefault();var k=b.getAttribute("data-sec"),t=T&&T.filter(function(x){return x.k===k})[0];if(t&&t.go)return t.go();goSec(k);};});}
function group(m){
 var g=D.groups.filter(function(x){return x.id===curG})[0];if(!g){view="home";return render();}secSync(g.id);
 var E=allEntries().filter(function(e){return e.g===g.id});if(openEntry){var oe=E.filter(function(e){return e.id===openEntry})[0];if(oe)curSec=oe.k;}var _x=0,R=D.regs.filter(function(r){return r.g.indexOf(g.id)>=0||r.g.indexOf("all")>=0});var SO={hl:0,sap:1,thay:2,kt:3,dt:4,hh:5};R.sort(function(x,y){return (SO[x.st]||0)-(SO[y.st]||0)});
 var T=GSEC.map(function(k){return {k:k[0],n:k[1],ic:k[2],x:k[3],c:k[0]==="vb"?R.length:E.filter(function(e){return e.k===k[0]}).length};});
 var cur=T.filter(function(t){return t.k===curSec})[0];if(!cur)curSec="";
 var h='<div class="crumb"><button class="btn sm" id="back">← Thể loại công trình</button></div>';
 if(!cur){
  h+='<div class="hero2"><h2>'+esc(g.name)+'</h2><p class="mut" style="margin:6px 0 0">Tương ứng nhóm trong Neufert: '+esc(g.neufert)+'</p><div class="types">'+g.types.map(function(t){return '<span>'+esc(t)+'</span>'}).join("")+'</div></div>';
  h+='<p class="sec-lead">Chọn nội dung bạn cần xem:</p>'+secTiles(T);
 }else{
  h+='<div class="hero2 hero-sm"><p class="mut hs-up">'+esc(g.name)+'</p><h2><span class="h-ic">'+ico(cur.ic)+'</span>'+esc(cur.n)+'</h2></div>'+secSwitch(T,cur.k);
  var k=cur.k;
  if(k==="vb")h+=R.filter(function(r){return r.st!=="hh"&&r.st!=="kt"}).slice(0,24).map(regCard).join("")+'<div style="text-align:center;margin:12px 0"><button class="btn" id="allvb">Xem tất cả '+R.length+' văn bản của nhóm này (có bộ lọc) →</button></div>';
  else{var L=E.filter(function(e){return e.k===k});
   var emp=k==="gt"?'Chưa có giáo trình. Gửi ở tab "Đóng góp", chọn loại "Giáo trình".':k==="da"?'Chưa có đồ án. Sinh viên gửi ở tab "Đóng góp", chọn loại "Đồ án tham khảo".':k==="sl"?'Chưa có hình ảnh hoặc số liệu. Gửi ở tab "Đóng góp" (có thể kèm liên kết ảnh).':'Chưa có mục nào. Sinh viên gửi ở tab "Đóng góp".';
   h+=L.length?L.map(entryCard).join(""):'<div class="card empty">'+emp+'</div>';}
 }
 m.innerHTML=h;$("back").onclick=function(){curCat="the-loai";view="cat";render();window.scrollTo(0,0);};if($("allvb"))$("allvb").onclick=function(){gF=g.id;statusF=loaiF=cdF=yF=cqF="all";qF="";pageN=40;view="regs";render();window.scrollTo(0,0);};
 bindSec(m,T);
}
var curCat=null,openRes=null,contribCat=null;
var CK={"van-ban":"qt","sach":"gt","do-an":"da","thu-vien":"sl"};
/* ---------- Ô quảng cáo trang chủ (doanh nghiệp tài trợ chi phí vận hành) ----------
   data.json "ads": [{"ten":"Tên DN","img":"img/qc/x.jpg" hoặc "video":"img/qc/x.mp4","link":"https://…","het_han":"31/12/2026"}]
   Chưa có quảng cáo thật thì hiện các ô mời đặt quảng cáo. */
var adI=0,adTimer=null;
function adList(){var now=new Date(),L=(D.ads||[]).filter(function(a){if(!(a.img||a.video))return false;if(!a.het_han)return true;var p=String(a.het_han).split("/");return new Date(+p[2],+p[1]-1,+p[0],23,59)>=now;});
 return L.concat([
  {house:1,cls:"ad-h1",t:"Đặt quảng cáo trên Niu Phớt Diệt Nôm",x:"Tiếp cận đúng sinh viên kiến trúc, giảng viên và kiến trúc sư đang tra cứu quy chuẩn, vật liệu, công nghệ mỗi ngày.",cta:"Liên hệ: 0935 6666 00 →"},
  {house:1,cls:"ad-h2",t:"Giáo trình & sách chuyên ngành",x:"Đưa sách, giáo trình của nhà xuất bản đến đúng người học và người hành nghề, gắn ngay với danh mục Sách – bài báo.",cta:"Liên hệ: 0935 6666 00 →"},
  {house:1,cls:"ad-h3",t:"Giáo sư · Nhà nghiên cứu",x:"Giới thiệu công trình, bài báo, hội thảo và khóa học của quý thầy cô đến sinh viên và đồng nghiệp trong ngành.",cta:"Liên hệ: 0935 6666 00 →"},
  {house:1,cls:"ad-h4",t:"Kiến trúc sư · Văn phòng thiết kế",x:"Giới thiệu hồ sơ năng lực, dự án tiêu biểu tại mục Giảng viên – chuyên gia – tác giả.",cta:"Liên hệ: 0935 6666 00 →"},
  {house:1,cls:"ad-h5",t:"Vật liệu · Nội thất · Thiết bị",x:"Đưa sản phẩm đến đúng danh mục Vật liệu và Công nghệ, nơi kiến trúc sư tra cứu trước khi chọn.",cta:"Liên hệ: 0935 6666 00 →"},
  {house:1,cls:"ad-h6",t:"Phần mềm · BIM · Đào tạo",x:"Khóa học, phần mềm thiết kế và công cụ BIM cho sinh viên và kiến trúc sư.",cta:"Liên hệ: 0935 6666 00 →"},
  {house:1,cls:"ad-h3",logo:"img/noron-group.png",t:"Noron Group",x:"Academy · Architecture · Store – đơn vị phát triển và vận hành Niu Phớt Diệt Nôm.",cta:"Tìm hiểu →"}]);}
function adPhone(){var q=((D&&D.about)||{}).quangcao||"",m=q.match(/0[\d\s.]{8,14}\d/);return m?m[0].trim():"0935 6666 00";}
function adBox(L,x){L=L||adList();
 return '<div class="hbn'+(x?" hbn-s":"")+'" id="hbn" aria-roledescription="carousel" aria-label="Quảng cáo"><span class="hbn-tag">Liên hệ quảng cáo '+esc(adPhone())+'</span><div class="hbn-track">'+L.map(function(a,i){
  var inner=a.ve?elevHTML():a.house?'<div class="hbn-house '+a.cls+'">'+(a.logo?'<img src="'+esc(a.logo)+'" alt="">':'')+'<div><b>'+esc(a.t)+'</b><span>'+esc(a.x)+'</span><i>'+esc(a.cta)+'</i></div></div>'
   :a.video?'<video src="'+esc(a.video)+'" muted loop playsinline preload="metadata"'+(a.img?' poster="'+esc(a.img)+'"':'')+'></video>':'<img src="'+esc(a.img)+'" alt="'+esc(a.ten||"Quảng cáo")+'" loading="'+(i?"lazy":"eager")+'">';
  var intl=/^#\//.test(a.link||""),href=a.house?"#/about":(intl||/^https:\/\//.test(a.link||"")?a.link:"#");
  return '<a class="hbn-slide'+(i===adI%L.length?' on':'')+'" href="'+esc(href)+'"'+(a.house?' data-house="1"':intl?' data-intl="1"':' target="_blank" rel="sponsored noopener"')+' data-i="'+i+'" data-mt="'+esc(a.mini||a.ten||a.t||"")+'" data-lg="'+esc(a.logo||(a.house?"":a.img)||"")+'">'+inner+'</a>';}).join("")+'</div>'
  +(L.length>1?'<div class="hbn-dots">'+L.map(function(a,i){return '<button aria-label="Quảng cáo '+(i+1)+'" data-i="'+i+'"'+(i===adI%L.length?' class="on"':'')+'></button>'}).join("")+'</div>':'')+'</div>';}
function adStart(m){var box=$("hbn");if(!box)return;adSee();var S=box.querySelectorAll(".hbn-slide"),Dt=box.querySelectorAll(".hbn-dots button"),n=S.length;clearInterval(adTimer);
 var show=function(k){adI=(k+n)%n;Array.prototype.forEach.call(S,function(s,i){s.classList.toggle("on",i===adI);var v=s.querySelector("video");if(v){if(i===adI){try{v.play()}catch(e){}}else v.pause();}});Array.prototype.forEach.call(Dt,function(d,i){d.classList.toggle("on",i===adI)});elevPlay(S[adI].querySelector(".hbn-ve"));};
 show(adI);if(!RM)box.addEventListener("mousemove",function(e){var r=box.getBoundingClientRect();box.style.setProperty("--px",((e.clientX-r.left)/r.width*2-1).toFixed(2))});if(n<2)return;
 /* ảnh đứng 2 giây, riêng mặt đứng tự vẽ đứng 7 giây cho kịp vẽ xong */
 var go=function(){clearInterval(adTimer);adTimer=setTimeout(function(){if(!document.body.contains(box))return;show(adI+1);go();},S[adI].querySelector(".hbn-ve")?7000+Math.max(0,(window.__introEnd||0)-performance.now()):2000)};go();
 box.onmouseenter=function(){clearInterval(adTimer)};box.onmouseleave=go;
 Array.prototype.forEach.call(Dt,function(d){d.onclick=function(e){e.preventDefault();show(+d.getAttribute("data-i"))};});
 var x0=null;box.addEventListener("touchstart",function(e){x0=e.touches[0].clientX;clearInterval(adTimer)},{passive:true});
 box.addEventListener("touchend",function(e){if(x0==null)return;var dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>40){show(adI+(dx<0?1:-1));box.dataset.sw="1";setTimeout(function(){box.dataset.sw=""},300);}x0=null;go();});
 Array.prototype.forEach.call(S,function(a){a.addEventListener("click",function(e){if(box.dataset.sw){e.preventDefault();return;}if(a.getAttribute("data-intl")){e.preventDefault();try{location.hash=a.getAttribute("href").replace(/^#/,"");navApply(navFromHash(),0);window.scrollTo(0,0);}catch(_){}return;}if(a.getAttribute("data-house")){e.preventDefault();view="about";render();setTimeout(function(){var t=$("ab-qc");if(t)t.scrollIntoView({behavior:"smooth"})},60);}});});}

/* ---------- 11 danh mục cấp 1 (mô hình tổ chức tài nguyên) ---------- */
var VS={"xt":["Đã xác thực","b-ok"],"cho":["Chờ đối chiếu","b-cho"],"robot":["Robot đề xuất","b-cho"]};
function resAll(){return D.res||[];}
function resById(id){return resAll().filter(function(x){return x.id===id})[0];}
function catById(id){return (D.cats||[]).filter(function(c){return c.id===id})[0];}
function catCount(c){var R=resAll().filter(function(x){return x.cat===c.id}).length,E=allEntries();
 if(c.id==="the-loai")return E.filter(function(e){return e.k!=="gt"&&e.k!=="da"}).length;
 if(c.id==="van-ban")return D.regs.length;if(c.id==="sach")return E.filter(function(e){return e.k==="gt"}).length+R+(D.aff||[]).filter(function(a){return a.loai==="Sách"}).length;
 if(c.id==="do-an")return E.filter(function(e){return e.k==="da"}).length;
 if(c.id==="quy-hoach")return R+E.filter(function(e){return e.g==="ha-tang"||e.g==="ngoai-that"}).length;return R;}
function catGrid(){var C=D.cats||[];if(!C.length)return "";
 return '<div class="sec-h"><h3>11 danh mục tra cứu</h3><span>'+C.length+' danh mục</span></div><div class="cat-grid">'+C.map(function(c){var n=catCount(c);
  return '<button class="cat-c'+(n?'':' empty')+'" data-c="'+esc(c.id)+'"><span class="cat-ic">'+ico(c.ic)+'</span><span class="cat-tx"><small>'+c.n+'</small><b>'+esc(c.t)+'</b><span>'+esc(c.x)+'</span></span><i>'+(n||"Mời đóng góp")+'</i></button>'}).join("")+'</div>';}
function groupGrid(){var E=allEntries(),mx=Math.max.apply(null,D.groups.map(function(g){return E.filter(function(e){return e.g===g.id}).length}))||1,h='<div class="grid">';
 D.groups.forEach(function(g){var n=E.filter(function(e){return e.g===g.id}).length,r=D.regs.filter(function(x){return x.g.indexOf(g.id)>=0}).length;
  h+='<button class="gc" data-g="'+esc(g.id)+'"><span class="mono">'+esc(g.icon)+'</span><b>'+esc(g.name)+'</b><small>'+n+' mục · '+r+' quy chuẩn</small><span class="meter"><i style="width:'+Math.round(n/mx*100)+'%"></i></span></button>';});
 return h+'</div><p class="note">Thanh dưới mỗi nhóm là độ phủ nội dung tương đối.</p>';}
function openCat(id){
 if(id==="van-ban"){statusF=loaiF=cdF=gF=yF=cqF=vfF="all";qF="";pageN=40;view="regs";}else if(id==="do-an"){view="doan";}else{curCat=id;view="cat";}
 render();window.scrollTo(0,0);}
function bindCatGrid(m){Array.prototype.forEach.call(m.querySelectorAll(".cat-c"),function(b){b.onclick=function(){openCat(b.getAttribute("data-c"))};});}
function resCard(x){var c=catById(x.cat)||{},v=VS[x.vs]||VS.cho;
 var meta=[["Loại tài nguyên",x.rt],["Tác giả / chủ thể",x.au],["Năm / thời kỳ",x.y||x.era],["Địa điểm",x.loc],["Loại hình công trình",(x.g||[]).map(gname).join(", ")],["Vật liệu",x.mat],["Công nghệ",x.tech],["Từ khóa",(x.kw||[]).join(", ")],["Nguồn",x.src],["Quyền sử dụng",x.rights],["Kiểm chứng gần nhất",x.lv],["Trạng thái",v[0]],["Mã định danh",x.id]].filter(function(r){return r[1]});
 var rel=(x.rel||[]).map(resById).filter(Boolean),R=(x.rf||[]).map(regById).filter(Boolean),B=(x.bk||[]).map(entById).filter(Boolean);
 var relH=(R.length||B.length?relLinks({rf:x.rf,bk:x.bk}):'')+(rel.length?'<div class="rel"><div><span>Tài nguyên liên quan</span>'+rel.map(function(r){return '<a href="#" data-k="x" data-i="'+esc(r.id)+'">'+esc((catById(r.cat)||{}).ic||"")+' '+esc(r.t)+'</a>'}).join("")+'</div></div>':'');
 var more='<details class="ly-more"'+(openRes===x.id?' open':'')+'><summary><span class="lm-o">Xem chi tiết & siêu dữ liệu</span><span class="lm-c">Thu gọn</span></summary><div class="ly-d">'+(x.d?fmtD(x.d):'')+'<table class="meta">'+meta.map(function(r){return '<tr><th>'+esc(r[0])+'</th><td>'+esc(r[1])+'</td></tr>'}).join("")+'</table></div>'+relH+'</details>';
 return '<div class="card entry res lay'+(openRes===x.id?' open':'')+'" id="rs-'+esc(x.id)+'"><h4>'+esc(x.t)+'</h4><div class="badges">'+(x.rt?bd("",x.rt,1):"")+(x.y||x.era?bd("",x.y||x.era,1):"")+bd(v[1],v[0])+'</div><p class="lay-sum">'+esc(x.x)+'</p><div class="lay-more">'+more
  +'<div class="src">'+esc((c.ic||"")+" "+(c.t||""))+' · Nguồn: '+esc(x.src||"chưa ghi")+(x.url&&/^https:\/\//.test(x.url)?' · <a href="'+esc(x.url)+'" target="_blank" rel="noopener">Mở nguồn ↗</a>':'')+'</div></div><button class="lay-tog" type="button" aria-expanded="false"><span class="lt-o">Xem chi tiết</span><span class="lt-c">Thu gọn</span></button></div>';}
var resQ="",resG="all",resT="all";
var RTI={"Hồ sơ cá nhân":"👤","Tác giả":"✍️","Giải pháp kỹ thuật":"🔧","Công trình":"🏛️","Khuynh hướng":"🧭","Phong cách":"🎨","Trào lưu":"🌊","Bản đồ – dữ liệu địa lý":"🗺️","Hướng dẫn":"📋","Bài báo":"📰","Tạp chí":"📚","Bộ sưu tập ảnh":"🖼️","Vật liệu":"🧱"};
function catLinkTiles(c,E){var go=function(f){return function(){f();render();window.scrollTo(0,0);};},R=[];
 if(c.id==="sach"){R.push({k:"_gt",n:"Giáo trình & sách chuyên ngành",ic:"📘",x:"Giáo trình theo từng nhóm công trình",c:E.filter(function(e){return e.k==="gt"}).length,go:go(function(){view="tools";toolCat="__gt";})});
  R.push({k:"_shop",n:"Sách kiến trúc (gian hàng)",ic:"🛒",x:"Sách tham khảo có bán trên gian hàng",c:(D.aff||[]).filter(function(a){return a.loai==="Sách"}).length,go:go(function(){view="tools";toolCat="Sách";})});}
 if(c.id==="quy-hoach"){R.push({k:"_ht",n:"Quy hoạch & hạ tầng kỹ thuật",ic:"🗺️",x:"Nhóm công trình hạ tầng",c:"›",go:go(function(){curG="ha-tang";view="group";})});
  R.push({k:"_nt",n:"Ngoại thất & cảnh quan",ic:"🌳",x:"Nhóm công trình cảnh quan",c:"›",go:go(function(){curG="ngoai-that";view="group";})});
  R.push({k:"_vb",n:"Văn bản quy hoạch – đô thị",ic:"📜",x:"Luật, quy chuẩn về quy hoạch",c:D.regs.filter(function(r){return r.cd==="quy-hoach"}).length,go:go(function(){statusF=loaiF=gF=yF=cqF=vfF="all";qF="";cdF="quy-hoach";pageN=40;view="regs";})});}
 if(c.id==="cong-nghe")R.push({k:"_calc",n:"Công cụ tính & mô phỏng",ic:"🧮",x:"Cầu thang, ram dốc, quay xe, mật độ, chiếu sáng",c:5,go:go(function(){view="calc";})});
 return R;}
function catView(m){var c=catById(curCat);if(!c){view="home";return render();}
 if(c.id==="van-ban"){view="regs";statusF=loaiF=cdF=gF=yF=cqF=vfF="all";qF="";pageN=40;return render();}
 if(c.id==="do-an"){view="doan";return render();}
 var L=resAll().filter(function(x){return x.cat===c.id}),E=allEntries(),extra="";
 if(c.id==="the-loai")extra=groupGrid();
 if(c.id==="sach"){var nb=E.filter(function(e){return e.k==="gt"}).length,ns=(D.aff||[]).filter(function(a){return a.loai==="Sách"}).length;
  extra='<div class="cat-links"><a href="#" data-go="gt">Giáo trình & sách chuyên ngành <i>'+nb+'</i></a><a href="#" data-go="shop">Sách kiến trúc (gian hàng) <i>'+ns+'</i></a></div>';}
 if(c.id==="quy-hoach")extra='<div class="cat-links"><a href="#" data-go="g:ha-tang">Quy hoạch & hạ tầng kỹ thuật</a><a href="#" data-go="g:ngoai-that">Ngoại thất & cảnh quan</a><a href="#" data-go="vb:quy-hoach">Văn bản quy hoạch – đô thị <i>'+D.regs.filter(function(r){return r.cd==="quy-hoach"}).length+'</i></a></div>';
 if(c.id==="cong-nghe")extra='<div class="cat-links"><a href="#" data-go="calc">Công cụ tính & mô phỏng: cầu thang, ram dốc, bán kính quay xe, mật độ xây dựng, chiếu sáng <i>5</i></a></div>';
 if(c.id==="thu-vien"){var ns2=E.filter(function(e){return e.k==="sl"}).length;if(ns2)extra='<div class="cat-links"><a href="#" data-go="sl">Hình ảnh, số liệu trong các nhóm công trình <i>'+ns2+'</i></a></div>';}
 extra='<div class="ct-contrib"><div><b>Có tài liệu cho danh mục này?</b><span>Gửi giáo trình, công trình, hình ảnh hoặc số liệu. Bài được duyệt trước khi đăng, và tên bạn sẽ ghi trong mục đóng góp.</span></div><button class="btn p" id="ctc">+ Đóng góp cho danh mục này</button></div>'+extra;
 var T=[];L.forEach(function(x){if(x.rt&&T.indexOf(x.rt)<0)T.push(x.rt)});
 /* Hệ thống hóa: danh mục có từ 2 nhóm nội dung trở lên thì hiện các ô nhóm trước, bấm vào mới ra chi tiết */
 var TT=c.id==="the-loai"?[]:T.map(function(rt){return {k:rt,n:rt,ic:RTI[rt]||"📁",x:"",c:L.filter(function(x){return x.rt===rt}).length};}).concat(catLinkTiles(c,E)),tiles=TT.length>=2,secT=null;
 if(!tiles)curSec="";
 if(tiles){secSync(c.id);if(openRes){var orr=L.filter(function(x){return x.id===openRes})[0];if(orr&&orr.rt)curSec=orr.rt;}secT=TT.filter(function(t){return t.k===curSec&&!t.go})[0];if(!secT)curSec="";resT=secT?secT.k:"all";}
 if(tiles&&!secT){var ho='<div class="crumb"><button class="btn sm" id="back">← 11 danh mục</button></div><div class="hero2"><h2><span class="h-ic">'+ico(c.ic)+'</span>'+c.n+' · '+esc(c.t)+'</h2><p class="mut" style="margin:6px 0 0">'+esc(c.x)+'</p></div><p class="sec-lead">Chọn nội dung bạn cần xem:</p>'+secTiles(TT)
   +'<div class="ct-contrib"><div><b>Có tài liệu cho danh mục này?</b><span>Gửi giáo trình, công trình, hình ảnh hoặc số liệu. Bài được duyệt trước khi đăng, và tên bạn sẽ ghi trong mục đóng góp.</span></div><button class="btn p" id="ctc">+ Đóng góp cho danh mục này</button></div>'+communityBlock(c);
  m.innerHTML=ho;communityLoad(c);bindSec(m,TT);$("ctc").onclick=function(){contribCat=c.id;view="contrib";render();window.scrollTo(0,0);};$("back").onclick=function(){view="home";render();setTimeout(function(){var g=document.querySelector(".cat-grid");if(g)g.scrollIntoView({block:"start"})},30);};return;}
 if(secT)extra="";
 var GG={};L.forEach(function(x){(x.g||[]).forEach(function(g){GG[g]=1})});
 var t=nrm(resQ),F=L.filter(function(x){return (resG==="all"||(x.g||[]).indexOf(resG)>=0)&&(resT==="all"||x.rt===resT)&&(!t||t.split(/\s+/).every(function(w){return nrm([x.t,x.x,x.d,x.au,x.loc,x.mat,x.tech,(x.kw||[]).join(" ")].join(" ")).indexOf(w)>=0}))});
 var h='<div class="crumb"><button class="btn sm" id="back">← 11 danh mục</button></div>'+(secT?'<div class="hero2 hero-sm"><p class="mut hs-up">'+c.n+' · '+esc(c.t)+'</p><h2><span class="h-ic">'+ico(secT.ic)+'</span>'+esc(secT.n)+'</h2></div>'+secSwitch(TT,secT.k):'<div class="hero2"><h2><span class="h-ic">'+ico(c.ic)+'</span>'+c.n+' · '+esc(c.t)+'</h2><p class="mut" style="margin:6px 0 0">'+esc(c.x)+'</p></div>'+extra);
 if(L.length){h+='<div class="fbox"><input id="rsq" placeholder="Tìm trong danh mục (tên, tác giả, vật liệu, từ khóa…)" value="'+esc(resQ)+'"><div class="fgrid">'
  +'<label class="flt"><span>Loại hình công trình</span><select id="rsg"><option value="all">Tất cả</option>'+D.groups.filter(function(g){return GG[g.id]}).map(function(g){return '<option value="'+g.id+'"'+(resG===g.id?' selected':'')+'>'+esc(g.name)+'</option>'}).join("")+'</select></label>'
  +(T.length>1&&!secT?'<label class="flt"><span>Loại tài nguyên</span><select id="rst"><option value="all">Tất cả</option>'+T.map(function(x){return '<option'+(resT===x?' selected':'')+'>'+esc(x)+'</option>'}).join("")+'</select></label>':'')
  +'</div><div class="fbar"><b>'+F.length+'</b> / '+L.length+' tài nguyên · trạng thái "Chờ đối chiếu" là nội dung tổng hợp từ nguồn công khai, chưa có chuyên gia xác thực</div></div>'+F.map(resCard).join("");}
 else if(c.id!=="the-loai")h+='<div class="card empty"><b>Danh mục đang được xây dựng.</b><br>'+(c.id==="chuyen-gia"?'Giảng viên, kiến trúc sư muốn có hồ sơ':'Bạn có tài nguyên phù hợp')+'? Gửi ở tab "Đóng góp" – nội dung được kiểm chứng trước khi đăng.</div>';
 if(!secT)h+=communityBlock(c);
 m.innerHTML=h;if(!secT)communityLoad(c);if(secT)bindSec(m,TT);if($("ctc"))$("ctc").onclick=function(){contribCat=c.id;view="contrib";render();window.scrollTo(0,0);};$("back").onclick=function(){view="home";render();setTimeout(function(){var g=document.querySelector(".cat-grid");if(g)g.scrollIntoView({block:"start"})},30);};
 var tm;if($("rsq"))$("rsq").oninput=function(){var v=this.value,p=this.selectionStart;clearTimeout(tm);tm=setTimeout(function(){resQ=v;render();var e=$("rsq");if(e){e.focus();e.setSelectionRange(p,p);}},250);};
 if($("rsg"))$("rsg").onchange=function(){resG=this.value;render();};if($("rst"))$("rst").onchange=function(){resT=this.value;render();};
 Array.prototype.forEach.call(m.querySelectorAll(".gc"),function(b){b.onclick=function(){curG=b.getAttribute("data-g");view="group";render();window.scrollTo(0,0);};});
 Array.prototype.forEach.call(m.querySelectorAll(".cat-links a"),function(a){a.onclick=function(e){e.preventDefault();var g=a.getAttribute("data-go");
  if(g==="calc"){view="calc";}else if(g==="gt"){view="tools";toolCat="__gt";}else if(g==="shop"){view="tools";toolCat="Sách";}else if(g.indexOf("g:")===0){curG=g.slice(2);view="group";}
  else if(g.indexOf("vb:")===0){statusF=loaiF=gF=yF=cqF=vfF="all";qF="";cdF=g.slice(3);pageN=40;view="regs";}else if(g==="sl"){view="home";}
  render();window.scrollTo(0,0);};});
 if(openRes){var el=$("rs-"+openRes);openRes=null;if(el)setTimeout(function(){el.scrollIntoView({behavior:"smooth",block:"start"});el.classList.add("flash")},60);}}
/* ---------- Công cụ tính & mô phỏng (thuộc danh mục 5 – Công nghệ và giải pháp kỹ thuật) ---------- */
var calcTab="stair";
var CALCS=[["stair","🪜","Cầu thang"],["ramp","♿","Ram dốc"],["turn","🚗","Bán kính quay xe"],["dens","📐","Mật độ & hệ số sử dụng đất"],["light","☀️","Chiếu sáng tự nhiên"]];
function cNum(id,def){var e=$(id),v=e?parseFloat(String(e.value).replace(",",".")):NaN;return isNaN(v)?def:v;}
function cIn(id,lab,val,unit,step){return '<label class="cc-f"><span>'+lab+'</span><div><input id="'+id+'" type="number" inputmode="decimal" step="'+(step||"any")+'" value="'+val+'"><i>'+unit+'</i></div></label>';}
function calcView(m){
 var h='<div class="crumb"><button class="btn sm" id="back">← Công nghệ và giải pháp kỹ thuật</button></div><div class="hero2"><h2>Công cụ tính & mô phỏng</h2><p class="mut" style="margin:6px 0 0">Tính nhanh các kích thước hay gặp khi thiết kế, kèm hình vẽ minh họa. Kết quả mang tính <b>tham khảo</b>; số liệu bắt buộc phải đối chiếu quy chuẩn hiện hành (QCVN 06, QCVN 10, TCVN…) và bản thẩm định.</p></div>';
 h+='<div class="cc-tabs">'+CALCS.map(function(c){return '<button data-t="'+c[0]+'" class="'+(calcTab===c[0]?"on":"")+'">'+ico(c[1])+c[2]+'</button>'}).join("")+'</div><div class="card cc-box" id="ccbox"></div>';
 m.innerHTML=h;
 $("back").onclick=function(){curCat="cong-nghe";view="cat";render();window.scrollTo(0,0);};
 Array.prototype.forEach.call(m.querySelectorAll(".cc-tabs button"),function(b){b.onclick=function(){calcTab=b.getAttribute("data-t");calcView(m);};});
 calcPaint();}
function calcPaint(){var b=$("ccbox");if(!b)return;var t=calcTab,h="",run=null;
 if(t==="stair"){h='<p class="mut">Nhập chiều cao giữa hai sàn và chiều cao bậc mong muốn; công cụ chia số bậc đều và tính bề rộng mặt bậc theo công thức kinh nghiệm <b>2h + b ≈ 630 mm</b> (Blondel).</p><div class="cc-g">'+cIn("c1","Chiều cao tầng (giữa hai sàn)",3600,"mm",10)+cIn("c2","Chiều cao bậc mong muốn",165,"mm",1)+cIn("c3","Bề rộng vế thang",1200,"mm",10)+'</div><div id="cres" class="cc-res"></div><div id="cdraw"></div>';
  run=function(){var H=cNum("c1",3600),h0=cNum("c2",165),W=cNum("c3",1200);if(H<=0||h0<=0){$("cres").innerHTML='<span class="mut">Nhập số lớn hơn 0.</span>';$("cdraw").innerHTML="";return;}
   var n=Math.max(2,Math.round(H/h0)),h=H/n,bb=630-2*h,steps=n-1,L=steps*bb,ang=Math.atan(h/bb)*180/Math.PI,ok=bb>=250&&bb<=320;
   $("cres").innerHTML='<div><b>'+n+'</b> bậc · cao mỗi bậc <b>'+h.toFixed(1)+' mm</b></div><div>Mặt bậc <b>'+bb.toFixed(0)+' mm</b> · chiều dài vế thang (hình chiếu) <b>'+(L/1000).toFixed(2)+' m</b></div><div>Góc dốc ≈ <b>'+ang.toFixed(1)+'°</b>'+(ok?' · <span class="cc-ok">hợp lý theo công thức kinh nghiệm</span>':' · <span class="cc-warn">mặt bậc ngoài khoảng 250–320 mm, nên thử chiều cao bậc khác</span>')+'</div><div class="mut" style="font-size:12.5px">Kích thước tối thiểu bắt buộc (bề rộng vế, chiều cao bậc tối đa…) tra theo QCVN 06 và TCVN về nhà ở / nhà công cộng.</div>';
   var sc=Math.min(520/Math.max(L,1),300/Math.max(H,1)),w=L*sc+40,hh=H*sc+30,pts="20,"+(hh-10);for(var i=0;i<n;i++){pts+=" "+(20+i*bb*sc)+","+(hh-10-i*h*sc)+" "+(20+(i+1)*bb*sc)+","+(hh-10-i*h*sc);}
   $("cdraw").innerHTML='<svg viewBox="0 0 '+w+' '+hh+'" class="cc-svg" role="img" aria-label="Mặt cắt cầu thang"><polyline points="'+pts+' '+(20+n*bb*sc)+',20" fill="none" stroke="currentColor" stroke-width="2"/><line x1="10" y1="'+(hh-10)+'" x2="'+w+'" y2="'+(hh-10)+'" stroke="currentColor" stroke-opacity=".35" stroke-dasharray="4"/></svg>';};}
 else if(t==="ramp"){h='<p class="mut">Tính chiều dài ram theo độ dốc. Độ dốc 1:12 (≈ 8,3%) thường được dùng làm mức tham khảo cho lối đi cho người dùng xe lăn; <b>độ dốc bắt buộc phải tra QCVN 10 (công trình tiếp cận người khuyết tật)</b>.</p><div class="cc-g">'+cIn("c1","Chênh cao cần vượt",600,"mm",10)+'<label class="cc-f"><span>Độ dốc (1 : n)</span><div><select id="c2"><option value="8">1 : 8 (dốc, chỉ ram ngắn)</option><option value="10">1 : 10</option><option value="12" selected>1 : 12</option><option value="15">1 : 15</option><option value="20">1 : 20</option></select></div></label>'+cIn("c3","Bề rộng ram",1200,"mm",10)+'</div><div id="cres" class="cc-res"></div><div id="cdraw"></div>';
  run=function(){var H=cNum("c1",600),n=cNum("c2",12),W=cNum("c3",1200),L=H*n,pct=100/n,ang=Math.atan(1/n)*180/Math.PI;
   $("cres").innerHTML='<div>Chiều dài ram (hình chiếu ngang) <b>'+(L/1000).toFixed(2)+' m</b></div><div>Độ dốc <b>'+pct.toFixed(1)+'%</b> · góc <b>'+ang.toFixed(1)+'°</b></div>'+(H>760?'<div class="cc-warn">Chênh cao lớn: thường phải chia ram thành nhiều đoạn có chiếu nghỉ.</div>':'')+'<div class="mut" style="font-size:12.5px">Ram dài thêm chiếu nghỉ, tay vịn và gờ chắn: xem QCVN 10.</div>';
   var sc=Math.min(520/Math.max(L,1),200/Math.max(H,1)),w=L*sc+40,hh=H*sc+30;
   $("cdraw").innerHTML='<svg viewBox="0 0 '+w+' '+hh+'" class="cc-svg" role="img" aria-label="Mặt cắt ram dốc"><polygon points="20,'+(hh-10)+' '+(20+L*sc)+','+(hh-10)+' '+(20+L*sc)+','+(hh-10-H*sc)+'" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-width="2"/></svg>';};}
 else if(t==="turn"){h='<p class="mut">Mô hình đơn giản (xe đánh lái đều, không trượt). Nhập thông số xe từ catalogue của xe cần thiết kế bãi đỗ / lối vào.</p><div class="cc-g">'+cIn("c1","Chiều dài cơ sở (trục trước – trục sau)",2.7,"m",0.01)+cIn("c2","Góc đánh lái tối đa bánh trước ngoài",35,"độ",0.5)+cIn("c3","Khoảng cách hai bánh (vệt bánh)",1.6,"m",0.01)+cIn("c4","Bề rộng thân xe",1.85,"m",0.01)+'</div><div id="cres" class="cc-res"></div><div id="cdraw"></div>';
  run=function(){var L=cNum("c1",2.7),d=cNum("c2",35),T=cNum("c3",1.6),Wd=cNum("c4",1.85);if(L<=0||d<=0||d>=89){$("cres").innerHTML='<span class="mut">Nhập chiều dài cơ sở &gt; 0 và góc từ 1 đến 88 độ.</span>';$("cdraw").innerHTML="";return;}
   var r=d*Math.PI/180,Rc=L/Math.tan(r),Rin=Math.max(Rc-T/2,0),Rout=Math.sqrt(Math.pow(Rc+T/2,2)+L*L),Rbody=Math.sqrt(Math.pow(Rc+Wd/2,2)+L*L);
   $("cres").innerHTML='<div>Bán kính quay bánh trước phía ngoài ≈ <b>'+Rout.toFixed(2)+' m</b></div><div>Bán kính quay bánh sau phía trong ≈ <b>'+Rin.toFixed(2)+' m</b></div><div>Đường kính vòng quay (ước lượng thân xe) ≈ <b>'+(2*Rbody).toFixed(1)+' m</b></div><div class="mut" style="font-size:12.5px">Chưa tính phần đầu xe nhô ra. Số liệu thật tra catalogue xe; với bãi đỗ xe nên có hệ số an toàn.</div>';
   var sc=130/Math.max(Rbody,1),cx=150,cy=150;
   $("cdraw").innerHTML='<svg viewBox="0 0 300 300" class="cc-svg cc-sq" role="img" aria-label="Vòng quay xe nhìn từ trên"><circle cx="'+cx+'" cy="'+cy+'" r="'+(Rbody*sc)+'" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-width="2"/><circle cx="'+cx+'" cy="'+cy+'" r="'+(Math.max(Rin-0.1,0)*sc)+'" fill="var(--surface)" stroke="currentColor" stroke-dasharray="4"/><circle cx="'+cx+'" cy="'+cy+'" r="3" fill="currentColor"/></svg>';};}
 else if(t==="dens"){h='<p class="mut">Từ ba số của đồ án, tính <b>mật độ xây dựng</b> và <b>hệ số sử dụng đất</b> để đối chiếu với chỉ tiêu quy hoạch của khu đất.</p><div class="cc-g">'+cIn("c1","Diện tích lô đất",300,"m²",1)+cIn("c2","Diện tích chiếm đất của công trình (tầng 1)",180,"m²",1)+cIn("c3","Tổng diện tích sàn (các tầng, không tính phần không tính vào HSSDĐ)",720,"m²",1)+'</div><div id="cres" class="cc-res"></div>';
  run=function(){var A=cNum("c1",0),B=cNum("c2",0),C=cNum("c3",0);if(A<=0){$("cres").innerHTML='<span class="mut">Nhập diện tích lô đất lớn hơn 0.</span>';return;}
   $("cres").innerHTML='<div>Mật độ xây dựng = <b>'+(B/A*100).toFixed(1)+'%</b></div><div>Hệ số sử dụng đất = <b>'+(C/A).toFixed(2)+' lần</b></div><div>Số tầng trung bình ≈ <b>'+(B>0?(C/B).toFixed(1):"–")+'</b></div>'+(B>A?'<div class="cc-warn">Diện tích chiếm đất lớn hơn diện tích lô đất, hãy kiểm tra lại số liệu.</div>':'')+'<div class="mut" style="font-size:12.5px">Chỉ tiêu cho phép của từng khu đất ghi trong chứng chỉ quy hoạch / quy hoạch chi tiết; quy định chung tra QCVN 01.</div>';};}
 else {h='<p class="mut">Kiểm tra nhanh tỉ lệ diện tích cửa lấy sáng so với diện tích sàn của phòng.</p><div class="cc-g">'+cIn("c1","Diện tích sàn phòng",20,"m²",0.1)+cIn("c2","Tổng diện tích cửa lấy sáng (kính)",4,"m²",0.1)+'</div><div id="cres" class="cc-res"></div>';
  run=function(){var F=cNum("c1",0),G=cNum("c2",0);if(F<=0){$("cres").innerHTML='<span class="mut">Nhập diện tích sàn lớn hơn 0.</span>';return;}var r=G/F,msg=r<0.1?'<span class="cc-warn">Khá thấp: phòng có thể tối, nên tăng diện tích cửa hoặc thêm giếng trời.</span>':r<=0.25?'<span class="cc-ok">Trong khoảng thường dùng cho phòng ở, làm việc.</span>':'<span class="cc-warn">Khá cao: cần xem xét chống nóng và chói.</span>';
   $("cres").innerHTML='<div>Tỉ lệ cửa / sàn = <b>'+(r*100).toFixed(1)+'%</b> (≈ 1/'+(r>0?(1/r).toFixed(1):"–")+')</div><div>'+msg+'</div><div class="mut" style="font-size:12.5px">Khoảng 10–25% chỉ là mức tham khảo thông thường; chỉ tiêu chiếu sáng bắt buộc tra QCVN / TCVN về chiếu sáng tự nhiên và còn phụ thuộc hướng, mái hiên, độ sâu phòng.</div>';};}
 b.innerHTML=h;if(run){run();Array.prototype.forEach.call(b.querySelectorAll("input,select"),function(e){e.oninput=run;e.onchange=run;});}}
var toolCat=null;
var TCAT={"CSKT 1":["🎒","Bộ dụng cụ môn CSKT 1","Danh sách mua đủ cho môn Cơ sở Kiến trúc 1"],"Sách":["📚","Sách kiến trúc","Sách nền tảng, tra cứu cho sinh viên"],"Bút – chì – gôm":["✏️","Bút, chì & gôm","Chì gỗ, chì kim, bút line, gôm, di chì"],"Thước – bảng":["📐","Thước & bảng vẽ","Bảng vẽ thước T, bảng hắt sáng, bộ thước"],"Giấy":["📄","Giấy vẽ & giấy can","Canson, giấy scan, giấy kraft"],"Màu – cọ":["🎨","Màu, mực & cọ","Mực tàu, cọ, khay pha màu"],"Luyện thi vẽ (khối V, H)":["🗿","Luyện thi vẽ khối V, H","Tượng, khối thạch cao, que đo"],"Mô hình kiến trúc":["🏗️","Vật liệu mô hình","Fomex, balsa, mica, người, cây, keo, dao"],"Túi – phụ kiện":["👜","Túi & phụ kiện","Cặp, ống đựng bản vẽ, túi bút"]};
function tcKey(a){return /^CSKT/.test(a.bo||"")?a.bo:(a.loai||"Khác");}
function tools(m){
 var A=(D.aff||[]).filter(function(a){return /^https?:\/\//.test(a.link||"")}),C={},order=[];
 A.forEach(function(a){var k=tcKey(a);if(!C[k]){C[k]=[];order.push(k);}C[k].push(a)});
 var meta=function(k){return TCAT[k]||["🧰",k,""]};
 var GTL=allEntries().filter(function(e){return e.k==="gt"});
 if(toolCat==="__gt"){
  var byG={};GTL.forEach(function(e){(byG[e.g]=byG[e.g]||[]).push(e)});
  var h='<div class="tl-bc"><a href="#" class="tl-back">← Sách &amp; dụng cụ tham khảo</a></div><div class="hero2"><h2>Giáo trình &amp; sách chuyên ngành <span class="mut" style="font-weight:400;font-size:16px">('+GTL.length+')</span></h2><p class="mut" style="margin:6px 0 4px">Tổng hợp giáo trình, sách tham khảo theo nhóm công trình. Mỗi sách ghi tác giả, nhà xuất bản, năm; bấm "Xem" để mở nguồn hoặc tìm bản gốc.</p></div>'
   +'<div class="fbox"><input id="gtq" placeholder="Tìm tên sách, tác giả (gõ không dấu cũng được)…"></div><div id="gtl"></div>';
  m.innerHTML=h;m.querySelector(".tl-back").onclick=function(e){e.preventDefault();toolCat=null;render();window.scrollTo(0,0);};
  var paint=function(q){var t=nrm(q||""),out="",n=0;D.groups.concat([{id:"all",name:"Khác"}]).forEach(function(g){var L=(byG[g.id]||[]).filter(function(e){return !t||t.split(/\s+/).every(function(w){return nrm(e.t+" "+e.x+" "+(e.s||"")).indexOf(w)>=0})});if(!L.length)return;n+=L.length;
    out+='<div class="tl-sec">'+esc(g.name)+'</div><div class="tl-list">'+L.map(function(e,i){return '<div class="tl-row"><span class="tl-n" style="background:var(--info,#2a5aa0)">'+(i+1)+'</span><div class="tl-tx"><b>'+esc(e.t)+'</b><span>'+esc(e.s||"")+'</span></div>'+(e.link&&/^https?:/.test(e.link)?'<a class="tl-go" style="background:var(--acc)" href="'+esc(e.link)+'" target="_blank" rel="noopener">'+(/google\.[a-z.]+\/search/.test(e.link)?'Tìm ↗':'Xem ↗')+'</a>':'')+'</div>'}).join("")+'</div>';});
   $("gtl").innerHTML=out||'<div class="card empty">Không thấy sách nào khớp.</div>';};
  paint("");var tmq;$("gtq").oninput=function(){var v=this.value;clearTimeout(tmq);tmq=setTimeout(function(){paint(v)},200);};return;}
 if(toolCat&&C[toolCat]){var mt=meta(toolCat),L=C[toolCat];
  var h='<div class="tl-bc"><a href="#" class="tl-back">← Sách &amp; dụng cụ tham khảo</a></div><div class="hero2"><h2><span class="h-ic">'+ico(mt[0])+'</span>'+esc(mt[1])+' <span class="mut" style="font-weight:400;font-size:16px">('+L.length+')</span></h2>'+(mt[2]?'<p class="mut" style="margin:6px 0 4px">'+esc(mt[2])+'.</p>':'')+'</div><div class="tl-list">'+L.map(function(a,i){return '<div class="tl-row"><span class="tl-n">'+(i+1)+'</span><div class="tl-tx"><b>'+esc(a.ten)+'</b>'+(a.mota?'<span>'+esc(a.mota)+'</span>':'')+'</div><a class="tl-go" href="'+esc(a.link)+'" target="_blank" rel="sponsored noopener">'+(a.gia?esc(a.gia)+' · ':'')+'Shopee ↗</a></div>'}).join("")+'</div><p class="mut tl-note">Link tiếp thị: mua qua link giá không đổi, web nhận hoa hồng nhỏ để duy trì hoạt động.</p>';
  m.innerHTML=h;m.querySelector(".tl-back").onclick=function(e){e.preventDefault();toolCat=null;render();window.scrollTo(0,0);};return;}
 toolCat=null;
 var card=function(k){var mt=meta(k);return '<button class="tl-cd" data-k="'+esc(k)+'"><span class="tl-ic">'+ico(mt[0])+'</span><span class="tl-ct"><b>'+esc(mt[1])+'</b><small>'+esc(mt[2])+'</small></span><span class="tl-cn">'+C[k].length+'</span></button>'};
 var books=order.filter(function(k){return k==="Sách"}),tools_=order.filter(function(k){return k!=="Sách"});
 var h='<div class="hero2"><h2>Dụng cụ học tập</h2><p class="mut" style="margin:6px 0 10px">Do KTS. Ngô Thế Trường Sanh chọn cho sinh viên Kiến trúc. Chọn một danh mục để xem chi tiết. Đây là <b>link tiếp thị</b>: giá không đổi, web nhận hoa hồng nhỏ để duy trì hoạt động.</p>'+(D.affShop&&/^https?:/.test(D.affShop.link)?'<a class="tl-shop" href="'+esc(D.affShop.link)+'" target="_blank" rel="sponsored noopener">'+esc(D.affShop.ten)+' ↗</a>':"")+'</div>';
 if(!A.length)h+='<p class="mut">Chưa có mục nào.</p>';
 var gtCard=GTL.length?'<button class="tl-cd" data-k="__gt"><span class="tl-ic" style="background:rgba(42,90,160,.12)">'+ico("📘")+'</span><span class="tl-ct"><b>Giáo trình &amp; sách chuyên ngành</b><small>Tổng hợp theo nhóm công trình, có tác giả, NXB, năm</small></span><span class="tl-cn">'+GTL.length+'</span></button>':'';
 h+='<p class="note">Sách và giáo trình nằm ở <a href="#/cat/sach">danh mục 3 · Sách – bài báo – tài liệu chuyên ngành</a>.</p>';
 if(tools_.length)h+='<div class="tl-sec">Dụng cụ</div><div class="tl-cards">'+tools_.map(card).join("")+'</div>';
 m.innerHTML=h;
 Array.prototype.forEach.call(m.querySelectorAll(".tl-cd"),function(b){b.onclick=function(){toolCat=b.getAttribute("data-k");render();window.scrollTo(0,0);};});
}
function segVB(m){m.insertAdjacentHTML("afterbegin",'<div class="seg"><button data-v="regs" class="'+(view==="regs"?"on":"")+'">Văn bản pháp luật <i>'+D.regs.length+'</i></button><button data-v="steps" class="'+(view==="steps"?"on":"")+'">Quy trình thủ tục <i>'+((D.steps||[]).length)+' bước</i></button></div>');
 Array.prototype.forEach.call(m.querySelectorAll(".seg button"),function(b){b.onclick=function(){view=b.getAttribute("data-v");if(view==="forum")forumP="";render();window.scrollTo(0,0);};});}
var doanG=null;
function doan(m){var E=allEntries().filter(function(e){return e.k==="da"}),cnt={};E.forEach(function(e){cnt[e.g]=(cnt[e.g]||0)+1});
 var send='<button class="btn p" id="da-send">+ Gửi đồ án tham khảo</button>';
 if(doanG){var g=D.groups.filter(function(x){return x.id===doanG})[0];if(!g){doanG=null;return doan(m);}var L=E.filter(function(e){return e.g===g.id});
  m.innerHTML='<div class="tl-bc"><a href="#" class="tl-back">← Đồ án tham khảo</a></div><div class="hero2"><h2>'+esc(g.name)+' <span class="mut" style="font-weight:400;font-size:16px">('+L.length+' đồ án)</span></h2><div class="types">'+g.types.map(function(t){return '<span>'+esc(t)+'</span>'}).join("")+'</div></div>'+(L.length?L.map(entryCard).join(""):'<div class="card empty">Chưa có đồ án cho nhóm này. Sinh viên gửi ở tab "Đóng góp", chọn loại "Đồ án tham khảo"; giảng viên duyệt xong sẽ hiện ở đây.</div>')+'<div style="margin:14px 0">'+send+'</div>';
  m.querySelector(".tl-back").onclick=function(e){e.preventDefault();doanG=null;render();window.scrollTo(0,0);};
 }else{
  m.innerHTML='<div class="hero2"><h2>Đồ án tham khảo</h2><p class="mut" style="margin:6px 0 10px">Đồ án sinh viên và công trình tham khảo, sắp theo nhóm công trình. Chọn một nhóm để xem chi tiết. Đồ án do sinh viên gửi, giảng viên duyệt trước khi đăng.</p>'+send+'</div><div class="tl-sec">Theo nhóm công trình · '+E.length+' đồ án</div><div class="tl-cards">'+D.groups.map(function(g){var n=cnt[g.id]||0,ab=(g.icon||g.name.split(/\s+/).map(function(w){return w.charAt(0)}).join("").slice(0,2)).toUpperCase();return '<button class="tl-cd'+(n?'':' dim')+'" data-g="'+esc(g.id)+'"><span class="tl-ic da">'+esc(ab)+'</span><span class="tl-ct"><b>'+esc(g.name)+'</b><small>'+esc(g.types.slice(0,3).join(", "))+'</small></span><span class="tl-cn">'+n+'</span></button>'}).join("")+'</div>';
  Array.prototype.forEach.call(m.querySelectorAll(".tl-cd"),function(b){b.onclick=function(){doanG=b.getAttribute("data-g");render();window.scrollTo(0,0);};});
 }
 var sb=$("da-send");if(sb)sb.onclick=function(){view="contrib";render();window.scrollTo(0,0);setTimeout(function(){var k=$("fk");if(k){k.value="da";k.dispatchEvent(new Event("change"));}var gg=$("fg");if(gg&&doanG)gg.value=doanG;},50);};
}
function about(m){var A=D.about||{},me=A.me||{},T=A.team||[],dn=A.donate||{};
 var sec=function(ic,t,body){return '<section class="ab-sec"><h3><span>'+ico(ic)+'</span>'+t+'</h3>'+body+'</section>'};
 var h='<div class="tl-bc"><a href="#" class="ab-back">← Trang chủ</a></div><div class="hero2"><h2>Giới thiệu dự án</h2><p class="mut" style="margin:6px 0 4px">Niu Phớt Diệt Nôm – Cẩm nang tra cứu dữ liệu Kiến trúc Việt Nam trên nền tảng số, do Công ty Noron Group phát triển.</p></div>';
 h+='<div class="ab-nav"><a href="#ab-dn" class="hot">Ủng hộ</a><a href="#ab-da">Dự án</a><a href="#ab-web">Về web</a><a href="#ab-bm">Bảo mật</a><a href="#ab-me">Về tôi</a><a href="#ab-nc">Nghiên cứu</a><a href="#ab-qc">Quảng cáo</a><a href="#ab-dv">Đơn vị</a></div>';
 h+='<div id="ab-web">'+sec("🌐","Về trang web này",'<p>Niu Phớt Diệt Nôm là cẩm nang tra cứu dữ liệu kiến trúc Việt Nam, miễn phí cho sinh viên, giảng viên và kiến trúc sư. Mục tiêu: mọi tài nguyên được tổ chức theo 11 danh mục, có nguồn rõ ràng và trạng thái hiệu lực, để người dùng tìm đúng thứ cần trong vài phút.</p><ul class="ab-ul"><li><b>11 danh mục tra cứu:</b> thể loại công trình, văn bản – quy chuẩn, sách, đồ án, công nghệ, vật liệu, công trình tiêu biểu, phong cách, chuyên gia, thư viện ảnh, quy hoạch</li><li><b>'+D.regs.length+'</b> văn bản pháp luật, quy chuẩn, tiêu chuẩn; robot tự tìm văn bản mới mỗi ngày, người duyệt trước khi đăng</li><li><b>Trợ lý AI</b> trả lời theo dữ liệu của cẩm nang, luôn dẫn nguồn để kiểm chứng</li><li><b>Miễn phí cho người học.</b> Chi phí vận hành được hỗ trợ bởi quảng cáo phù hợp ngành (xem mục Quảng cáo bên dưới)</li></ul><p class="mut">Cẩm nang là công cụ tra cứu nhanh, không thay thế văn bản gốc. Luôn đối chiếu bản còn hiệu lực khi thiết kế.</p>')+'</div>';
 h+='<div id="ab-bm">'+sec("🔒","Bảo mật và dữ liệu cá nhân",'<p>Tra cứu không cần đăng nhập. Chỉ khi bạn đăng nhập bằng Gmail hoặc Facebook, web lưu:</p><ul class="ab-ul"><li><b>Tên hiển thị, email và ảnh đại diện</b> lấy từ tài khoản bạn chọn</li><li><b>Tài liệu và đóng góp</b> bạn gửi lên cẩm nang</li></ul><ul class="ab-ul"><li>Mật khẩu Gmail hoặc Facebook <b>không</b> được web lưu hay nhìn thấy</li><li>Dữ liệu được lưu trên hạ tầng Cloudflare, chỉ dùng để vận hành tài khoản và hiển thị tài liệu</li><li>Bạn có thể <b>xóa tài liệu</b> hoặc <b>xóa toàn bộ tài khoản và dữ liệu</b> ngay tại trang Đăng nhập</li><li>Tài liệu đã đăng công khai thì ghi tên người gửi; bạn có thể yêu cầu gỡ bất cứ lúc nào</li></ul><p class="mut" style="font-size:12.5px">Đây là bản chính sách tóm tắt, đang chờ luật sư rà soát theo Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân. Xem bản đầy đủ: <a href="/chinh-sach-bao-mat/">Chính sách bảo mật</a> · <a href="/xoa-du-lieu/">Hướng dẫn xóa dữ liệu</a>.</p>')+'</div>';
  h+='<div id="ab-da">'+sec("🧭","Về dự án",'<p>Web giúp sinh viên và kiến trúc sư tra cứu nhanh nguyên lý thiết kế, quy chuẩn – tiêu chuẩn, văn bản pháp luật và quy trình thủ tục xây dựng tại một nơi.</p><ul class="ab-ul"><li><b>'+D.regs.length+'</b> văn bản, quy chuẩn có ghi nguồn và trạng thái hiệu lực</li><li>Robot tự tìm văn bản mới mỗi ngày từ các trang chính thống, admin duyệt trước khi đăng</li><li>Trợ lý AI trả lời theo dữ liệu của cẩm nang</li><li>Quy trình từ quy hoạch, xin phép đến hoàn công</li></ul>')+'</div>';
 h+='<div id="ab-me">'+sec("👤","Về tôi – người sáng lập",'<div class="ab-person"><div class="ab-av">'+esc((me.ten||"KTS").replace(/^KTS\.\s*/,"").split(" ").slice(-1)[0].charAt(0))+'</div><div><b>'+esc(me.ten||"")+'</b><div class="mut">'+esc(me.vai||"")+'</div>'+(me.gt?'<p style="margin:8px 0 0">'+esc(me.gt)+'</p>':'')+(me.lienhe?'<p class="mut" style="margin:6px 0 0">Liên hệ: '+esc(me.lienhe)+'</p>':'')+'</div></div>')+'</div>';
 h+='<div id="ab-qc">'+sec("📣","Quảng cáo – đồng hành cùng nền tảng",'<p>Niu Phớt Diệt Nôm miễn phí cho người dùng. Chi phí vận hành (máy chủ, trợ lý AI, cập nhật dữ liệu) được hỗ trợ bởi doanh nghiệp, nhà xuất bản, giảng viên và kiến trúc sư phù hợp với ngành kiến trúc – xây dựng. Mọi quảng cáo đều ghi nhãn "Quảng cáo".</p><div class="hbn-tbl"><table><thead><tr><th>Vị trí</th><th>Đối tượng xem</th><th>Định dạng</th></tr></thead><tbody>'
  +'<tr><td><b>Ô trình chiếu trang chủ</b> (dưới thanh tiêu đề)</td><td>Toàn bộ người dùng</td><td>Ảnh ngang 3:1 (ví dụ 1500×500 px) hoặc video ngắn dưới 10 giây, không tiếng</td></tr>'
  +'<tr><td><b>Danh mục theo chủ đề</b> (giáo trình, chuyên gia, vật liệu, công nghệ…)</td><td>Người đang xem đúng chủ đề</td><td>Ảnh 3:1 hoặc khối giới thiệu ngắn</td></tr>'
  +'<tr><td><b>Mục Dụng cụ học tập</b></td><td>Sinh viên, người mua dụng cụ</td><td>Ảnh vuông hoặc khối sản phẩm</td></tr>'
  +'<tr><td><b>Mục Giảng viên – chuyên gia – tác giả</b></td><td>Sinh viên, giảng viên, nghiên cứu sinh</td><td>Khối hồ sơ (ảnh chân dung + 2 dòng giới thiệu)</td></tr></tbody></table></div>'
  +'<ul class="ab-ul"><li><b>Nguyên tắc:</b> nội dung trung thực, không ảnh hưởng tính khách quan của dữ liệu tra cứu; quảng cáo không xuất hiện trong nội dung nguyên lý và văn bản.</li><li><b>Thời gian:</b> theo tuần hoặc theo tháng; quảng cáo hết hạn sẽ tự gỡ.</li></ul>'
  +'<p><b>Liên hệ đặt quảng cáo:</b> Công ty Noron Group · Điện thoại <a href="tel:0935666600">0935 6666 00</a></p>')+'</div>';
 h+='<div id="ab-nc">'+sec("🧪","Tham gia nghiên cứu",'<p>Nền tảng là môi trường ứng dụng và đánh giá mô hình tổ chức tài nguyên số chuyên ngành kiến trúc (11 danh mục cấp 1, siêu dữ liệu, liên kết đa chiều, trợ lý AI). Bạn có thể góp dữ liệu nghiên cứu ẩn danh:</p><ul class="ab-ul"><li><a href="#/khao-sat">Khảo sát nhu cầu tra cứu</a> – khoảng 5 phút</li><li><a href="#/thuc-nghiem">Thực nghiệm tra cứu</a> – '+((D.tasks||[]).length)+' nhiệm vụ, có mã người tham gia do người hướng dẫn cấp</li><li>Chấm điểm câu trả lời của Trợ lý AI ngay dưới mỗi câu trả lời</li></ul><p class="mut">Không thu họ tên, email; chỉ ghi câu trả lời, thời gian thực hiện và các bước tra cứu.</p>')+'</div>';
 h+='<div id="ab-dv">'+sec("🏛️","Đơn vị phát triển",'<div class="ab-orgs"><div class="ab-org"><span class="lg"><img src="img/noron-group.png" alt="Noron Group"></span><b>Công ty Noron Group</b><span class="mut">Phát triển và vận hành nền tảng · Academy | Architecture | Store</span></div></div>')+'</div>';
 var qr=/^https?:|^img\//.test(dn.qr||"")?dn.qr:"",hasBank=dn.stk&&dn.nh;
 var dnH='<div id="ab-dn"><section class="ab-sec ab-love"><h3><span>'+ico("🤍")+'</span>Góp một viên gạch nhỏ</h3><div class="ab-dn2"><div class="ab-letter">'
  +'<p>Niu Phớt Diệt Nôm bắt đầu từ một mong muốn rất giản dị: để bạn sinh viên năm nhất đang lúng túng trước chồng quy chuẩn dày cộp, hay người kiến trúc sư thức khuya chạy hồ sơ xin phép, có một nơi tra cứu nhanh, có nguồn rõ ràng, và <b>miễn phí</b>.</p>'
  +'<p>Mỗi ngày, robot của web lặng lẽ đi tìm văn bản mới; trợ lý AI trả lời những câu hỏi lúc nửa đêm; còn chúng mình thì đọc lại, sửa từng dòng. Web vẫn miễn phí, và sẽ luôn miễn phí cho người học.</p>'
  +'<p>Nếu cẩm nang từng giúp bạn bớt đi một buổi loay hoay, bạn có thể gửi tặng nhóm một ly cà phê. Đóng góp của bạn giúp duy trì và phát triển web: tên miền, công cụ, và những giờ rà soát dữ liệu để thông tin luôn đúng, luôn mới.</p>'
  +'<p class="ab-soft">Không có đóng góp nào là nhỏ. Và nếu lúc này bạn chưa tiện, cũng không sao cả: chia sẻ web cho một người bạn cùng ngành đã là món quà rất quý với chúng mình.</p>'
  +'<p class="ab-sign">Cảm ơn bạn đã đồng hành.<br><b>KTS. Ngô Thế Trường Sanh</b> và nhóm thực hiện</p></div>'
  +'<div class="ab-qrbox">'+(qr?'<img class="ab-qr2" src="'+esc(qr)+'" alt="Mã VietQR ủng hộ vận hành web">':'<div class="mut">Mã QR đang được cập nhật.</div>')
  +'<div class="ab-how">Mở ứng dụng ngân hàng bất kỳ → <b>Quét QR</b></div>'
  +(hasBank?'<div class="ab-bank"><div><span class="mut">Ngân hàng</span><b>'+esc(dn.nh)+'</b></div><div><span class="mut">Số tài khoản</span><b>'+esc(dn.stk)+'</b> <button class="ab-cp" data-v="'+esc(dn.stk)+'">Sao chép</button></div>'+(dn.chu?'<div><span class="mut">Chủ tài khoản</span><b>'+esc(dn.chu)+'</b></div>':'')+'</div>':'')
  +'<div class="ab-nd"><span class="mut">Lời nhắn gợi ý</span><b>'+esc(dn.noidung||"Ung ho Niu Phot Diet Nom")+'</b> <button class="ab-cp" data-v="'+esc(dn.noidung||"Ung ho Niu Phot Diet Nom")+'">Sao chép</button></div>'
  +(qr?'<a class="ab-dl" href="'+esc(qr)+'" download="QR-ung-ho-Niu-phot-Dit-Nem.jpg">Tải ảnh QR (dùng trên điện thoại)</a>':'')+'</div></div>'
  +'<div class="ab-alt2"><span class="ab-alt2-ic">'+ICS.bag+'</span><div><b>Ngoài ra, bạn có thể ủng hộ vận hành web bằng cách mua sắm</b><p>Khi cần mua sách hay dụng cụ học Kiến trúc, hãy mua qua mục <a href="#" class="ab-tools">Sách &amp; dụng cụ</a>. Giá bạn trả <b>không đổi</b>, web nhận một phần hoa hồng nhỏ để duy trì hoạt động.</p><a href="#" class="ab-tools ab-alt2-go">Xem Sách &amp; dụng cụ →</a></div></div></section></div>';
 h=h.replace('<div id="ab-da">',dnH+'<div id="ab-da">');
 m.innerHTML=h;
 m.querySelector(".ab-back").onclick=function(e){e.preventDefault();view="home";render();window.scrollTo(0,0);};
 Array.prototype.forEach.call(m.querySelectorAll(".ab-tools"),function(x){x.onclick=function(e){e.preventDefault();view="tools";toolCat=null;render();window.scrollTo(0,0);};});
 Array.prototype.forEach.call(m.querySelectorAll(".ab-nav a"),function(a){a.onclick=function(e){e.preventDefault();var t=document.querySelector(a.getAttribute("href"));if(t)window.scrollTo({top:t.getBoundingClientRect().top+window.scrollY-90,behavior:"smooth"});};});
 Array.prototype.forEach.call(m.querySelectorAll(".ab-cp"),function(cp){cp.onclick=function(){try{navigator.clipboard.writeText(cp.getAttribute("data-v"));cp.textContent="Đã chép ✓";}catch(e){}};});
 var dl=m.querySelector(".ab-dl");if(dl)dl.onclick=qrSave;
}
/* Tải ảnh QR: trên web thường dùng link download; trong Claude dùng quyền "downloads" (link download bị chặn) */
var dlNS;if(typeof claude!=="undefined"&&claude.use){try{claude.use("downloads").then(function(n){dlNS=n},function(){dlNS=null});}catch(e){dlNS=null;}}
async function qrSave(e){
 if(typeof claude==="undefined"||!claude.use)return; // web thường: để link tự tải
 e.preventDefault();var a=e.currentTarget,old=a.textContent;
 var ns=dlNS;if(ns===undefined){try{ns=await claude.use("downloads");}catch(x){ns=null;}}
 if(!ns){window.open(a.href,"_blank","noopener");return;} // không có quyền tải: mở ảnh để bấm giữ / lưu ảnh
 try{a.textContent="Đang chuẩn bị ảnh…";var b=await (await fetch(a.href)).blob();
  await ns.save({filename:"QR-ung-ho-Niu-phot-Dit-Nem.jpg",data:b});a.textContent="Đã tải ảnh QR ✓";}
 catch(x){var c=x&&x.code;a.textContent=c==="declined"?old:c==="host_unavailable"?"Ứng dụng này chưa lưu được tệp – hãy mở trên trình duyệt":"Chưa tải được – bấm giữ vào ảnh QR để lưu";}
 setTimeout(function(){a.textContent=old},4000);
}
function steps(m){
 var byId={};D.regs.forEach(function(r){byId[r.id]=r});
 var h='<div class="hero2"><h2>Quy trình thủ tục xây dựng</h2><p class="mut" style="margin:6px 0 14px">Tóm tắt các bước từ quy hoạch, xin phép đến hoàn công và cấp sổ theo văn bản hiện hành (cập nhật 11/2026). Đây là sơ đồ định hướng cho sinh viên, không thay thế văn bản gốc và hướng dẫn của cơ quan cấp phép tại địa phương. Bấm vào tên văn bản để xem trạng thái hiệu lực.</p></div>';
 (D.steps||[]).forEach(function(st){
  h+='<div class="card" id="st-'+st.n+'" style="display:grid;grid-template-columns:40px 1fr;gap:12px;align-items:start"><div style="width:34px;height:34px;border-radius:50%;background:var(--acc);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700">'+st.n+'</div><div><h4 style="margin:4px 0 6px">'+esc(st.t)+'</h4><p style="margin:0 0 8px">'+esc(st.x)+'</p><div class="badges">'+st.docs.map(function(id){var r=byId[id];if(!r)return"";var s=ST[r.st]||ST.kt;return '<a href="#" class="bd '+s[1]+'" data-q="'+esc(r.c)+'" title="'+esc(s[0])+'" style="text-decoration:none">'+esc(r.c)+'</a>';}).join("")+'</div></div></div>';
 });
 m.innerHTML=h;
 Array.prototype.forEach.call(m.querySelectorAll("a[data-q]"),function(a){a.onclick=function(ev){ev.preventDefault();qF=a.getAttribute("data-q");statusF="all";loaiF="all";cdF="all";gF="all";yF="all";cqF="all";pageN=40;view="regs";render();window.scrollTo(0,0);};});
}
function nrm(x){return (x||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d");}
function yBucket(y){if(!y)return "none";if(y<1990)return "<1990";if(y<2000)return "1990";if(y<2010)return "2000";if(y<2020)return "2010";if(y<2025)return "2020";return "2025";}
var YB=[["2025","2025 – nay"],["2020","2020 – 2024"],["2010","2010 – 2019"],["2000","2000 – 2009"],["1990","1990 – 1999"],["<1990","Trước 1990"],["none","Không rõ năm"]];
function regs(m){
 var GN={};D.groups.forEach(function(g){GN[g.id]=g.name});GN.all="Áp dụng chung mọi loại";
 var showKho=!!qF||statusF!=="all"||vfF!=="all";
 function pass(r,skip){var t=nrm(qF);return (showKho||skip==="st"||isCore(r))&&(skip==="st"||statusF==="all"||r.st===statusF)&&(skip==="loai"||loaiF==="all"||r.loai===loaiF)&&(skip==="cd"||cdF==="all"||r.cd===cdF)&&(skip==="g"||gF==="all"||r.g.indexOf(gF)>=0||(gF!=="all"&&r.g.indexOf("all")>=0))&&(skip==="y"||yF==="all"||yBucket(r.y)===yF)&&(skip==="cq"||cqF==="all"||(r.tinh||"tq")===cqF)&&(skip==="vf"||vfF==="all"||vfKey(r)===vfF)&&(!t||t.split(/\s+/).every(function(w){return nrm(r.c+" "+r.n+" "+(r.note||"")).indexOf(w)>=0}));}
 function sel(id,label,cur,opts,skip,getter){
  var cnt={};D.regs.forEach(function(r){if(pass(r,skip)){var ks=getter(r);(Array.isArray(ks)?ks:[ks]).forEach(function(k){cnt[k]=(cnt[k]||0)+1})}});
  var html="",grp=null,buf="";var flush=function(){if(buf)html+=grp?'<optgroup label="'+esc(grp)+'">'+buf+'</optgroup>':buf;buf="";};
  opts.forEach(function(o){if(o.grp!==undefined){flush();grp=o.grp;return;}if(!(cnt[o[0]]||o[0]===cur))return;buf+='<option value="'+esc(o[0])+'"'+(o[0]===cur?" selected":"")+'>'+esc(o[1])+' ('+(cnt[o[0]]||0)+')</option>';});flush();
  return '<label class="flt"><span>'+label+'</span><select id="'+id+'"><option value="all">Tất cả</option>'+html+'</select></label>';
 }
 var stO=[["hl","Đang hiệu lực"],["sap","Sắp có hiệu lực"],["thay","Sắp bị thay thế"],["kt","Cần kiểm tra"],["dt","Dự thảo"],["hh","Hết hiệu lực"]];
 var loO=[{grp:"Văn bản pháp luật"},["luat","Luật"],["nq","Nghị quyết"],["nd","Nghị định"],["tt","Thông tư"],["qd","Quyết định"],["cv","Công văn hướng dẫn"],{grp:"Quy chuẩn"},["qcvn","QCVN – quy chuẩn kỹ thuật quốc gia"],{grp:"Tiêu chuẩn"},["tcvn","TCVN – tiêu chuẩn quốc gia"],["tcn","Tiêu chuẩn ngành / quy phạm cũ"]];
 var cdO=Object.keys(CD).map(function(k){return [k,CD[k]]}).sort(function(a,b){return a[1].localeCompare(b[1],"vi")});
 var gO=D.groups.map(function(g){return [g.id,g.name]});
 var tinhs={};D.regs.forEach(function(r){if(r.tinh)tinhs[r.tinh]=1});var cqO=[["tq","Toàn quốc"],{grp:"Địa phương"}].concat(Object.keys(tinhs).sort(function(a,b){return a.localeCompare(b,"vi")}).map(function(k){return [k,k]}));
 var L=D.regs.filter(function(r){return pass(r)});
 var SO={hl:0,sap:1,thay:2,kt:3,dt:4,hh:5};
 L.sort(sortF==="c"?function(a,b){return a.c.localeCompare(b.c,"vi",{numeric:true})}:sortF==="st"?function(a,b){return (SO[a.st]-SO[b.st])||((b.y||0)-(a.y||0))}:function(a,b){return ((b.y||0)-(a.y||0))||(SO[a.st]-SO[b.st])});
 var any=vfF!=="all"||statusF!=="all"||loaiF!=="all"||cdF!=="all"||gF!=="all"||yF!=="all"||cqF!=="all"||qF;
 var nKho=D.regs.filter(function(r){return !isCore(r)}).length,nCore=D.regs.length-nKho;
 var h='<div class="hero2"><h2>Văn bản pháp luật, quy chuẩn &amp; tiêu chuẩn</h2><p class="mut" style="margin:6px 0 10px">'+D.regs.length+' văn bản: luật, nghị định, thông tư, QCVN, TCVN và tiêu chuẩn ngành về xây dựng, kiến trúc, quy hoạch, nội thất, cảnh quan. Văn bản ghi "Cần kiểm tra" là chưa đối chiếu bản gốc.</p></div>'
 +'<div class="khobar'+(showKho?' on':'')+'"><b>'+(showKho?'Đang tìm trong toàn bộ '+D.regs.length+' văn bản (gồm cả văn bản cũ, hết hiệu lực)':'Đang hiện '+nCore+'/'+D.regs.length+' văn bản có hiệu lực')+'</b></div>'
 +'<div class="fbox"><input id="rq" placeholder="Tìm số hiệu, tên (gõ không dấu cũng được)…" value="'+esc(qF)+'">'
 +'<div class="fgrid">'+sel("qf","Phạm vi",cqF,cqO,"cq",function(r){return r.tinh||"tq"})
 +sel("lf","Loại văn bản",loaiF,loO,"loai",function(r){return r.loai})
 +sel("cf","Lĩnh vực chuyên môn",cdF,cdO,"cd",function(r){return r.cd})
 +sel("gf","Nhóm công trình",gF,gO,"g",function(r){return r.g.indexOf("all")>=0?gO.map(function(o){return o[0]}):r.g})
 +sel("sf","Trạng thái",statusF,stO,"st",function(r){return r.st})
 +sel("yf","Năm ban hành",yF,YB,"y",function(r){return yBucket(r.y)})
 +sel("vff","Nguồn & kiểm chứng",vfF,VFO,"vf",function(r){return vfKey(r)})
 +'<label class="flt"><span>Sắp xếp</span><select id="of"><option value="y">Mới nhất trước</option><option value="st">Theo trạng thái</option><option value="c">Theo số hiệu</option></select></label></div>'
 +'<div class="fbar"><b>'+L.length+'</b> kết quả'+(any?' · <a href="#" id="fclr">Xóa bộ lọc</a>':'')+'</div></div>'
 +L.slice(0,pageN).map(regCard).join("")+(L.length>pageN?'<div style="text-align:center;margin:14px 0"><button class="btn" id="more">Xem thêm '+Math.min(40,L.length-pageN)+' / còn '+(L.length-pageN)+'</button></div>':'');
 m.innerHTML=h;$("of").value=sortF;
 function on(id,fn){$(id).onchange=function(){fn(this.value);pageN=40;render();};}
 on("sf",function(v){statusF=v});on("lf",function(v){loaiF=v});on("cf",function(v){cdF=v});on("gf",function(v){gF=v});on("yf",function(v){yF=v});on("qf",function(v){cqF=v});on("vff",function(v){vfF=v});on("of",function(v){sortF=v});
 if($("fclr"))$("fclr").onclick=function(e){e.preventDefault();statusF=loaiF=cdF=gF=yF=cqF=vfF="all";qF="";khoF=false;pageN=40;render();};
 if($("more"))$("more").onclick=function(){var y=window.scrollY;pageN+=40;render();window.scrollTo(0,y);};
 var tmr;$("rq").oninput=function(){var v=this.value,p=this.selectionStart;clearTimeout(tmr);tmr=setTimeout(function(){qF=v;pageN=40;render();var e=$("rq");if(e){e.focus();e.setSelectionRange(p,p);}},250);};
}

/* ---------- Đóng góp & duyệt ---------- */
var GF={url:"https://docs.google.com/forms/d/e/1FAIpQLSfgEE84c2_ucDyEz6Zq6FfwzViIVPFJGW7peXMQyGCtiDsKdQ/formResponse",view:"https://docs.google.com/forms/d/e/1FAIpQLSfgEE84c2_ucDyEz6Zq6FfwzViIVPFJGW7peXMQyGCtiDsKdQ/viewform",
 f:{g:907316752,k:1927752428,t:279812285,x:1634056572,s:1294525751,l:1858045598,by:5521521},
 gn:{"nha-o":"Nhà ở","luu-tru":"Lưu trú","giao-duc":"Giáo dục","van-hoa":"Văn hóa","van-phong":"Văn phòng","thuong-mai":"Thương mại","y-te":"Y tế","the-thao":"Thể thao","giao-thong":"Giao thông","cong-nghiep":"Công nghiệp","ton-giao":"Tôn giáo","nong-nghiep":"Nông nghiệp","ngoai-that":"Ngoại thất","ha-tang":"Hạ tầng","thiet-ke-chung":"Thiết kế chung","bao-ton":"Bảo tồn","khi-hau":"Khí hậu","dac-thu":"Đặc thù"},
 kn:{ly:"Nguyên lý",qt:"Quy tắc và quy chuẩn",sl:"Hình ảnh và số liệu tham khảo",gt:"Giáo trình",da:"Đồ án tham khảo"}};
function contrib(m){
 var h='<div class="hero2"><h2>Đóng góp tài nguyên</h2><p class="mut" style="margin:6px 0 14px">Gửi tài nguyên cho 11 danh mục của cẩm nang: giáo trình, đồ án, nguyên lý, quy chuẩn, công trình, vật liệu, hình ảnh, số liệu… Bài gửi được giảng viên duyệt trước khi đưa lên web.</p></div>';
 var cc=contribCat?catById(contribCat):null;
 if(cc)h+='<div class="notice" style="margin:0 0 12px"><i>📌</i><div>Bạn đang đóng góp cho danh mục <b>'+esc(cc.t)+'</b>. <a href="#" id="ctx">Bỏ chọn</a></div></div>';
 h+='<div class="steps"><div><b>1</b><span>Điền thông tin</span></div><div><b>2</b><span>Gửi cho giảng viên</span></div><div><b>3</b><span>Duyệt và đăng</span></div></div><div class="card">';
 h+='<div class="row"><div><label>Nhóm công trình *</label><select id="fg">'+D.groups.map(function(g){return '<option value="'+esc(g.id)+'">'+esc(g.name)+'</option>'}).join("")+'</select></div><div><label>Loại nội dung *</label><select id="fk"><option value="ly">Nguyên lý</option><option value="qt">Quy tắc / quy chuẩn</option><option value="sl">Hình ảnh / số liệu tham khảo</option><option value="gt">Giáo trình</option><option value="da">Đồ án tham khảo</option></select></div></div>';
 h+='<label>Tiêu đề *</label><input type="text" id="ft" maxlength="150" placeholder="Ví dụ: Giáo trình Kiến trúc nhà ở, Đại học Duy Tân">';
 h+='<label>Mô tả nội dung (viết bằng lời của nhóm) *</label><textarea id="fx" maxlength="2000" placeholder="Tóm tắt nội dung chính, vì sao hữu ích. Không dán nguyên văn tài liệu có bản quyền."></textarea>';
 h+='<div class="row"><div><label>Nguồn *</label><input type="text" id="fs" maxlength="200" placeholder="Tên sách, trang, tác giả, trường, năm"></div><div><label>Liên kết tài liệu / ảnh (nếu có)</label><input type="text" id="flk" maxlength="300" placeholder="Dán link Google Drive, đặt chế độ ai có link đều xem được"></div></div>';
 h+='<label>Người gửi *</label><input type="text" id="fb" maxlength="100" placeholder="Họ tên, lớp, mã sinh viên">';
 h+='<div class="acts"><button class="btn p" id="fsend">Gửi đóng góp</button><span class="mut" id="fmsg"></span></div></div>';
 h+='<p class="note">Cần nộp file nặng (PDF, ảnh đồ án)? Tải lên Google Drive rồi dán liên kết vào ô trên. Hoặc <a href="'+GF.view+'" target="_blank" rel="noopener">mở biểu mẫu gốc ↗</a>.</p>';
 m.innerHTML=h;$("fsend").onclick=send;if($("ctx"))$("ctx").onclick=function(e){e.preventDefault();contribCat=null;render();};
 if(cc&&CK[cc.id]&&$("fk"))$("fk").value=CK[cc.id];
}
async function send(){
 try{var fk0=$("fk")?$("fk").value:"ly";}catch(e){}
 var v=function(i){return $(i).value.trim()},cc2=contribCat?catById(contribCat):null,o={g:v("fg"),k:v("fk"),t:v("ft"),x:(cc2?"[Danh mục: "+cc2.t+"] ":"")+v("fx"),s:v("fs"),l:v("flk"),by:v("fb")},msg=$("fmsg");
 if(!o.t||!o.x||!o.s||!o.by){msg.textContent="Cần điền tiêu đề, mô tả, nguồn và người gửi.";return;}
 if(o.l&&!/^https?:\/\//i.test(o.l)){msg.textContent="Liên kết phải bắt đầu bằng https://";return;}
 var f=new URLSearchParams();f.append("entry."+GF.f.g,GF.gn[o.g]||o.g);f.append("entry."+GF.f.k,GF.kn[o.k]);
 ["t","x","s","l","by"].forEach(function(k){f.append("entry."+GF.f[k],o[k]);});
 $("fsend").disabled=true;msg.textContent="Đang gửi...";
 try{await fetch(GF.url,{method:"POST",mode:"no-cors",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:f.toString()});
  msg.textContent="Đã gửi. Cảm ơn bạn, giảng viên sẽ xem và duyệt.";["ft","fx","fs","flk"].forEach(function(i){$(i).value="";});}
 catch(e){msg.innerHTML='Chưa gửi được từ trang này. Bạn dùng <a href="'+GF.view+'" target="_blank" rel="noopener">biểu mẫu gốc ↗</a> nhé.';}
 $("fsend").disabled=false;
}
function review(m){
 if(!isAdmin){m.innerHTML='<div class="card empty">Chỉ giảng viên (quyền chỉnh sửa) mới duyệt bài.</div>';return;}
 var h='<div class="hero2"><h2>Bài chờ duyệt</h2></div><div style="height:12px"></div>'+(pending.length?"":'<div class="card empty">Không có bài nào.</div>');
 pending.forEach(function(e){var own=!!(myId&&e.uid===myId&&!isOwner);h+='<div>'+entryCard(e)+'<div class="acts" style="margin:-4px 0 18px">'+(own?'<span class="mut">Bài do chính bạn gửi: cần người khác duyệt (tách nhiệm vụ).</span>':'<button class="btn ok sm" data-a="ok" data-id="'+esc(e.id)+'">Duyệt</button>')+'<button class="btn bad sm" data-a="no" data-id="'+esc(e.id)+'">Từ chối (xóa)</button></div></div>';});
 m.innerHTML=h;Array.prototype.forEach.call(m.querySelectorAll("button[data-a]"),function(b){b.onclick=function(){decide(b.getAttribute("data-id"),b.getAttribute("data-a"));};});
}
async function decide(id,a){
 var e=pending.filter(function(x){return x.id===id})[0];if(!e||!db)return;if(a==="ok"&&myId&&e.uid===myId&&!isOwner){alert_("Không được tự duyệt bài của mình.");return;}
 try{if(a==="ok"){var o={};for(var k in e)if(k!=="id")o[k]=e[k];o.st="da-duyet";o.approvedTs=Date.now();o.approvedBy=myId||"";await db.collection("approved").doc(id).set(o);}await db.collection("pending").doc(id).delete();}
 catch(err){alert_("Không thực hiện được: "+(err&&err.code||"lỗi"));}
}
function alert_(t){var n=document.createElement("div");n.className="notice";n.textContent=t;$("main").prepend(n);setTimeout(function(){n.remove();},5000);}


function rolesPage(m){
 var Y="●",N="–";
 var rows=[["Xem nguyên lý, quy chuẩn, nội dung đã duyệt",1,1,1,1],["Dùng Tài liệu của tôi (riêng tư, trên máy)",1,1,1,1],["Gửi bài đóng góp (chờ duyệt)",0,1,1,1],["Duyệt hoặc từ chối bài của người khác",0,0,1,1],["Duyệt bài do chính mình gửi",0,0,0,1],["Sửa hoặc xóa nội dung đã duyệt",0,0,1,1],["Phát hành phiên bản trang, đổi quy tắc truy cập",0,0,1,1],["Mời người dùng, cấp và thu hồi vai trò",0,0,0,1]];
 var h='<div class="hero2"><h2>Phân quyền</h2><p class="mut" style="margin:6px 0 14px">Mô hình RBAC (kiểm soát truy cập theo vai trò) theo chuẩn NIST: quyền gắn với vai trò, người dùng chỉ nhận quyền qua vai trò, vai trò cao kế thừa vai trò thấp, và tách nhiệm vụ để không ai tự duyệt bài của mình.</p></div>';
 h+='<div class="card"><div class="badges"><span class="bd b-ok">Vai trò của bạn: '+esc(ROLES[role][0])+'</span></div><p style="margin:6px 0 0">'+esc(ROLES[role][1])+'.</p></div>';
 h+='<div class="card" style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;font-size:13.5px"><thead><tr><th style="text-align:left;padding:8px 6px;border-bottom:1px solid var(--line)">Quyền</th>';
 ["khach","thanhvien","quanly","chunhiem"].forEach(function(r){h+='<th style="padding:8px 6px;border-bottom:1px solid var(--line)">'+esc(ROLES[r][0])+'</th>';});
 h+='</tr></thead><tbody>';
 rows.forEach(function(r){h+='<tr><td style="padding:8px 6px;border-bottom:1px solid var(--line)">'+esc(r[0])+'</td>';for(var i=1;i<5;i++)h+='<td style="text-align:center;padding:8px 6px;border-bottom:1px solid var(--line);color:'+(r[i]?"var(--ok)":"var(--mut)")+'">'+(r[i]?Y:N)+'</td>';h+='</tr>';});
 h+='</tbody></table></div>';
 h+='<div class="card"><h4>Cách cấp quyền</h4><p>Vai trò được cấp ở mục Chia sẻ của trang: <b>Viewer</b> là Khách, <b>Contributor</b> là Thành viên, <b>Editor</b> là Quản lý, người tạo trang là Chủ nhiệm. Quyền được hệ thống kiểm tra ở phía máy chủ, không chỉ ẩn nút trên giao diện.</p><p class="src">Đăng nhập dùng tài khoản Claude. Đăng ký bằng Facebook hoặc Apple ID riêng cho trang này chưa làm được trong nền tảng hiện tại.</p></div>';
 m.innerHTML=h;
}
/* ---------- Tài liệu của tôi ---------- */
var libs={};
function loadScript(u){if(libs[u])return libs[u];libs[u]=new Promise(function(res,rej){var s=document.createElement("script");s.src=u;s.onload=res;s.onerror=function(){rej(new Error("Không tải được thư viện đọc tệp (cần mạng)."));};document.head.appendChild(s);});return libs[u];}
var CDN="https://cdnjs.cloudflare.com/ajax/libs/";
/* nhận dạng chữ trong ảnh (OCR) – chạy ngay trong trình duyệt bằng Tesseract, ảnh không gửi lên máy chủ */
var ocrW=null,ocrLog=null;
async function ocrWorker(){if(ocrW)return ocrW;await loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js");
 ocrW=await Tesseract.createWorker(["vie","eng"],1,{logger:function(m){if(ocrLog)try{ocrLog(m)}catch(e){}}});return ocrW;}
async function ocrImage(src,onp){ocrLog=function(m){if(!onp)return;if(m.status==="recognizing text")onp("đang đọc chữ "+Math.round((m.progress||0)*100)+"%");else onp("đang tải bộ nhận dạng chữ tiếng Việt (lần đầu khoảng 10–15 MB, các lần sau nhanh hơn)…");};
 var w=await ocrWorker(),r=await w.recognize(src);ocrLog=null;return (r&&r.data&&r.data.text)||"";}
async function imgToCanvas(f){var bmp=await createImageBitmap(f),k=Math.min(1,2600/Math.max(bmp.width,bmp.height)),c=document.createElement("canvas");c.width=Math.round(bmp.width*k);c.height=Math.round(bmp.height*k);c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);return c;}
function chunk(loc,text){
 var out=[],paras=text.replace(/\r/g,"").split(/\n\s*\n|\n(?=\S)/).map(function(p){return p.replace(/\s+/g," ").trim();}).filter(Boolean),cur="";
 function push(){if(cur.trim())out.push({loc:loc,text:cur.trim()});cur="";}
 paras.forEach(function(p){
  if(p.length>900){push();var s=p.match(/[^.!?;]+[.!?;]?\s*/g)||[p];s.forEach(function(x){if((cur+x).length>800)push();cur+=x;});push();}
  else{if((cur+" "+p).length>800)push();cur+=(cur?" ":"")+p;}
 });push();return out;
}
async function readFile(f,onp){
 var n=f.name,ext=(n.split(".").pop()||"").toLowerCase(),secs=[];
 if(f.size>30*1024*1024)throw new Error("Tệp quá lớn (tối đa 30 MB).");
 if(ext==="pdf"){
  await loadScript(CDN+"pdf.js/3.11.174/pdf.min.js");var P=window.pdfjsLib;P.GlobalWorkerOptions.workerSrc=CDN+"pdf.js/3.11.174/pdf.worker.min.js";
  var pdf=await P.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise;
  for(var i=1;i<=pdf.numPages;i++){var pg=await pdf.getPage(i),tc=await pg.getTextContent();var t=tc.items.map(function(x){return x.str+(x.hasEOL?"\n":" ");}).join("");secs.push({loc:"Trang "+i,text:t});}
  var tot=secs.reduce(function(a,s){return a+s.text.trim().length;},0);
  if(tot<40){ // PDF scan: vẽ từng trang ra ảnh rồi nhận dạng chữ
   var maxP=Math.min(pdf.numPages,30);secs=[];
   for(var pi=1;pi<=maxP;pi++){var pg2=await pdf.getPage(pi),vp=pg2.getViewport({scale:2}),cv=document.createElement("canvas");cv.width=vp.width;cv.height=vp.height;
    await pg2.render({canvasContext:cv.getContext("2d"),viewport:vp}).promise;
    var tt=await ocrImage(cv,function(t){onp&&onp("PDF scan – trang "+pi+"/"+maxP+": "+t)});secs.push({loc:"Trang "+pi+" (nhận dạng từ ảnh)",text:tt});}
   if(pdf.numPages>maxP)secs.push({loc:"Ghi chú",text:"Chỉ nhận dạng "+maxP+" trang đầu của tệp scan."});
  }
 }else if(ext==="docx"){
  await loadScript(CDN+"jszip/3.10.1/jszip.min.js");var z=await JSZip.loadAsync(await f.arrayBuffer()),x=z.file("word/document.xml");
  if(!x)throw new Error("Không đọc được cấu trúc tệp Word.");
  var d=new DOMParser().parseFromString(await x.async("string"),"application/xml"),ps=d.getElementsByTagName("w:p"),tx=[];
  for(var j=0;j<ps.length;j++){var ts=ps[j].getElementsByTagName("w:t"),s="";for(var k=0;k<ts.length;k++)s+=ts[k].textContent;if(s.trim())tx.push(s);}
  secs.push({loc:"Nội dung",text:tx.join("\n")});
 }else if(ext==="pptx"){
  await loadScript(CDN+"jszip/3.10.1/jszip.min.js");var z2=await JSZip.loadAsync(await f.arrayBuffer());
  var names=Object.keys(z2.files).filter(function(k){return /^ppt\/slides\/slide\d+\.xml$/.test(k);}).sort(function(a,b){return parseInt(a.match(/\d+/)[0])-parseInt(b.match(/\d+/)[0]);});
  for(var q=0;q<names.length;q++){var d2=new DOMParser().parseFromString(await z2.file(names[q]).async("string"),"application/xml"),at=d2.getElementsByTagName("a:t"),arr=[];for(var w=0;w<at.length;w++)arr.push(at[w].textContent);secs.push({loc:"Slide "+(q+1),text:arr.join("\n")});}
 }else if(ext==="xlsx"||ext==="xls"||ext==="ods"){
  await loadScript(CDN+"xlsx/0.18.5/xlsx.full.min.js");var wb=XLSX.read(await f.arrayBuffer(),{type:"array"});
  wb.SheetNames.forEach(function(sn){secs.push({loc:"Sheet "+sn,text:XLSX.utils.sheet_to_csv(wb.Sheets[sn],{FS:" | "})});});
 }else if(ext==="doc"||ext==="ppt"){
  throw new Error("Định dạng .doc/.ppt cũ chưa đọc được. Hãy lưu lại thành .docx/.pptx hoặc PDF.");
 }else if(["jpg","jpeg","png","gif","webp","bmp","tif","tiff","heic","heif"].indexOf(ext)>=0||/^image\//.test(f.type||"")){
  var cvs;try{cvs=await imgToCanvas(f);}catch(e){throw new Error(ext==="heic"||ext==="heif"?"Trình duyệt này chưa mở được ảnh HEIC. Trên iPhone hãy chọn định dạng 'Tương thích nhất' (JPG) hoặc chụp màn hình ảnh rồi tải lên.":"Không mở được ảnh này.");}
  var it=await ocrImage(cvs,onp);
  if(it.replace(/\s/g,"").length<5)throw new Error("Không nhận ra chữ trong ảnh. Hãy dùng ảnh rõ nét, chụp thẳng, đủ sáng.");
  secs.push({loc:"Chữ trong ảnh",text:it});
 }else{
  var raw=await f.text();
  if(/\u0000/.test(raw.slice(0,2000)))throw new Error("Tệp này có vẻ là định dạng nhị phân, chưa hỗ trợ.");
  if(ext==="html"||ext==="htm"){var hd=new DOMParser().parseFromString(raw,"text/html");hd.querySelectorAll("script,style").forEach(function(e){e.remove();});raw=hd.body?hd.body.textContent:raw;}
  if(ext==="rtf")raw=raw.replace(/\\'[0-9a-f]{2}/gi," ").replace(/\\[a-z]+-?\d* ?/gi," ").replace(/[{}]/g,"");
  secs.push({loc:"Nội dung",text:raw});
 }
 var chunks=[];secs.forEach(function(s){chunk(s.loc,s.text).forEach(function(c){chunks.push(c);});});
 if(!chunks.length)throw new Error("Không tìm thấy chữ trong tệp.");
 return chunks;
}
/* lưu cục bộ (chỉ trên trình duyệt này) */
function idb(){return new Promise(function(res,rej){try{var r=indexedDB.open("bk-kts",1);r.onupgradeneeded=function(){r.result.createObjectStore("docs",{keyPath:"id"});};r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};}catch(e){rej(e);}});}
async function idbAll(){try{var d=await idb();return await new Promise(function(res){var q=d.transaction("docs").objectStore("docs").getAll();q.onsuccess=function(){res(q.result||[]);};q.onerror=function(){res([]);};});}catch(e){return [];}}
async function idbPut(o){try{var d=await idb();d.transaction("docs","readwrite").objectStore("docs").put(o);}catch(e){}}
async function idbDel(id){try{var d=await idb();d.transaction("docs","readwrite").objectStore("docs").delete(id);}catch(e){}}

function mine(m){
 var h='<div class="hero2"><h2>Tài liệu của tôi</h2><p class="mut" style="margin:6px 0 14px">Tải lên PDF, Word, PowerPoint, Excel, tệp văn bản hoặc <b>ảnh có chữ</b> (ảnh chụp trang sách, bảng quy chuẩn, slide…), rồi tìm kiếm ngay trong chính tài liệu của bạn.</p></div>';
 h+='<div class="priv"><span>'+ico("🔒")+'</span><div>Tệp được đọc ngay trong trình duyệt của bạn, <b>không gửi lên máy chủ</b> và không ai khác xem được. Nội dung có thể được lưu lại trên trình duyệt này để lần sau còn dùng.</div></div>';
 h+='<label class="drop" id="drop" style="display:block"><b>Kéo thả tệp vào đây hoặc bấm để chọn</b><span>PDF (kể cả PDF scan) · DOCX · PPTX · XLSX · TXT · MD · CSV · HTML · JSON · <b>Ảnh JPG, PNG, WEBP</b> (tự nhận dạng chữ tiếng Việt)</span><input type="file" id="fi" multiple style="display:none"></label><div id="msg" class="mut" style="margin-top:8px">'+esc(myNote)+'</div><div id="fl">'+MY.map(function(d){return fileRow(d);}).join("")+'</div>';
 h+='<div class="sec-h"><h3>Tìm trong tài liệu của tôi</h3><span id="cnt">'+MY.length+' tệp · '+MY.reduce(function(a,d){return a+d.chunks.length;},0)+' đoạn</span></div>'+searchBox("","Gõ từ khóa, số điều, con số… (không cần gõ dấu)");
 h+='<div id="res" style="margin-top:16px"></div>';
 m.innerHTML=h;bindMineSearch();
 var dr=$("drop"),fi=$("fi");
 fi.onchange=function(){addFiles(fi.files);fi.value="";};
 ["dragenter","dragover"].forEach(function(ev){dr.addEventListener(ev,function(e){e.preventDefault();dr.classList.add("on");});});
 ["dragleave","drop"].forEach(function(ev){dr.addEventListener(ev,function(e){e.preventDefault();dr.classList.remove("on");});});
 dr.addEventListener("drop",function(e){if(e.dataTransfer&&e.dataTransfer.files)addFiles(e.dataTransfer.files);});
 bindDel();
}
function fileRow(d){var ext=(d.name.split(".").pop()||"").slice(0,5);return '<div class="fl"><span class="ext">'+esc(ext)+'</span><div class="nm">'+esc(d.name)+'</div><small>'+d.chunks.length+' đoạn</small><button class="btn sm bad" data-del="'+esc(d.id)+'">Xóa</button></div>';}
function bindDel(){Array.prototype.forEach.call(document.querySelectorAll("button[data-del]"),function(b){b.onclick=function(){var id=b.getAttribute("data-del");MY=MY.filter(function(d){return d.id!==id});idbDel(id);render();};});}
function bindMineSearch(){$("go").onclick=mineSearch;$("q").onkeydown=function(e){if(e.key==="Enter")mineSearch();};}
async function addFiles(list){
 var msg=$("msg");
 for(var i=0;i<list.length;i++){
  var f=list[i];msg.textContent="Đang đọc "+f.name+"…";
  try{var ch=await readFile(f,function(t){var mm=$("msg");if(mm)mm.textContent=f.name+": "+t;});var o={id:"d"+Date.now()+"-"+i,name:f.name,chunks:ch};MY.push(o);idbPut(o);myNote="Đã thêm "+f.name+".";}
  catch(e){myNote="Không đọc được "+f.name+": "+(e&&e.message||"lỗi");}
  render();msg=$("msg");
 }
}
function mineSearch(){
 var q=$("q").value.trim(),box=$("res");if(!q){box.innerHTML="";return;}
 if(!MY.length){box.innerHTML='<div class="card empty">Chưa có tài liệu nào. Hãy tải một tệp lên trước.</div>';return;}
 var items=[];MY.forEach(function(d){d.chunks.forEach(function(c){items.push({doc:d.name,loc:c.loc,text:c.text});});});
 var r=bm25(items,q,0.5).slice(0,12);
 if(!r.length){box.innerHTML='<div class="card empty"><b>Không thấy đoạn nào khớp.</b><br>Thử từ khóa ngắn hơn hoặc từ đồng nghĩa. Hệ thống không đoán khi tài liệu không có.</div>';return;}
 box.innerHTML='<div class="mut" style="margin-bottom:8px">'+r.length+' kết quả, xếp theo mức khớp</div>'+r.map(function(x){return resultCard(x.d,q);}).join("");
}
function resultCard(d,q){return '<div class="card"><div class="badges">'+bd("b-ly",d.doc,1)+bd("",d.loc,1)+'</div><p class="snip">'+hl(snippet(d.text,q,520),q)+'</p></div>';}

/* ---------- tìm kiếm chung ---------- */
function showSearch(){lastSearch=($("q")&&$("q").value.trim())||"";try{tnTrack({s:lastSearch})}catch(e){}var g=lastSearch?pgPre(view!=="search"):null;_showSearch();try{pushNav()}catch(e){}try{pgPost(g)}catch(e){}}
function _showSearch(){
 var q=$("q").value.trim();if(!q){view="home";return render();}
 view="search";nav();
 var items=[];
 allEntries().forEach(function(e){items.push({kind:"e",ref:e,text:e.t+" "+e.t+" "+e.x+" "+(e.d||"")+" "+(e.s||"")+" "+gname(e.g)});});
 D.regs.forEach(function(r){items.push({kind:"r",ref:r,text:r.c+" "+r.c+" "+r.n+" "+r.note});});
 resAll().forEach(function(x){items.push({kind:"x",ref:x,text:[x.t,x.t,x.x,x.d,x.au,x.loc,x.mat,x.tech,(x.kw||[]).join(" "),(catById(x.cat)||{}).t].join(" ")});});
 var r=bm25(items,q,0.34).slice(0,15),m=$("main");
 var h='<div class="hero2" style="margin-bottom:16px"><h2>Kết quả cho “'+esc(q)+'”</h2></div>'+searchBox(q,"Tìm kiếm")+'<div style="height:16px"></div>';
 if(!r.length)h+='<div class="card empty"><b>Chưa tìm thấy nội dung đủ sát.</b><br>Thử từ khóa khác, hoặc đề xuất bổ sung ở tab "Đóng góp". Hệ thống không suy đoán khi không có dữ liệu.</div>';
 else h+=r.map(function(x){return x.d.kind==="e"?entryCard(x.d.ref):x.d.kind==="x"?resCard(x.d.ref):regCard(x.d.ref);}).join("");
 if(MY.length){
  var mi=[];MY.forEach(function(d){d.chunks.forEach(function(c){mi.push({doc:d.name,loc:c.loc,text:c.text});});});
  var mr=bm25(mi,q,0.5).slice(0,5);
  h+='<div class="sec-h"><h3>Trong tài liệu của tôi</h3><span>'+mr.length+' kết quả</span></div>'+(mr.length?mr.map(function(x){return resultCard(x.d,q);}).join(""):'<div class="card empty">Không có đoạn nào khớp.</div>');
 }
 m.innerHTML=h;bindSearch();
}

/* ---------- kho dữ liệu chung ---------- */
function snapRows(s){return s.docs.map(function(d){var o=d.data()||{},c={};for(var k in o)c[k]=o[k];c.id=d.id;return c;});}
function listen(name,set){
 var timer=setTimeout(function(){window.__dbnote="Chưa kết nối được kho đóng góp chung; đang hiển thị nội dung có sẵn.";var n=$("dbnote");if(n)n.textContent=window.__dbnote;},10000);
 try{db.collection(name).onSnapshot(function(s){clearTimeout(timer);set(snapRows(s));if(view==="home"||view==="group"||view==="review")render();else nav();},function(e){clearTimeout(timer);window.__dbnote="Không đọc được kho chung ("+(e&&e.code||"lỗi")+").";});}catch(e){clearTimeout(timer);}
}
async function initDb(){
 try{user=await claude.use("user");}catch(e){user=null;}
 try{db=await claude.use("db");}catch(e){db=null;}
 try{isAdmin=user?!!(await user.canEdit()):false;}catch(e){isAdmin=false;}
 try{isOwner=user?!!(await user.isOwner()):false;}catch(e){isOwner=false;}
 try{myId=user&&user.id?await user.id():null;}catch(e){myId=null;}
 try{var cw=user?await user.can("data.write"):null;canWrite=(cw===true)||isAdmin||isOwner;}catch(e){canWrite=isAdmin||isOwner;}
 role=isOwner?"chunhiem":isAdmin?"quanly":canWrite?"thanhvien":"khach";
 if(!db){role="khach";canWrite=false;window.__dbnote="Chế độ chỉ đọc: kho đóng góp chung chưa khả dụng trong lần xem này.";if(view==="home")render();else nav();return;}
 listen("approved",function(r){approved=r;});listen("pending",function(r){pending=r;});
}


var ft=document.getElementById("foot");if(ft){var goAb=function(e){if(e&&e.target&&e.target.closest&&e.target.closest("a"))return;view="about";render();window.scrollTo(0,0);};ft.onclick=goAb;ft.onkeydown=function(e){if(e.key==="Enter")goAb(e);};}
var homeLink=document.getElementById("home-link");if(homeLink){var goHome=function(){view="home";curG=null;var q=document.getElementById("q");if(q)q.value="";render();window.scrollTo(0,0);};homeLink.onclick=goHome;homeLink.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();goHome();}};}
var affI=0,affOff=false;

/* ---------- Trợ lý AI ---------- */
var chatH=[],chatBusy=false,sampleFn,apiOK=null;
var CHAT_SYS="Bạn là trợ lý AI của web \"Niu Phớt Diệt Nôm – Cẩm nang tra cứu dữ liệu Kiến trúc sư online\" (cẩm nang tra cứu dữ liệu Kiến trúc Việt Nam do Công ty Noron Group phát triển), hỗ trợ sinh viên, giảng viên và kiến trúc sư. Trả lời bằng tiếng Việt, ngắn gọn, rõ ràng, có thể gạch đầu dòng. Ưu tiên dùng TÀI LIỆU TRONG CẨM NANG được cung cấp; khi nêu văn bản phải ghi đúng số hiệu và trạng thái hiệu lực như trong tài liệu (hl=đang hiệu lực, sap=sắp có hiệu lực, thay=sắp bị thay thế, kt=cần kiểm tra, dt=dự thảo, hh=hết hiệu lực). Không bịa số hiệu, điều khoản hay con số. Nếu tài liệu không đủ, nói rõ cẩm nang chưa có dữ liệu và có thể trả lời theo kiến thức chung nhưng ghi rõ là chưa đối chiếu. Với nội dung pháp lý hoặc kỹ thuật quan trọng, nhắc người dùng đối chiếu văn bản gốc. Không dùng định dạng bảng. Khi dẫn nguồn ghi tên hoặc số hiệu văn bản, không ghi số thứ tự [1], [2] của tài liệu. Câu hỏi về web này hoặc người sáng lập: chỉ giới thiệu sơ bộ theo mục GIỚI THIỆU DỰ ÁN (tên người tạo ra web, đơn vị Noron Group), không nêu học vấn, nơi học, số điện thoại hay thông tin cá nhân khác. Số liên hệ chỉ đưa khi người hỏi muốn hợp tác, quảng cáo (mục HỢP TÁC, QUẢNG CÁO).";
var CTXN=9;
function chatCtx(q,pin){
 var items=[],KW={ly:"nguyên lý thiết kế",qt:"quy tắc quy chuẩn",sl:"số liệu kích thước",gt:"giáo trình sách tài liệu học",da:"đồ án tham khảo"};
 allEntries().forEach(function(e){items.push({kind:"e",ref:e,title:e.t||"",text:(e.x||"")+" "+(KW[e.k]||"")+" "+(e.g?gname(e.g):""),detail:e.d||"",m:/-0$/.test(e.id)?QP.ov:1});});
 D.regs.forEach(function(r){items.push({kind:"r",ref:r,title:r.c+" "+r.n,text:(r.note||"")+" "+(CD[r.cd]||"")+" "+(LOAI[r.loai]||""),m:!isCore(r)?QP.old:r.st==="hh"?QP.hh:1});});
 (D.steps||[]).forEach(function(st){items.push({kind:"s",ref:st,title:st.t,text:st.x+" quy trình thủ tục"});});
 try{var AB=D.about||{},ME0=AB.me||{};items.push({kind:"a",ref:{t:"Giới thiệu Niu Phớt Diệt Nôm",x:"Người tạo ra web: "+(ME0.ten||"")+". Đơn vị phát triển: Công ty Noron Group."},text:"giới thiệu về web này niu phớt diệt nôm là gì ai làm ai tạo ai lập người sáng lập sáng lập viên chủ dự án tác giả người tạo đơn vị phát triển noron group công ty mục đích "+(ME0.ten||"")+" sanh trường sanh ngô thế"});
  if(AB.quangcao)items.push({kind:"a",ref:{t:"Hợp tác, quảng cáo",x:"Liên hệ hợp tác, quảng cáo: "+AB.quangcao},text:"liên hệ hợp tác quảng cáo đặt quảng cáo tài trợ đồng hành "+AB.quangcao});}catch(e){}
 resAll().forEach(function(x){items.push({kind:"x",ref:x,title:x.t,text:[x.x,x.rt,x.au,x.y,x.era,x.loc,x.mat,x.tech,(x.kw||[]).join(" "),(catById(x.cat)||{}).t].join(" "),detail:x.d||""});});
 var hits=qRank(items,q);
 var codes=(q.match(/\d[\d\-\.]*[:\/]\d{2,4}/g)||[]).map(fold);
 if(codes.length){var ex=items.filter(function(it){return it.kind==="r"&&codes.some(function(c){return new RegExp("(^|[^0-9])"+c.replace(/[.*+?^${}()|[\]\\\/]/g,"\\$&")).test(fold(it.ref.c))})}).map(function(it){return {d:it,s:1e6}});
  ex.sort(function(a,b){return a.d.ref.c.length-b.d.ref.c.length});hits=ex.concat(hits.filter(function(h){return ex.every(function(e){return e.d!==h.d})}));}
 if(pin&&pin.length){var P=pinHits(pin);hits=P.concat(hits.filter(function(h){return P.every(function(p){return p.d.ref!==h.d.ref})}));}
 hits=hits.slice(0,CTXN);
 /* Máy chủ chỉ nhận 7.000 ký tự: mục đứng đầu lấy dài, mục sau lấy ngắn dần để không mục nào bị cắt mất */
 var cut=function(t,n){t=String(t||"").replace(/\n+/g," ");return t.length>n?t.slice(0,n)+"…":t;};
 var line=function(h,i,k){var X=Math.round((i<3?600:320)*k),Y=Math.round((i<2?900:i<4?350:0)*k),d=h.d,r=d.ref;
  if(d.kind==="r")return "["+(i+1)+"] VĂN BẢN "+r.c+" – "+r.n+" | trạng thái: "+r.st+(r.ef?" | "+r.ef:"")+(isCore(r)?"":" | KHO THAM KHẢO: tiêu chuẩn cũ chưa rà soát, có thể đã bị thay – phải nói rõ điều này nếu dùng")+(r.note?" | ghi chú: "+cut(r.note,X):"");
  if(d.kind==="s")return "["+(i+1)+"] QUY TRÌNH bước "+r.n+": "+r.t+" – "+cut(r.x,X);
  if(d.kind==="a")return r.t==="Hợp tác, quảng cáo"?"["+(i+1)+"] HỢP TÁC, QUẢNG CÁO: "+r.x:"["+(i+1)+"] GIỚI THIỆU DỰ ÁN: Niu Phớt Diệt Nôm – cẩm nang tra cứu dữ liệu kiến trúc Việt Nam miễn phí, tổ chức theo 11 danh mục tài nguyên số chuyên ngành kiến trúc; đơn vị phát triển: Công ty Noron Group. NGƯỜI TẠO RA WEB: "+((D.about||{}).me||{}).ten+". Chỉ giới thiệu sơ bộ như vậy; không nêu học vấn, nơi học, số điện thoại hay thông tin cá nhân khác về người sáng lập. Xem thêm: trang Giới thiệu (mục Tụi tui là ai).";
  if(d.kind==="x")return "["+(i+1)+"] TÀI NGUYÊN ("+((catById(r.cat)||{}).t||"")+"): "+r.t+" – "+cut(r.x,X)+(r.d&&Y?" CHI TIẾT: "+cut(r.d,Y):"")+" | NGUỒN: "+(r.src||"")+(r.url?" "+r.url:"")+" | trạng thái: "+((VS[r.vs]||VS.cho)[0]);
  return "["+(i+1)+"] MỤC "+(r.t||"")+": "+cut(r.x,X)+(r.d&&Y?" CHI TIẾT: "+cut(r.d,Y):"")+(r.s?" | NGUỒN: "+r.s:"");};
 var head="NGÀY HÔM NAY: "+vnToday().split("-").reverse().join("/")+"\n",k=1.6,ctx="";
 do{ctx=head+hits.map(function(h,i){return line(h,i,k)}).join("\n");k-=.15;}while(ctx.length>6900&&k>.2);
 return {hits:hits,ctx:hits.length?ctx.slice(0,6900):""};
}
/* Tài liệu gắn sẵn của câu hỏi gợi ý: id mục tra cứu, id văn bản hoặc "s<n>" (bước quy trình) */
function pinHits(pin){var o=[];(pin||[]).forEach(function(id){var m=/^s(\d+)$/.exec(id),x;
  if(m){x=(D.steps||[]).filter(function(st){return st.n==m[1]})[0];if(x)o.push({d:{kind:"s",ref:x},s:1e7});return;}
  x=regById(id);if(x){o.push({d:{kind:"r",ref:x},s:1e7});return;}
  x=entById(id);if(x){o.push({d:{kind:"e",ref:x},s:1e7});return;}
  x=resById(id);if(x)o.push({d:{kind:"x",ref:x},s:1e7});});return o;}
function chatRefs(hits){
 if(!hits.length)return "";
 var ico={r:"📜 ",s:"🧭 ",e:"📖 ",b:"📘 ",x:"🗂 ",a:"👋 "};
 return '<div class="refs"><span class="refs-h">Xem thêm</span>'+hits.slice(0,6).map(function(h){var d=h.d,r=d.ref,k=d.kind==="e"&&r.k==="gt"?"b":d.kind,lab=d.kind==="r"?r.c:d.kind==="s"?"Quy trình bước "+r.n:(r.t||"Mục");
  var a='<a href="#" data-k="'+k+'" data-i="'+esc(k==="r"?r.c:k==="b"?r.t:k==="x"?r.id:d.kind==="e"?(r.g||""):"")+'"'+((k==="e"||k==="b")?' data-e="'+esc(r.id)+'"':k==="s"?' data-e="st-'+esc(r.n)+'"':k==="r"?' data-e="rg-'+esc(r.id)+'"':'')+'>'+ico[k]+esc(String(lab).replace(/\s*\(.*?\)\s*$/,"").slice(0,52))+'</a>';
  if(k==="r"&&r.url&&/^https:\/\//.test(r.url))a+='<a class="rx" href="'+esc(r.url)+'" target="_blank" rel="noopener" title="Mở văn bản gốc">Văn bản gốc ↗</a>';
  else if(k==="x"&&r.url&&/^https:\/\//.test(r.url))a+='<a class="rx" href="'+esc(r.url)+'" target="_blank" rel="noopener">Nguồn ↗</a>';
  else if(k==="b"&&r.link&&/^https:\/\//.test(r.link))a+='<a class="rx" href="'+esc(r.link)+'" target="_blank" rel="noopener">'+(/google\.[a-z.]+\/search/.test(r.link)?'Tìm sách ↗':'Xem sách ↗')+'</a>';
  return '<span class="rf">'+a+'</span>';}).join("")+'</div>';
}
function mdLite(t){return esc(t).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/^#{1,4}\s*/gm,"");}
function chatAdd(role,html){var b=$("cbody"),d=document.createElement("div");d.className="cm "+role+" cm-in";d.innerHTML=html;b.appendChild(d);chatSmooth();return d;}
/* Chuyển động mượt cho khung Trợ lý AI: cuộn theo khung hình, chỉ tự cuộn khi người đọc đang ở cuối, chữ hiện dần */
var chatRAF=0,RM=false;try{RM=window.matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){}
function chatNear(){var b=$("cbody");return !b||b.scrollHeight-b.scrollTop-b.clientHeight<140;}
function chatScroll(force){if(chatRAF)return;chatRAF=requestAnimationFrame(function(){chatRAF=0;var b=$("cbody");if(b&&(force||chatNear()))b.scrollTop=b.scrollHeight;});}
function chatSmooth(){var b=$("cbody");if(!b)return;requestAnimationFrame(function(){try{b.scrollTo({top:b.scrollHeight,behavior:RM?"auto":"smooth"})}catch(e){b.scrollTop=b.scrollHeight}});}
function boxSet(box,html){box._h=html;if(box._r)return;box._r=requestAnimationFrame(function(){box._r=0;box.innerHTML=box._h;chatScroll();});}
/* Chữ hiện dần từng từ (nhẹ, không giật) cho câu gợi ý và lời chào */
function wordsIn(root,step){if(RM||!root)return;step=step||22;var d=0,max=1400;
 var walk=function(n){Array.prototype.slice.call(n.childNodes).forEach(function(c){
  if(c.nodeType===3){if(!c.nodeValue.trim())return;var f=document.createDocumentFragment();c.nodeValue.split(/(\s+)/).forEach(function(w){if(!w)return;if(/^\s+$/.test(w)){f.appendChild(document.createTextNode(w));return;}var sp=document.createElement("span");sp.className="wi";sp.style.animationDelay=Math.min(d,max)+"ms";d+=step;sp.textContent=w;f.appendChild(sp);});c.parentNode.replaceChild(f,c);}
  else if(c.nodeType===1&&!/^(SVG|SCRIPT|STYLE)$/i.test(c.nodeName))walk(c);});};walk(root);}
function typingHTML(t){return '<span class="typing" aria-label="'+esc(t)+'">'+COMPA+'<em>'+esc(t)+'</em></span>';}
function typeOut(box,text){return new Promise(function(res){if(RM||!text){box.innerHTML=mdLite(text||"");res();return;}var i=0,step=Math.max(2,Math.ceil(text.length/80));
 (function tick(){var j=Math.min(text.length,i+step),sp=text.indexOf(" ",j);i=(sp>0&&sp-j<12)?sp:j;box.innerHTML=mdLite(text.slice(0,i))+'<span class="caret"></span>';chatScroll();if(i<text.length)requestAnimationFrame(tick);else{box.innerHTML=mdLite(text);res();}})();});}
function chatRefClick(e){var a=e.target.closest("a[data-k]");if(!a)return;e.preventDefault();goRef(a.getAttribute("data-k"),a.getAttribute("data-i"),a.getAttribute("data-e"));}
function goRef(k,v,eid){
 var target=null;
 if(k==="r"){qF=v;statusF=loaiF=cdF=gF=yF=cqF=vfF="all";pageN=40;view="regs";target=eid&&/^rg-/.test(eid)?eid:null;}
 else if(k==="s"){view="steps";target=eid&&/^st-/.test(eid)?eid:null;}
 else if(k==="a"){view="about";}
 else if(k==="b"){var be=eid&&entById(eid);if(be&&be.g&&D.groups.some(function(x){return x.id===be.g})){curG=be.g;view="group";openEntry=be.id;target="en-"+be.id;}else{view="tools";toolCat="__gt";}}
 else if(k==="x"){var rx=resById(v);if(rx){curCat=rx.cat;view="cat";openRes=rx.id;resQ="";resG=resT="all";}}
 else{var g=D.groups.filter(function(x){return x.id===v})[0];if(g){curG=g.id;view="group";openEntry=eid||null;target=eid?"en-"+eid:null;}}
 try{chatToggle(false,true)}catch(e){}render();openEntry=null;
 if(k==="b"&&view==="tools"){var gi=$("gtq");if(gi){gi.value=String(v||"").replace(/\s*\(.*?\)\s*$/,"");gi.dispatchEvent(new Event("input"));}}
 var t=target&&document.getElementById(target);
 if(t){setTimeout(function(){t.scrollIntoView({behavior:"smooth",block:"start"});t.classList.remove("flash");void t.offsetWidth;t.classList.add("flash");var dd=t.querySelector("details");if(dd)dd.open=true;},80);}else if(k!=="x")window.scrollTo(0,0);}
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest(".rel a[data-k]");if(!a||a.closest("#cbody"))return;e.preventDefault();goRef(a.getAttribute("data-k"),a.getAttribute("data-i"));});
async function getSample(){if(sampleFn!==undefined)return sampleFn;sampleFn=null;try{if(typeof claude!=="undefined"&&claude.use)sampleFn=await claude.use("sample");}catch(e){sampleFn=null;}return sampleFn;}
async function askApi(q,ctx){
 if(apiOK===false||location.protocol==="file:")return null;
 var ctl=new AbortController(),tm=setTimeout(function(){ctl.abort()},45000);
 try{var r=await fetch("/api/chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({q:q,ctx:ctx,history:chatH.slice(-6)}),signal:ctl.signal});
  clearTimeout(tm);var ct=r.headers.get("content-type")||"";
  if(!r.ok||ct.indexOf("json")<0){if(r.status===404||ct.indexOf("json")<0)apiOK=false;return null;}
  var j=await r.json();apiOK=true;return j.answer||null;}catch(e){clearTimeout(tm);return null;}
}
async function askApiStream(q,ctx,onText){
 if(apiOK===false||location.protocol==="file:")return null;
 var ctl=new AbortController(),tm=setTimeout(function(){ctl.abort()},60000);
 try{var r=await fetch("/api/chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({q:q,ctx:ctx,history:chatH.slice(-6),stream:true}),signal:ctl.signal});
  var ct=r.headers.get("content-type")||"";
  if(r.status===429){clearTimeout(tm);var lj={};try{lj=await r.json()}catch(e){}return {limited:lj.message||"Bạn hỏi hơi nhanh, đợi một chút rồi hỏi tiếp nhé."};}
  if(!r.ok||ct.indexOf("event-stream")<0){clearTimeout(tm);if(r.status===404)apiOK=false;return null;}
  apiOK=true;var rd=r.body.getReader(),dec=new TextDecoder(),buf="",txt="",ev="",model="";
  for(;;){var x=await rd.read();if(x.done)break;buf+=dec.decode(x.value,{stream:true});var i;
   while((i=buf.indexOf("\n"))>=0){var line=buf.slice(0,i).replace(/\r$/,"");buf=buf.slice(i+1);
    if(line.indexOf("event:")===0){ev=line.slice(6).trim();continue;}
    if(line.indexOf("data:")===0){var d;try{d=JSON.parse(line.slice(5).trim())}catch(e){d=""}
     if(ev==="model")model=d;else if(!ev&&d!==""&&d!=null){txt+=String(d);onText(txt);}}
    if(line==="")ev="";}}
  clearTimeout(tm);return txt.trim()?{text:txt.trim(),model:model}:null;}catch(e){clearTimeout(tm);return null;}
}
async function chatSend(q){
 q=(q||"").trim();if(!q||chatBusy)return;chatBusy=true;var aiT0=Date.now();try{tnTrack({a:q})}catch(e){}$("csend").disabled=true;
 Array.prototype.forEach.call(document.querySelectorAll(".csug"),function(x){x.classList.add("out");setTimeout(function(){x.remove()},180)});
 chatAdd("u",esc(q));var box=chatAdd("a",typingHTML("Đang tra cứu cẩm nang"));var streamed=false;
 var fq0=sugPool().filter(function(f){return f.q===q})[0],c=chatCtx(q,fq0&&fq0.r),refs=chatRefs(c.hits),answer=null,via="";
 var userMsg="TÀI LIỆU TRONG CẨM NANG:\n"+(c.ctx||"(không tìm thấy mục liên quan)")+"\n\nCÂU HỎI: "+q;
 try{
  var sp=await getSample();
  if(sp){var msgs=[{role:"user",content:CHAT_SYS+"\n\n(Bắt đầu hội thoại)"},{role:"assistant",content:"Đã hiểu."}].concat(chatH.slice(-6)).concat([{role:"user",content:userMsg}]);
   var res=await sp(msgs,{cache:false,modelTier:"quick",onText:function(o){streamed=true;boxSet(box,mdLite(o.text||""));}});
   answer=res&&res.text;via="Claude";}
 }catch(e){answer=null;if(e&&e.code==="not_granted")sampleFn=null;}
 if(!answer){streamed=false;box.innerHTML=typingHTML("Đang suy nghĩ");var st=await askApiStream(q,c.ctx,function(t){streamed=true;boxSet(box,mdLite(t));});
  if(st&&st.limited){box.innerHTML='<span class="mut">⏳ '+esc(st.limited)+'</span>'+(c.hits.length?'\n\nTrong lúc chờ, các mục liên quan trong cẩm nang:'+refs:'');chatBusy=false;$("csend").disabled=false;chatSmooth();return;}
  if(st){answer=st.text;via=/claude/i.test(st.model)?"Claude":"Workers AI";}else{answer=await askApi(q,c.ctx);if(answer)via="Workers AI";}}
 if(answer){if(!streamed)await typeOut(box,answer);if(box._r){cancelAnimationFrame(box._r);box._r=0;}box.innerHTML=mdLite(answer)+'<div class="cm-x">'+refs+'<span class="via">Trả lời bởi AI ('+via+') dựa trên dữ liệu cẩm nang, có thể sai. Hãy đối chiếu văn bản gốc.</span></div>';chatScroll();try{aiRate(box,{q:q,ms:Date.now()-aiT0,via:via,refs:c.hits.length,len:answer.length,pinned:!!(fq0&&fq0.r),topic:fq0?fq0.t:"",type:fq0?fq0.y:""})}catch(e){}
  chatH.push({role:"user",content:q});chatH.push({role:"assistant",content:answer.slice(0,1500)});}
 else if(c.hits.length){box.innerHTML="Mình tìm thấy các mục liên quan trong cẩm nang:\n\n"+c.hits.slice(0,5).map(function(h){var d=h.d,r=d.ref;return d.kind==="r"?"• <b>"+esc(r.c)+"</b> – "+esc(r.n)+" ("+esc((ST[r.st]||ST.kt)[0])+")":d.kind==="s"?"• Quy trình bước "+r.n+": <b>"+esc(r.t)+"</b>":"• <b>"+esc(r.t||"")+"</b>: "+esc(String(r.x||"").slice(0,160))+"…";}).join("\n")+refs+'<span class="via">Chế độ tra cứu (AI chưa bật trên bản web này). Bấm vào mục để xem chi tiết.</span>';}
 else box.innerHTML="Cẩm nang chưa có dữ liệu khớp câu hỏi này. Bạn thử dùng từ khóa khác (ví dụ số hiệu văn bản, loại công trình), hoặc tra trong tab Văn bản.";
 chatBusy=false;$("csend").disabled=false;try{chatSug(fq0?fq0.t:"",q,fq0?fq0.y:"")}catch(e){}chatSmooth();
}
function chatToggle(on,fromPop){var p=$("cpanel");if(!p)return;if(!fromPop){try{if(on&&!p.classList.contains("on"))history.pushState({s:(history.state&&history.state.s)||navState(),y:window.scrollY,chat:1},"",location.hash);else if(!on&&history.state&&history.state.chat){history.back();return;}}catch(e){}}p.classList.toggle("on",on);$("cbtn").classList.toggle("hide",on);if(on)$("cbtn").classList.add("calm");document.body.classList.toggle("chat-open",on);if(on){if(!chatH.length&&!chatBusy){try{Array.prototype.forEach.call(document.querySelectorAll(".csug"),function(x){x.remove()});chatSug()}catch(e){}}setTimeout(function(){$("cq").focus()},50);}}
var sugSeen={},sugTopic="",sugType="";
var SUGY=["Nguyên lý","Quy chuẩn","Thủ tục","Tài liệu","Địa phương"],SUGYI={"Nguyên lý":"📐","Quy chuẩn":"📜","Thủ tục":"🧭","Tài liệu":"📘","Địa phương":"📍"};
function sugPool(){var F=(D.faq||[]);return F.length?F:[{t:"",q:"Xin phép xây nhà ở 3 tầng cần những gì?"},{t:"",q:"QCVN 06:2022 còn hiệu lực không?"}];}
function sugTopics(F){var T=[];F.forEach(function(f){if(f.t&&T.indexOf(f.t)<0)T.push(f.t)});return T;}
function sugBind(sg,exclude){
 Array.prototype.forEach.call(sg.querySelectorAll(".csug-q"),function(x){x.onclick=function(){chatSend(x.getAttribute("data-q"))};});
 Array.prototype.forEach.call(sg.querySelectorAll("[data-t]"),function(x){x.onclick=function(){sg.remove();chatSug(x.getAttribute("data-t"),undefined,sugType)};});
 Array.prototype.forEach.call(sg.querySelectorAll("[data-y]"),function(x){x.onclick=function(){sg.remove();chatSug(sugTopic,undefined,x.getAttribute("data-y"))};});
 Array.prototype.forEach.call(sg.querySelectorAll("[data-c]"),function(x){x.onclick=function(){var v=x.getAttribute("data-c").split("|");sg.remove();chatSug(v[0],undefined,v[1])};});
 var mo=sg.querySelector(".csug-more");if(mo)mo.onclick=function(){sg.remove();chatSug(sugTopic,exclude,sugType)};
 var mx=sg.querySelector(".csug-mx");if(mx)mx.onclick=function(){sg.remove();sugMatrix()};}
/* Ma trận: hàng = chủ đề, cột = dạng câu hỏi; bấm ô để xem các câu hỏi của ô đó */
function sugMatrix(){var F=sugPool(),T=sugTopics(F),sg=document.createElement("div");sg.className="csug";
 var n=function(t,y){return F.filter(function(f){return (!t||f.t===t)&&(!y||f.y===y)}).length};
 var h='<div class="csug-h"><span>Ma trận câu hỏi gợi ý · '+F.length+' câu</span></div><div class="smx"><table><thead><tr><th></th>'+SUGY.map(function(y){return '<th title="'+esc(y)+'">'+SUGYI[y]+'<small>'+esc(y)+'</small></th>'}).join("")+'</tr></thead><tbody>'
  +T.map(function(t){return '<tr><th><a href="#" data-c="'+esc(t)+'|">'+esc(t)+'</a></th>'+SUGY.map(function(y){var c=n(t,y);return c?'<td><button data-c="'+esc(t)+'|'+esc(y)+'">'+c+'</button></td>':'<td class="z">·</td>'}).join("")+'</tr>'}).join("")+'</tbody></table></div><button class="csug-more" data-t="">← Quay lại gợi ý</button>';
 sg.innerHTML=h;sugBind(sg);Array.prototype.forEach.call(sg.querySelectorAll("a[data-c]"),function(a){a.addEventListener("click",function(e){e.preventDefault()})});
 sg.querySelector(".csug-more").onclick=function(){sg.remove();chatSug(sugTopic,undefined,sugType)};
 $("cbody").appendChild(sg);try{wordsIn(sg)}catch(e){}chatSmooth();}
function chatSug(topic,exclude,type){var F=sugPool(),topics=sugTopics(F);
 if(topic===undefined){topic=(view==="group"&&curG)?((F.filter(function(f){return f.g===curG})[0]||{}).t||""):""}
 sugTopic=topic||"";sugType=type||"";
 var ok=function(f){return (!sugTopic||f.t===sugTopic)&&(!sugType||f.y===sugType)&&f.q!==exclude};
 var L=F.filter(function(f){return ok(f)&&!sugSeen[f.q]});
 if(L.length<3){F.forEach(function(f){if(ok(f))delete sugSeen[f.q]});L=F.filter(ok);}
 if(!L.length&&sugType){sugType="";L=F.filter(ok);}
 L=L.slice().sort(function(){return Math.random()-.5}).slice(0,3);L.forEach(function(f){sugSeen[f.q]=1});
 var sg=document.createElement("div");sg.className="csug";var cnt=function(y){return F.filter(function(f){return (!sugTopic||f.t===sugTopic)&&(!y||f.y===y)}).length};
 var head='<div class="csug-h"><span>'+(exclude?"Câu hỏi liên quan":"Gợi ý câu hỏi")+(sugTopic?' · '+esc(sugTopic):'')
  +'</span><details class="csug-f"'+(!exclude&&(sugTopic||sugType)?' open':'')+'><summary>Lọc theo chủ đề, dạng câu hỏi</summary>'+(exclude?'':'<span class="csug-tp">'+['<button data-t="" class="'+(!sugTopic?"on":"")+'">Tất cả</button>'].concat(topics.map(function(t){return '<button data-t="'+esc(t)+'" class="'+(sugTopic===t?"on":"")+'">'+esc(t)+'</button>'})).join("")+'</span>')
  +'<span class="csug-ty">'+['<button data-y="" class="'+(!sugType?"on":"")+'">Mọi dạng</button>'].concat(SUGY.filter(function(y){return cnt(y)}).map(function(y){return '<button data-y="'+esc(y)+'" class="'+(sugType===y?"on":"")+'">'+SUGYI[y]+' '+esc(y)+' <i>'+cnt(y)+'</i></button>'})).join("")+'</span></details></div>';
 sg.innerHTML=head+L.map(function(f){return '<button class="csug-q" data-q="'+esc(f.q)+'">'+(f.y?'<i>'+SUGYI[f.y]+'</i> ':'')+esc(f.q)+'</button>'}).join("")+'<span class="csug-act"><button class="csug-more">↻ Gợi ý khác</button><button class="csug-mx">▦ Ma trận '+F.length+' câu hỏi</button></span>';
 sugBind(sg,exclude);
 $("cbody").appendChild(sg);$("cbody").scrollTop=1e9;}
/* ---------- gian hàng Shopee: hiện sản phẩm mới gần như tức thì (qua /api/shop) ---------- */
var SHOP_CATS=[["Luyện thi vẽ (khối V, H)",/tượng|thạch cao|khối (trụ|hộp|chóp|cầu|tròn|mắt|mũi|thập)|ngũ quan|vạt mảng|phạt mảng|phát mảng|que đo|dây dọi|luyện thi/i],
 ["Túi – phụ kiện",/(^|\s)túi(\s|$)|ống nhựa đựng|ống đựng|cặp đựng|balo|ba lô|giá đỡ|lưới.*treo|hộp đựng bút/i],
 ["Sách",/(^|\W)sách(\W|$)|artbook|giáo trình|neufert/i],
 ["Mô hình kiến trúc",/mô hình|sa bàn|fomex|formex|foam|balsa|mica|bìa kính|bột cỏ|tiểu cảnh|diorama|figure|(^|\s)keo(\s|$)|dao (rọc|cắt)|lưỡi dao|que kem|que tre|tăm tre|cột nhựa/i],
 ["Bút – chì – gôm",/bút|chì|gôm|(^|\s)tẩy(\s|$)|di chì|tán chì|găng tay vẽ|than vẽ/i],
 ["Thước – bảng",/thước|bảng vẽ|bảng t(\s|$)|bảng hắt|bảng kê|bảng led|compa|ê ke|eke|bộ hình học/i],
 ["Giấy",/giấy|canson|sổ vẽ|sketchbook/i],["Màu – cọ",/màu|mực|(^|\s)cọ(\s|$)|cõ vẽ|palet|khay pha|bút lông/i]];
function shopName(n){n=String(n||"").replace(/\[[^\]]*\]|\{[^}]*\}/g," ").replace(/^[\s:;\-–|]+/,"").replace(/\s+/g," ").trim().replace(/[\s\-–|,.]+$/,"");
 if(n.length>72){var c=n.slice(0,72),k=Math.max(c.lastIndexOf(" – "),c.lastIndexOf(" - "),c.lastIndexOf(", "),c.lastIndexOf(" | "));c=k>25?c.slice(0,k):c.slice(0,c.lastIndexOf(" "));n=c.replace(/[\s\-–|,.]+$/,"");}
 return n.charAt(0).toUpperCase()+n.slice(1);}
function shopCode(l){return String(l||"").replace(/\/+$/,"").split("/").pop();}
function liveShop(){if(location.protocol==="file:")return;
 fetch("/api/shop").then(function(r){return r.ok?r.json():null}).then(function(j){if(!j||!j.items||!j.items.length||!D)return;
  var A=D.aff=D.aff||[],codes={},sids={},names={},ign={};A.forEach(function(a){codes[shopCode(a.link)]=1;if(a.sid)sids[a.sid]=1;if(a.goc)names[a.goc.toLowerCase().replace(/\W+/g,"")]=1;});
  (D.shopIgnore||[]).forEach(function(c){ign[shopCode(c)]=1});var n=0;
  j.items.forEach(function(it){var c=shopCode(it.link),nm=String(it.name||""),key=nm.toLowerCase().replace(/\W+/g,"");
   if(!/^https:\/\//.test(it.link)||codes[c]||ign[c]||(it.sid&&sids[it.sid])||names[key])return;
   var cat="Khác";for(var i=0;i<SHOP_CATS.length;i++)if(SHOP_CATS[i][1].test(nm)){cat=SHOP_CATS[i][0];break;}
   A.push({nhom:"chung",bo:"Dụng cụ, sách & vật liệu khác",loai:cat,ten:shopName(nm),mota:"",link:it.link,sid:it.sid,goc:nm,live:1});
   codes[c]=1;if(it.sid)sids[it.sid]=1;names[key]=1;n++;});
  if(n&&view==="tools")render();});}
/* ---------- điều hướng có lịch sử: nút Back quay về đúng trang trước ---------- */
var navLock=false,lastSearch="";
function navState(){return {sec:curSec||"",v:view,p:(typeof forumP!=="undefined"&&forumP)||"",g:curG||"",t:(typeof toolCat!=="undefined"&&toolCat)||"",d:(typeof doanG!=="undefined"&&doanG)||"",c:curCat||"",q:view==="search"?lastSearch:"",
 f:{qF:qF,gF:gF,vfF:vfF,statusF:statusF,loaiF:loaiF,cdF:cdF,yF:yF,cqF:cqF,sortF:sortF,pageN:pageN,khoF:khoF}};}
function navHash(s){var h="#/"+s.v;if(s.v==="group"&&s.g)h+="/"+s.g+(s.sec?"/"+encodeURIComponent(s.sec):"");else if(s.v==="tools"&&s.t)h+="/"+encodeURIComponent(s.t);else if(s.v==="doan"&&s.d)h+="/"+s.d;else if(s.v==="cat"&&s.c)h+="/"+s.c+(s.sec?"/"+encodeURIComponent(s.sec):"");else if(s.v==="search"&&s.q)h+="/"+encodeURIComponent(s.q);else if(s.v==="forum"&&s.p)h+="/"+s.p;return h;}
function navKey(s){return [s.v,s.g,s.t,s.d,s.c,s.q,s.p||"",s.sec||""].join("|");}
function pushNav(){if(navLock)return;var s=navState(),cur=history.state;
 if(cur&&cur.s&&!cur.chat&&navKey(cur.s)===navKey(s)){history.replaceState({s:s,y:window.scrollY},"",navHash(s));return;}
 if(cur&&cur.s&&!cur.chat){history.replaceState({s:cur.s,y:window.scrollY},"",location.hash);}
 if(!cur||!cur.s)history.replaceState({s:s,y:0},"",navHash(s));else history.pushState({s:s,y:0},"",navHash(s));}
function navApply(s,y){var pgG=null;navLock=true;try{
 view=s.v||"home";forumP=s.p||"";curG=s.g||null;curSec=s.sec||"";secOf=(s.v==="group"?s.g:s.v==="cat"?s.c:"")||"";secKeep=true;try{toolCat=s.t||null}catch(e){}try{doanG=s.d||null}catch(e){}curCat=s.c||null;
 if(s.f){qF=s.f.qF;gF=s.f.gF;vfF=s.f.vfF||"all";statusF=s.f.statusF;loaiF=s.f.loaiF;cdF=s.f.cdF;yF=s.f.yF;cqF=s.f.cqF;sortF=s.f.sortF;pageN=s.f.pageN||40;khoF=!!s.f.khoF;}
 pgG=pgPre();if(view==="search"&&s.q){view="home";_render();var q=document.getElementById("q");if(q){q.value=s.q;lastSearch=s.q;_showSearch();}else{_render();}}
 else _render();}catch(e){console.error(e)}navLock=false;try{themeBtn()}catch(e){}try{pgPost(pgG)}catch(e){}pgDir=1;
 setTimeout(function(){window.scrollTo(0,y||0)},30);}
function navFromHash(){var h=decodeURIComponent((location.hash||"").replace(/^#\/?/,"")),p=h.split("/"),v=p[0]||"home",a=p.slice(1).join("/");
 var ok={home:1,group:1,cat:1,calc:1,acc:1,admin:1,forum:1,"khao-sat":1,"thuc-nghiem":1,regs:1,steps:1,doan:1,tools:1,about:1,contrib:1,mine:1,search:1,review:1};if(!ok[v])v="home";
 var s=navState();s.v=v;s.g=v==="group"?a:"";s.t=v==="tools"?a:"";s.d=v==="doan"?a:"";s.c=v==="cat"?a:"";s.p=v==="forum"?a:"";s.q=v==="search"?a:"";s.sec="";
 if(v==="group"||v==="cat"){var pp=a.split("/");s.sec=pp[1]||"";if(v==="group")s.g=pp[0];else s.c=pp[0];a=pp[0];}
 if(v==="group"&&!(D.groups||[]).some(function(g){return g.id===a}))s.v="home";if(v==="cat"&&!(D.cats||[]).some(function(c){return c.id===a}))s.v="home";return s;}
window.addEventListener("popstate",function(e){var p=document.getElementById("cpanel");
 if(p&&p.classList.contains("on")){chatToggle(false,true);if(e.state&&e.state.chat)return;}
 if(e.state&&e.state.chat){chatToggle(true,true);return;}
 var st=e.state&&e.state.s?e.state:{s:navFromHash(),y:0};pgDir=e.state?-1:1;navApply(st.s,st.y);if(!e.state)try{history.replaceState({s:navState(),y:0},"",location.hash);}catch(x){}});
try{history.scrollRestoration="manual";}catch(e){}
var navScrollT=null;window.addEventListener("scroll",function(){clearTimeout(navScrollT);navScrollT=setTimeout(function(){try{var c=history.state;if(c&&c.s)history.replaceState({s:c.s,y:window.scrollY,chat:c.chat},"",location.hash);}catch(e){}},250);},{passive:true});
/* ---------- báo có phiên bản mới (tránh dùng bản cũ đang mở sẵn) ---------- */
var BUILD="__BUILD__";var BUILT="__BUILT__";
function updStamp(){var d=new Date(BUILT);if(isNaN(d))return "";try{return d.toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh",day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}).replace(",","")+" (giờ Việt Nam)";}catch(e){return "";}}
function checkUpdate(){if(BUILD.indexOf("__")===0||location.protocol==="file:")return;
 fetch("/version.txt?t="+Date.now(),{cache:"no-store"}).then(function(r){return r.ok?r.text():""}).then(function(v){v=(v||"").trim();
  if(v&&v!==BUILD&&!document.getElementById("updbar")){var b=document.createElement("div");b.id="updbar";b.className="updbar";
   b.innerHTML='Web vừa được cập nhật. <button>Tải lại để dùng bản mới</button>';b.querySelector("button").onclick=function(){location.reload()};document.body.appendChild(b);}}).catch(function(){});}
setInterval(checkUpdate,3*60*1000);document.addEventListener("visibilitychange",function(){if(!document.hidden)checkUpdate()});
function chatInit(){
 var b=document.createElement("button");b.id="cbtn";b.className="cbtn";b.innerHTML='<span class="cb-ic">'+ICS.spark+'</span><span class="cb-tx">Trợ lý AI</span><span class="wv" aria-hidden="true"><i></i><i></i><i></i></span>';b.setAttribute("aria-label","Mở Trợ lý AI");b.onclick=function(){chatToggle(true)};
 var p=document.createElement("div");p.id="cpanel";p.className="cpanel";p.setAttribute("role","dialog");p.setAttribute("aria-label","Trợ lý AI");
 p.innerHTML='<div class="chd"><div><b>Trợ lý AI Niu Phớt</b><small>Hỏi về quy chuẩn, tiêu chuẩn, thủ tục, thiết kế</small></div><button id="cx" aria-label="Đóng">×</button></div><div class="cbody" id="cbody"></div><div class="cin"><textarea id="cq" placeholder="Nhập câu hỏi…" rows="1"></textarea><button id="csend">Gửi</button></div><div class="cnote">AI có thể sai – đối chiếu văn bản gốc. Câu hỏi được ghi ẩn danh để đánh giá, cải thiện trợ lý.</div>';
 document.body.appendChild(b);document.body.appendChild(p);
 wordsIn(chatAdd("a","Chào bạn 👋 Mình là trợ lý AI của cẩm nang. Mình tra trong "+D.regs.length+" văn bản và các mục tra cứu của web rồi trả lời bạn. Bạn muốn hỏi gì?"));
 chatSug();
 $("cx").onclick=function(){chatToggle(false)};$("csend").onclick=function(){var v=$("cq").value;$("cq").value="";chatSend(v);};
 $("cq").onkeydown=function(e){if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();$("csend").click();}};
 $("cbody").addEventListener("click",chatRefClick);
 document.addEventListener("keydown",function(e){if(e.key==="Escape")chatToggle(false);});
}
var affOpen=false,affT=null;
function affPool(){var L=(D&&D.aff||[]).filter(function(a){return /^https?:\/\//.test(a.link||"")});
 var g=view==="group"?curG:null,P=L.filter(function(a){return g&&a.nhom===g}),O=L.filter(function(a){return !a.nhom||a.nhom==="chung"});var base=P.length?P.concat(O):O.length?O:L;return sachFirst(base);}
/* Ưu tiên sách: cứ 3 lượt gợi ý thì 2 lượt là sách (xen kẽ với dụng cụ khác) */
function sachFirst(L){var B=L.filter(function(a){return a.loai==="Sách"}),O=L.filter(function(a){return a.loai!=="Sách"});if(!B.length||!O.length)return L;
 var r=[],bi=0,oi=0,n=L.length;while(r.length<n){for(var k=0;k<2&&r.length<n;k++)r.push(B[bi++%B.length]);if(r.length<n)r.push(O[oi++%O.length]);if(oi>=O.length&&bi>=B.length&&r.length>=n)break;}
 var seen={},out=[];r.forEach(function(a){if(!seen[a.link]){seen[a.link]=1;out.push(a)}});return out.length?out:L;}
function dnShow(){if(document.getElementById("dnp"))return;var b=document.createElement("button");b.id="dnp";b.className="dnp";b.title="Ủng hộ vận hành web";
 b.innerHTML='<span class="dnp-ic">'+ICS.heart+'</span><span class="dnp-tx">Ủng hộ web</span>';document.body.appendChild(b);
 b.onclick=function(){affOpen=false;try{affPaint()}catch(e){}view="about";render();setTimeout(function(){var t=document.getElementById("ab-dn");if(t)window.scrollTo({top:t.getBoundingClientRect().top+window.scrollY-80,behavior:"smooth"});},60);};}
function affShow(){var el=document.getElementById("aff"),pool=affPool();
 if(!pool.length||affOff){if(el)el.remove();affOpen=false;document.body.classList.remove("afx-open");return;}
 if(!el){el=document.createElement("div");el.id="aff";el.className="afx";document.body.appendChild(el);
  el.innerHTML='<div class="afx-card" role="dialog" aria-label="Gợi ý dụng cụ"></div><button class="afx-pill" aria-expanded="false" title="Gợi ý dụng cụ học Kiến trúc"><span class="afx-ic">'+ICS.bag+'</span><span class="afx-tk"></span><span class="wv" aria-hidden="true"><i></i><i></i></span></button>';
  el.querySelector(".afx-pill").onclick=function(){affOpen=!affOpen;affPaint();};
  document.addEventListener("click",function(e){if(affOpen&&!el.contains(e.target)){affOpen=false;affPaint();}});
  if(!affT)affT=setInterval(function(){if(!affOpen&&!document.hidden&&document.getElementById("aff")){affI++;affPaint(true);}},5000);}
 affPaint();}
var fabT=null;window.addEventListener("scroll",function(){if(window.innerWidth>700)return;document.body.classList.add("fab-hide");clearTimeout(fabT);fabT=setTimeout(function(){document.body.classList.remove("fab-hide")},650);},{passive:true});
function mstripPaint(){var s=document.getElementById("mstrip");if(!s)return;var pool=affPool(),h="";
 if(pool.length&&view!=="tools"){var n=pool.length,a=pool[((affI%n)+n)%n];
  h+='<div class="ms-card"><span class="afx-ic">'+ICS.bag+'</span><div class="ms-tx"><small>Gợi ý dụng cụ · link tiếp thị</small><b>'+esc(a.ten||"")+'</b></div><a class="ms-go" href="'+esc(a.link)+'" target="_blank" rel="sponsored noopener">Xem ↗</a></div>';}
 h+='<div class="ms-row">'+(view!=="about"?'<button class="ms-dn" type="button"><span class="dnp-ic">'+ICS.heart+'</span>Ủng hộ web</button>':'')+(view!=="tools"&&pool.length?'<a href="#" class="ms-all">Tất cả sách &amp; dụng cụ →</a>':'')+'</div>';
 s.innerHTML=h;var d=s.querySelector(".ms-dn");if(d)d.onclick=function(){var p=document.getElementById("dnp");if(p)p.click();};
 var al=s.querySelector(".ms-all");if(al)al.onclick=function(e){e.preventDefault();view="tools";toolCat=null;render();window.scrollTo(0,0);};}
function affPaint(tick){var el=document.getElementById("aff");if(!el)return;var pool=affPool();if(!pool.length)return;
 var n=pool.length,k=((affI%n)+n)%n,a=pool[k],tk=el.querySelector(".afx-tk");
 if(tick&&affI%3===1){el.classList.add("peek");clearTimeout(el._p);el._p=setTimeout(function(){el.classList.remove("peek")},4600);}
 tk.textContent=a.ten||"";el.classList.toggle("open",affOpen);document.body.classList.toggle("afx-open",affOpen);el.querySelector(".afx-pill").setAttribute("aria-expanded",affOpen?"true":"false");
 var c=el.querySelector(".afx-card");
 c.innerHTML='<div class="afx-hd"><span>Gợi ý dụng cụ · link tiếp thị</span><button class="afx-x" title="Thu gọn" aria-label="Thu gọn">×</button></div><div class="afx-t">'+esc(a.ten||"")+'</div>'+(a.mota?'<div class="afx-d">'+esc(a.mota)+'</div>':'')+'<div class="afx-row"><a class="afx-go" href="'+esc(a.link)+'" target="_blank" rel="sponsored noopener">'+(a.gia?esc(a.gia)+' · ':'')+'Mua trên Shopee ↗</a>'+(n>1?'<span class="afx-nav"><button data-d="-1" aria-label="Trước">‹</button><small>'+(k+1)+'/'+n+'</small><button data-d="1" aria-label="Sau">›</button></span>':'')+'</div><div class="afx-ft"><a href="#" class="afx-all">Xem cả danh sách →</a><a href="#" class="afx-off">Ẩn gợi ý</a></div>';
 c.querySelector(".afx-x").onclick=function(e){e.stopPropagation();affOpen=false;affPaint();};
 Array.prototype.forEach.call(c.querySelectorAll(".afx-nav button"),function(b){b.onclick=function(e){e.stopPropagation();affI+=+b.getAttribute("data-d");affPaint();};});
 c.querySelector(".afx-all").onclick=function(e){e.preventDefault();affOpen=false;view="tools";render();window.scrollTo(0,0);};
 c.querySelector(".afx-off").onclick=function(e){e.preventDefault();affOff=true;el.remove();};
 try{mstripPaint()}catch(e){}}
/* ---------- Công cụ khảo sát người dùng: khảo sát (PL1), thực nghiệm (PL3, PL4), đánh giá trợ lý AI ---------- */
function lsGet(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
var RSID=lsGet("rs_sid","")||("s"+Date.now().toString(36)+Math.random().toString(36).slice(2,6));lsSet("rs_sid",RSID);
var RS_BOT="https://niuphotdietnom-bot.truongsanh1610.workers.dev/research";   /* kho dữ liệu nghiên cứu trên bot Cloudflare (bot/worker.js) */
function rsSend(kind,data,pid){var body={kind:kind,data:data,pid:pid||"",sid:RSID};
 var keep=function(){var q=lsGet("rs_queue",[]);q.push(body);lsSet("rs_queue",q.slice(-200));};
 if(location.protocol==="file:"||apiOK===false&&typeof claude!=="undefined"){keep();return Promise.resolve(false);}
 var post=function(u){return fetch(u,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}).then(function(r){if(!r.ok)throw 0;return true});};
 return post(RS_BOT).catch(function(){return post("/api/research")}).catch(function(){keep();return false;});}
function rsFlush(){var q=lsGet("rs_queue",[]);if(!q.length)return;lsSet("rs_queue",[]);q.forEach(function(b){rsSend(b.kind,b.data,b.pid)});}
function rsDownload(){var q=lsGet("rs_queue",[]);var a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(q,null,1)],{type:"application/json"}));a.download="du-lieu-nghien-cuu.json";a.click();}
/* --- Đánh giá câu trả lời AI (thang 0–3) --- */
function aiRate(box,info){rsSend("ai",info,TN&&TN.pid);
 var d=document.createElement("div");d.className="ai-rate";d.innerHTML='<span>Câu trả lời có đúng nhu cầu?</span>'+[["0","Không"],["1","Chưa đủ"],["2","Phần lớn"],["3","Đầy đủ"]].map(function(x){return '<button data-v="'+x[0]+'">'+x[1]+'</button>'}).join("");
 box.appendChild(d);Array.prototype.forEach.call(d.querySelectorAll("button"),function(b){b.onclick=function(){var v=+b.getAttribute("data-v");rsSend("ai",{q:info.q,rating:v,ms:info.ms,via:info.via,refs:info.refs},TN&&TN.pid);d.innerHTML='<span>Cảm ơn bạn đã đánh giá ('+v+'/3).</span>';};});}
/* --- Phiếu khảo sát --- */
var CATN=["Thể loại công trình và công trình tham khảo","Văn bản pháp luật, quy chuẩn, tiêu chuẩn","Sách, bài báo, tài liệu chuyên ngành","Đồ án môn học, đồ án tốt nghiệp","Công nghệ và giải pháp kỹ thuật","Vật liệu và giải pháp cấu tạo","Dự án và công trình tiêu biểu","Trường phái, phong cách, trào lưu","Giảng viên, chuyên gia, tác giả","Hình ảnh, bản vẽ, mô hình","Quy hoạch, đô thị, cảnh quan"];
var SV=[{s:"A. Thông tin người tham gia"},
 {id:"a1",t:"Bạn thuộc nhóm nào?",ty:"r",o:["Sinh viên kiến trúc","Giảng viên / nhà nghiên cứu","Kiến trúc sư đang hành nghề","Nhóm khác"],req:1},
 {id:"a2",t:"Số năm học tập hoặc kinh nghiệm trong lĩnh vực kiến trúc",ty:"r",o:["Dưới 1 năm","1 – 3 năm","3 – 5 năm","5 – 10 năm","Trên 10 năm"],req:1},
 {id:"a3",t:"Công việc / mục đích sử dụng tài nguyên thường xuyên của bạn",ty:"t"},
 {s:"B. Tần suất và mục đích tìm kiếm"},
 {id:"b1",t:"Bạn tìm kiếm tài nguyên kiến trúc bao lâu một lần?",ty:"r",o:["Hằng ngày","Vài lần mỗi tuần","Vài lần mỗi tháng","Không thường xuyên"],req:1},
 {id:"b2",t:"Mục đích tìm kiếm (chọn nhiều)",ty:"c",o:["Học tập","Làm đồ án","Nghiên cứu","Thiết kế công trình","Tìm vật liệu, giải pháp kỹ thuật","Mục đích khác"]},
 {s:"C. Nhóm tài nguyên thường tìm kiếm"},
 {id:"c1",t:"Mức độ quan trọng của từng nhóm tài nguyên với bạn (1 = không quan trọng, 5 = rất quan trọng)",ty:"m",o:CATN},
 {id:"c2",t:"Bạn thường tìm theo đặc điểm nào? (chọn nhiều)",ty:"c",o:["Loại hình công trình","Vật liệu","Không gian","Công nghệ","Địa điểm","Khí hậu","Từ khóa"]},
 {s:"D. Nguồn và phương thức tìm kiếm"},
 {id:"d1",t:"Nguồn bạn thường dùng (chọn nhiều)",ty:"c",o:["Google","Pinterest","ArchDaily / Dezeen","Behance","Facebook, nhóm chuyên ngành","Thư viện trường","Sách in","Thư viện Pháp luật / cổng văn bản","Chatbot AI (ChatGPT, Claude…)","Khác"]},
 {id:"d2",t:"Cách tìm bạn thường áp dụng (chọn nhiều)",ty:"c",o:["Gõ từ khóa","Duyệt theo danh mục","Hỏi thầy cô, bạn bè","Hỏi chatbot AI","Xem lại tài liệu đã lưu"]},
 {id:"d3",t:"Mức độ tin cậy của bạn với các nguồn hiện tại",ty:"l"},
 {s:"E. Khó khăn khi tìm kiếm (1 = hoàn toàn không đồng ý, 5 = hoàn toàn đồng ý)"},
 {id:"e",ty:"m",t:"Bạn gặp những khó khăn sau ở mức nào?",o:["Khó tìm được tài nguyên phù hợp","Kết quả quá nhiều hoặc không chính xác","Thiếu thông tin mô tả","Khó xác định nguồn gốc tài liệu","Phải tìm trên nhiều nền tảng khác nhau"]},
 {s:"F. Nhu cầu đối với hệ thống tra cứu (1 – 5)"},
 {id:"f",ty:"m",t:"Bạn đồng ý ở mức nào?",o:["Tôi muốn tìm kiếm theo nhiều thuộc tính","Tôi cần hệ thống phân loại rõ ràng","11 danh mục cấp 1 của web dễ hiểu và phù hợp","Tôi cần tìm văn bản theo loại hình công trình và lĩnh vực","Tôi cần biết nguồn, tình trạng hiệu lực và thông tin do robot đề xuất","Tôi muốn xem các tài nguyên có liên quan","Tôi cần thông tin nguồn và bản quyền","Tôi sẵn sàng dùng một nền tảng tra cứu kiến trúc chuyên biệt","Tôi có nhu cầu dùng trợ lý AI để hỏi đáp, tìm kiếm, tổng hợp","Trợ lý AI cần dẫn nguồn cho mỗi câu trả lời","Tôi sẵn sàng dùng trợ lý AI trong học tập, nghiên cứu, hành nghề"]},
 {id:"f2",t:"Bạn muốn trợ lý AI hỗ trợ loại câu hỏi nào?",ty:"t"},
 {id:"g",t:"Góp ý khác cho nền tảng (không bắt buộc)",ty:"t"}];
function lik(name,val){return '<span class="lk">'+[1,2,3,4,5].map(function(v){return '<label><input type="radio" name="'+name+'" value="'+v+'"'+(val==v?' checked':'')+'><i>'+v+'</i></label>'}).join("")+'</span>';}
function survey(m){var done=lsGet("rs_survey_done",0);
 var h='<div class="hero2"><h2>Khảo sát nhu cầu tra cứu tài nguyên số kiến trúc</h2><p class="mut" style="margin:6px 0 0">Phục vụ nghiên cứu mô hình tổ chức tài nguyên số chuyên ngành kiến trúc trên nền tảng Niu Phớt Diệt Nôm. Ẩn danh, không thu họ tên, email. Khoảng 5 phút.</p></div>';
 if(done)h+='<div class="notice" style="margin:0 0 12px"><i>✓</i><div>Bạn đã gửi phiếu trên thiết bị này. Cảm ơn bạn! Có thể gửi lại nếu muốn sửa câu trả lời.</div></div>';
 h+='<form id="svf" class="card svf">'+SV.map(function(q){if(q.s)return '<h3 class="sv-s">'+esc(q.s)+'</h3>';
  var b='<div class="sv-q" data-id="'+q.id+'"><div class="sv-t">'+esc(q.t)+(q.req?' <b class="req">*</b>':'')+'</div>';
  if(q.ty==="r"||q.ty==="c")b+='<div class="sv-o">'+q.o.map(function(o,i){return '<label><input type="'+(q.ty==="r"?"radio":"checkbox")+'" name="'+q.id+'" value="'+esc(o)+'"> '+esc(o)+'</label>'}).join("")+'</div>';
  else if(q.ty==="t")b+='<textarea name="'+q.id+'" maxlength="800" rows="2"></textarea>';
  else if(q.ty==="l")b+=lik(q.id);
  else if(q.ty==="m")b+='<div class="sv-m">'+q.o.map(function(o,i){return '<div class="sv-mr"><span>'+esc(o)+'</span>'+lik(q.id+"_"+i)+'</div>'}).join("")+'</div>';
  return b+'</div>';}).join("")+'<div class="sv-act"><button class="btn p" type="submit">Gửi phiếu khảo sát</button><span id="svmsg" class="mut"></span></div></form>';
 m.innerHTML=h;
 $("svf").onsubmit=function(e){e.preventDefault();var f=e.target,out={},miss=[];
  SV.forEach(function(q){if(!q.id)return;
   if(q.ty==="r"){var c=f.querySelector('input[name="'+q.id+'"]:checked');out[q.id]=c?c.value:"";if(q.req&&!c)miss.push(q.t);}
   else if(q.ty==="c")out[q.id]=Array.prototype.map.call(f.querySelectorAll('input[name="'+q.id+'"]:checked'),function(x){return x.value});
   else if(q.ty==="t")out[q.id]=(f.querySelector('[name="'+q.id+'"]').value||"").trim();
   else if(q.ty==="l"){var c2=f.querySelector('input[name="'+q.id+'"]:checked');out[q.id]=c2?+c2.value:null;}
   else if(q.ty==="m")q.o.forEach(function(o,i){var c3=f.querySelector('input[name="'+q.id+"_"+i+'"]:checked');out[q.id+"_"+(i+1)]=c3?+c3.value:null;});});
  if(miss.length){$("svmsg").textContent="Vui lòng trả lời: "+miss.join("; ");return;}
  $("svmsg").textContent="Đang gửi…";rsSend("survey",out).then(function(ok){lsSet("rs_survey_done",1);
   m.innerHTML='<div class="card" style="text-align:center;padding:30px"><h2>Cảm ơn bạn! 🙏</h2><p>'+(ok?'Phiếu đã được ghi nhận.':'Phiếu được lưu tạm trên máy và sẽ tự gửi khi có kết nối.')+'</p><p><a href="#/thuc-nghiem">Tham gia tiếp thực nghiệm tra cứu →</a></p></div>';});};}
/* --- Thực nghiệm tra cứu --- */
var TN=lsGet("rs_tn",null);
function tnSave(){lsSet("rs_tn",TN);}
function tnTrack(ev){if(!TN||TN.i<0||TN.i>=TN.tasks.length||!TN.t0)return;var L=TN.log;ev.t=Math.round((Date.now()-TN.t0)/1000);var last=L[L.length-1];
 if(ev.v&&last&&last.v===ev.v&&last.g===ev.g)return;L.push(ev);if(L.length>80)L.shift();tnSave();tnBar();}
function tnBar(){var el=$("tnbar");if(!TN||TN.i<0||TN.i>=TN.tasks.length){if(el)el.remove();return;}
 if(!el){el=document.createElement("div");el.id="tnbar";document.body.appendChild(el);}
 var T=TN.tasks[TN.i],sec=TN.t0?Math.round((Date.now()-TN.t0)/1000):0;
 el.className=TN.min?"min":"";el.innerHTML='<div class="tn-h" id="tnh" title="Bấm để thu gọn / mở"><b>Nhiệm vụ '+(TN.i+1)+'/'+TN.tasks.length+' <small>'+(TN.min?"▴":"▾")+'</small></b><span class="tn-tm" id="tntm">'+(TN.t0?Math.floor(sec/60)+":"+("0"+sec%60).slice(-2):"chưa bắt đầu")+'</span></div><div class="tn-q">'+esc(T.q)+'</div>'
  +(TN.t0?'<div class="tn-a"><input id="tnans" placeholder="Ghi kết quả bạn tìm được (tên, số hiệu…)"><button class="btn sm p" id="tnok">Đã tìm thấy</button><button class="btn sm" id="tnskip">Bỏ qua</button></div>':'<div class="tn-a"><button class="btn sm p" id="tngo">Bắt đầu tính giờ</button><span class="mut">'+(TN.method==="1"?"Dùng công cụ bạn quen dùng (Google…), sau đó quay lại ghi kết quả.":"Dùng web Niu Phớt Diệt Nôm để tìm.")+'</span></div>');
 if($("tngo"))$("tngo").onclick=function(){TN.t0=Date.now();TN.log=[];tnSave();tnBar();};
 $("tnh").onclick=function(){TN.min=!TN.min;tnSave();tnBar();};
 var fin=function(ok){var ans=($("tnans")&&$("tnans").value||"").trim(),sec2=Math.round((Date.now()-TN.t0)/1000);
  var L=TN.log||[],rec={method:TN.method,grp:TN.grp,task:T.id,q:T.q,ref:T.ref,done:ok?1:0,answer:ans,sec:sec2,start:new Date(TN.t0).toISOString(),searches:L.filter(function(x){return x.s}).length,views:L.filter(function(x){return x.v}).length,ai:L.filter(function(x){return x.a}).length,path:L.map(function(x){return x.s?"tìm:"+x.s:x.a?"AI:"+x.a.slice(0,40):x.v+(x.g?"/"+x.g:"")}).join(" > ").slice(0,900)};
  rsSend("task",rec,TN.pid);TN.done.push({task:T.id,sec:sec2,done:rec.done});TN.i++;TN.t0=0;TN.log=[];tnSave();
  if(TN.i>=TN.tasks.length){tnBar();view="thuc-nghiem";render();window.scrollTo(0,0);}else tnBar();};
 if($("tnok"))$("tnok").onclick=function(){if(!($("tnans").value||"").trim()){$("tnans").focus();$("tnans").placeholder="Ghi ngắn kết quả trước khi bấm";return;}fin(true);};
 if($("tnskip"))$("tnskip").onclick=function(){fin(false);};}
setInterval(function(){var e=$("tntm");if(e&&TN&&TN.t0){var s2=Math.round((Date.now()-TN.t0)/1000);e.textContent=Math.floor(s2/60)+":"+("0"+s2%60).slice(-2);}},1000);
var PL4=["Hệ thống phân loại dễ hiểu","Tôi dễ dàng xác định danh mục cần tìm","Tôi tìm thấy tài nguyên nhanh chóng","Thông tin mô tả giúp tôi hiểu rõ tài nguyên","Tôi có thể xác định nguồn gốc tài nguyên","Các chức năng tra cứu thuận tiện","Tôi mong muốn tiếp tục sử dụng nền tảng","Trợ lý AI trả lời hữu ích (nếu đã dùng)","Trợ lý AI dẫn nguồn giúp tôi kiểm chứng (nếu đã dùng)","Tôi tin cậy câu trả lời của trợ lý AI (nếu đã dùng)"];
function tnView(m){var Ts=D.tasks||[];
 var h='<div class="hero2"><h2>Thực nghiệm tra cứu</h2><p class="mut" style="margin:6px 0 0">Bạn sẽ làm '+Ts.length+' nhiệm vụ tìm kiếm ngắn. Web tự ghi thời gian và các bước tìm (ẩn danh) để đánh giá hiệu quả tra cứu. Có thể làm theo phương thức 1 (công cụ bạn quen dùng) hoặc 2 (web Niu Phớt Diệt Nôm).</p></div>';
 if(TN&&TN.i>=0&&TN.i<TN.tasks.length){h+='<div class="card"><p>Đang làm nhiệm vụ <b>'+(TN.i+1)+'/'+TN.tasks.length+'</b> (mã '+esc(TN.pid)+', phương thức '+TN.method+'). Khung nhiệm vụ ở góc màn hình – bạn có thể đi khắp web để tìm.</p><button class="btn" id="tnquit">Dừng thực nghiệm</button></div>';}
 else if(TN&&TN.i>=TN.tasks.length&&!TN.post){h+='<form id="pl4" class="card svf"><h3 class="sv-s">Phiếu đánh giá sau thực nghiệm (1 = hoàn toàn không đồng ý, 5 = hoàn toàn đồng ý)</h3><div class="sv-m">'+PL4.map(function(o,i){return '<div class="sv-mr"><span>'+esc(o)+'</span>'+lik("p"+i)+'</div>'}).join("")+'</div><div class="sv-q"><div class="sv-t">Điểm thuận lợi, hạn chế, đề xuất</div><textarea name="pt" rows="3" maxlength="1000"></textarea></div><div class="sv-act"><button class="btn p">Gửi đánh giá</button></div></form>';}
 else{if(TN&&TN.post)h+='<div class="notice" style="margin:0 0 12px"><i>✓</i><div>Bạn đã hoàn thành thực nghiệm (mã '+esc(TN.pid)+'). Cảm ơn bạn! Có thể làm lại với phương thức khác.</div></div>';
  h+='<form id="tnf" class="card svf"><div class="sv-q"><div class="sv-t">Mã người tham gia <b class="req">*</b></div><input name="pid" maxlength="20" placeholder="Do người hướng dẫn cấp, ví dụ SV01" value="'+esc(TN&&TN.pid||"")+'"></div>'
  +'<div class="sv-q"><div class="sv-t">Nhóm đối tượng <b class="req">*</b></div><div class="sv-o">'+["Sinh viên kiến trúc","Giảng viên / nhà nghiên cứu","Kiến trúc sư"].map(function(o){return '<label><input type="radio" name="grp" value="'+o+'"> '+o+'</label>'}).join("")+'</div></div>'
  +'<div class="sv-q"><div class="sv-t">Phương thức tra cứu <b class="req">*</b></div><div class="sv-o"><label><input type="radio" name="method" value="1"> 1 – Công cụ thông thường bạn đang dùng</label><label><input type="radio" name="method" value="2"> 2 – Web Niu Phớt Diệt Nôm</label></div></div>'
  +'<div class="sv-act"><button class="btn p">Bắt đầu</button><span id="tnmsg" class="mut"></span></div></form>';
  h+='<details class="ly-more"><summary><span class="lm-o">Danh sách nhiệm vụ & đáp án tham chiếu (cho người hướng dẫn)</span><span class="lm-c">Thu gọn</span></summary><div class="ly-d"><ol>'+Ts.map(function(t){return '<li><b>'+esc(t.q)+'</b><br><span class="mut">Đáp án: '+esc(t.ref)+'</span></li>'}).join("")+'</ol></div></details>';}
 var q=lsGet("rs_queue",[]);if(q.length)h+='<p class="note">Có '+q.length+' bản ghi đang lưu tạm trên máy này (chưa gửi được). <a href="#" id="rsdl">Tải xuống</a> · <a href="#" id="rsfl">Gửi lại</a></p>';
 m.innerHTML=h;
 if($("tnquit"))$("tnquit").onclick=function(){TN=null;tnSave();tnBar();render();};
 if($("rsdl"))$("rsdl").onclick=function(e){e.preventDefault();rsDownload();};if($("rsfl"))$("rsfl").onclick=function(e){e.preventDefault();rsFlush();setTimeout(render,1500);};
 if($("tnf"))$("tnf").onsubmit=function(e){e.preventDefault();var f=e.target,pid=f.pid.value.trim(),g=f.querySelector('[name=grp]:checked'),mt=f.querySelector('[name=method]:checked');
  if(!pid||!g||!mt){$("tnmsg").textContent="Điền đủ mã, nhóm và phương thức.";return;}
  TN={pid:pid,grp:g.value,method:mt.value,tasks:Ts.map(function(t){return {id:t.id,q:t.q,ref:t.ref}}),i:0,t0:0,log:[],done:[],post:0};tnSave();view="home";render();tnBar();window.scrollTo(0,0);};
 if($("pl4"))$("pl4").onsubmit=function(e){e.preventDefault();var f=e.target,out={method:TN.method,grp:TN.grp,tasks:TN.done};PL4.forEach(function(o,i){var c=f.querySelector('[name="p'+i+'"]:checked');out["p"+(i+1)]=c?+c.value:null;});out.note=(f.pt.value||"").trim();
  rsSend("post",out,TN.pid).then(function(){TN.post=1;tnSave();render();window.scrollTo(0,0);});};}
setTimeout(function(){try{rsFlush();tnBar();}catch(e){}},1500);
(function(){var b=document.createElement("button");b.id="totop";b.className="totop";b.setAttribute("aria-label","Lên đầu trang");b.textContent="↑";document.body.appendChild(b);b.onclick=function(){window.scrollTo({top:0,behavior:"smooth"})};window.addEventListener("scroll",function(){b.classList.toggle("on",window.scrollY>600)},{passive:true});})();
idbAll().then(function(a){MY=a||[];});
acctLoad();
fetch("data.json").then(function(r){return r.json();}).then(function(j){
 D=j;autoSt(D.regs);try{if(location.hash&&location.hash.length>2){var s0=navFromHash();navApply(s0,0);history.replaceState({s:navState(),y:0},"",location.hash);}else render();}catch(e){render();}try{chatInit();}catch(e){console.error(e)}
 try{liveShop()}catch(e){}
 if(typeof claude!=="undefined"&&claude.use)initDb();
}).catch(function(){$("main").innerHTML='<div class="card">Không tải được dữ liệu.</div>';});
/* ---------- Tài khoản (Gmail, Facebook) và tài liệu cộng đồng ---------- */
var ME=null,AUTH={google:false,facebook:false};
var KIND_NAME={"tai-lieu":"Tài liệu","giao-trinh":"Giáo trình","cong-trinh":"Công trình","hinh-anh":"Hình ảnh","so-lieu":"Số liệu","van-ban":"Văn bản","khac":"Khác"};
var ERR_MSG={"chua-cau-hinh":"Đăng nhập chưa được bật trên web này.","trang-thai":"Phiên đăng nhập đã hết hạn, bạn thử lại nhé.","google":"Không đăng nhập được bằng Gmail, thử lại sau.","facebook":"Không đăng nhập được bằng Facebook, thử lại sau.","may-chu":"Máy chủ đang bận, thử lại sau."};
function acctLoad(){return fetch("/api/me").then(function(r){return r.json()}).then(function(j){ME=j.user||null;AUTH=j.auth||AUTH;acctPaint();puLink();if(view==="acc")acctView($("main"));else if(view==="admin")adminView($("main"));}).catch(function(){ME=null;acctPaint();});}
function acctPaint(){var el=$("acct");if(!el)return;
 if(ME){el.innerHTML='<button class="acct-btn acct-av" id="acctgo" title="Tài khoản" aria-haspopup="true">'+(ME.avatar?'<img src="'+esc(ME.avatar)+'" alt="">':'<span class="acct-ph">'+esc((ME.name||"?").charAt(0))+'</span>')+'</button>';
  $("acctgo").onclick=function(e){e.stopPropagation();acctMenu();};}
 else{el.innerHTML='<button class="acct-btn acct-in" id="acctgo">Đăng nhập</button>';$("acctgo").onclick=loginModal;}}
function acctMenu(){var o=$("acctmenu");if(o){o.remove();return;}
 var d=document.createElement("div");d.id="acctmenu";d.className="acct-menu";
 d.innerHTML='<div class="am-who"><b>'+esc(ME.name||"Thành viên")+'</b><span>'+(ME.provider==="google"?"Gmail":"Facebook")+'</span></div>'+(ME.admin?'<button data-a="adm" class="am-adm">Quản trị web</button>':'')+'<button data-a="ct" class="am-ct">＋ Thêm tư liệu cá nhân</button><button data-a="acc">Tài liệu của tôi</button><a href="/auth/logout">Đăng xuất</a>';
 $("acct").appendChild(d);
 Array.prototype.forEach.call(d.querySelectorAll("button"),function(b){b.onclick=function(){d.remove();var da=b.getAttribute("data-a");view=da==="ct"?"contrib":da==="adm"?"admin":"acc";render();window.scrollTo(0,0);};});
 setTimeout(function(){document.addEventListener("click",function f(){var x=$("acctmenu");if(x)x.remove();document.removeEventListener("click",f)})},0);}
var G_LOGO='<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.4-4.8 7.1l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.4z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
var F_LOGO='<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>';
function loginBody(){
 var h='<div class="lg-logo"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V10l7-5 7 5v11"/><path d="M10 21v-5h4v5"/></svg></div><h3 class="lg-t">Chào mừng bạn</h3><p class="lg-sub">Đăng nhập để lưu và quản lý tài liệu của riêng bạn</p>';
 h+=AUTH.google?'<a class="lg-btn" href="/auth/google">'+G_LOGO+'<span>Tiếp tục với Google</span></a>':'<div class="lg-btn lg-off">'+G_LOGO+'<span>Google – sắp có</span></div>';
 if(AUTH.facebook)h+='<a class="lg-btn" href="/auth/facebook">'+F_LOGO+'<span>Tiếp tục với Facebook</span></a>';
 h+='<p class="lg-s">Bằng việc tiếp tục, bạn đồng ý với <a href="#/about" data-lg="x">Điều khoản sử dụng</a> và <a href="#/about" data-lg="x">Chính sách bảo mật</a> của Niu Phớt Diệt Nôm.</p>';
 return h;}
function loginModal(){var o=$("lgm");if(o)o.remove();
 var d=document.createElement("div");d.id="lgm";d.className="lg-back";d.innerHTML='<div class="lg-box" role="dialog" aria-modal="true"><button class="lg-x" aria-label="Đóng">×</button>'+loginBody()+'</div>';
 document.body.appendChild(d);var close=function(){d.remove();document.removeEventListener("keydown",k)};
 var k=function(e){if(e.key==="Escape")close()};document.addEventListener("keydown",k);
 d.onclick=function(e){if(e.target===d||e.target.className==="lg-x"||e.target.getAttribute("data-lg"))close()};}
function acctView(m){
 var q=new URLSearchParams((location.hash.split("?")[1])||""),err=q.get("err");
 var h=ME?'<div class="hero2"><h2>Tài liệu của tôi</h2></div>':'';
 if(err)h+='<div class="notice" style="margin:0 0 12px"><i>!</i><div>'+esc(ERR_MSG[err]||"Có lỗi, thử lại sau.")+'</div></div>';
 if(!ME){
  h+='<div class="card acct-card lg-inline">'+loginBody()+'</div>';
 } else {
  h+='<div class="card acct-cta"><div><b>Thêm tư liệu cá nhân của bạn</b><span>Giáo trình, công trình, hình ảnh, số liệu bạn thêm vào sẽ được lưu cho bạn, và giúp sinh viên, kiến trúc sư khác tìm thấy nếu được duyệt.</span></div><button class="btn p" id="acctgo2" type="button">＋ Thêm tư liệu</button></div>'+'<div class="card acct-card"><div class="acct-me">'+(ME.avatar?'<img src="'+esc(ME.avatar)+'" alt="">':'')+'<div><b>'+esc(ME.name||"Thành viên")+'</b><span class="mut">Đăng nhập bằng '+(ME.provider==="google"?"Gmail":"Facebook")+'</span></div></div>'
   +'<div class="acct-btns"><a class="btn" href="/auth/logout">Đăng xuất</a><button class="btn" id="acctdel" style="color:#b03a2e">Xóa tài khoản và dữ liệu</button></div></div>'
   +'<div class="card acct-card" style="margin-top:14px">'+puBox()+'</div>'
   +'<h3 class="sv-s" style="margin-top:20px">Tài liệu và đóng góp của tôi</h3><div id="mylist" class="mut">'+typingHTML("Đang tải")+'</div>';
  h+=ME.admin?'<p style="margin:18px 0 0"><button class="btn" id="goadm" type="button">Mở trang quản trị</button></p>':'<p class="mut" style="font-size:12.5px;margin:22px 0 0">Bạn là chủ web? <a href="#" id="claimadm">Nhận quyền quản trị</a> – mã xác nhận sẽ gửi vào Telegram của chủ web.</p>';
 }
 m.innerHTML=h;puPaintAll();
 if(ME){
  fetch("/api/mine").then(function(r){return r.json()}).then(function(j){var L=j.items||[];
   $("mylist").innerHTML=L.length?L.map(function(x){var st=x.status==="ok"?'<span class="bd b-ok">Đã đăng</span>':x.status==="tu-choi"?'<span class="bd b-hh">Chưa đăng</span>':'<span class="bd b-cho">Chờ duyệt</span>';
    return '<div class="card mine-row"><div><b>'+esc(x.title)+'</b><div class="mut" style="font-size:12.5px">'+esc(KIND_NAME[x.kind]||"Tài liệu")+' · '+esc((catById(x.cat)||{}).t||"")+' · '+esc(String(x.created||"").slice(0,10))+'</div></div><div class="mine-act">'+st+' <button class="btn sm" data-del="'+esc(x.id)+'">Xóa</button></div></div>'}).join(""):'<p class="mut">Bạn chưa lưu tài liệu nào.</p>';
   Array.prototype.forEach.call(m.querySelectorAll("[data-del]"),function(b){b.onclick=function(){if(!confirm("Xóa tài liệu này?"))return;fetch("/api/item-delete",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:b.getAttribute("data-del")})}).then(function(){acctView(m)})};});
  }).catch(function(){$("mylist").textContent="Chưa tải được danh sách, thử lại sau."});
  $("acctgo2").onclick=function(){view="contrib";render();window.scrollTo(0,0);};
  if($("goadm"))$("goadm").onclick=function(){view="admin";render();window.scrollTo(0,0);};
  if($("claimadm"))$("claimadm").onclick=function(e){e.preventDefault();var a=this;a.textContent="Đang gửi…";fetch("/api/admin-claim",{method:"POST"}).then(function(r){return r.json()}).then(function(j){a.parentNode.innerHTML=j.ok?"Đã gửi mã vào Telegram của chủ web. Trong Telegram, gõ lệnh /admin kèm mã đó, rồi tải lại trang này.":"Chưa gửi được, thử lại sau.";}).catch(function(){a.textContent="Chưa gửi được, thử lại sau.";});};
  $("acctdel").onclick=function(){if(!confirm("Xóa tài khoản và toàn bộ tài liệu của bạn? Không thể hoàn tác."))return;fetch("/api/account-delete",{method:"POST"}).then(function(){ME=null;acctPaint();view="home";render();});};
 }
}
/* ---------- Ô quảng cáo ở các trang trong: cùng kiểu chạy như trang chủ, ưu tiên nội dung hợp danh mục ---------- */
var SAD1={"sach":1,"thu-vien":1,"chuyen-gia":2,"du-an":3,"phong-cach":3,"vat-lieu":4,"cong-nghe":5,"do-an":5,"tools":5,"van-ban":0,"quy-hoach":0,"the-loai":3};
var sadHide=false;
function sadCtx(){if(view==="cat")return curCat;if(view==="group")return "the-loai";if(view==="regs"||view==="steps")return "van-ban";if(view==="doan")return "do-an";if(view==="tools")return "tools";return "";}
function stripAd(){var old=$("hbn");if(old&&view!=="home")(old.closest(".hbn-w")||old).remove();
 var k=sadCtx();if(!k||sadHide||!D||!(k in SAD1))return;
 var L=adList().filter(function(a){return !a.cat||a.cat===k});L=L.filter(function(a){return a.cat===k}).concat(L.filter(function(a){return a.cat!==k}));
 var w=document.createElement("div");w.className="hbn-w";w.innerHTML=adBox(L,1)+'<button class="hbn-x" aria-label="Ẩn quảng cáo" title="Ẩn quảng cáo">×</button>';
 var m=$("main");m.insertBefore(w,m.firstChild);adI=0;adStart(m);
 w.querySelector(".hbn-x").onclick=function(){sadHide=true;clearInterval(adTimer);w.remove()};}
/* ---------- Hộp quảng cáo nổi góc trái: luôn hiện ở mọi trang như các nút Trợ lý AI / Ủng hộ / gian hàng (bấm × để ẩn) ---------- */
var miniHide=false,miniT=null,miniI=0,miniL=[];
function miniItem(a){return a.house?{t:a.t,lg:a.logo||"img/noron-group.png",house:1}:{t:a.mini||a.ten||"Quảng cáo",lg:a.logo||a.img||"",href:/^(https:\/\/|#\/)/.test(a.link||"")?a.link:""};}
function adSee(){var b=$("hbn"),B=document.body;if(!b||!window.IntersectionObserver)return;B.classList.add("ad-see");new IntersectionObserver(function(e,o){if(!document.body.contains(b)){o.disconnect();return;}B.classList.toggle("ad-see",e[0].isIntersecting);},{threshold:.2}).observe(b);}
function miniSync(){if(!$("hbn"))document.body.classList.remove("ad-see");var el=$("hbmini");
 if(!D||miniHide){if(el)el.classList.remove("on");clearInterval(miniT);miniT=null;return;}
 miniL=adList().map(miniItem);if(!miniL.length)return;
 if(!el){el=document.createElement("div");el.id="hbmini";el.className="hbmini";
  el.innerHTML='<button class="hbm-go" type="button"><span class="hbm-ic">'+ico("📣")+'</span><span class="hbm-tx"><small>Quảng cáo</small><b></b></span></button><button class="hbm-x" type="button" aria-label="Ẩn quảng cáo">×</button>';
  document.body.appendChild(el);
  el.querySelector(".hbm-go").onclick=function(){var c=miniL[miniI%miniL.length];if(!c)return;
   if(c.house){view="about";render();setTimeout(function(){var t=$("ab-qc");if(t)t.scrollIntoView({behavior:"smooth"})},60);}else if(/^#\//.test(c.href)){location.hash=c.href.replace(/^#/,"");try{navApply(navFromHash(),0)}catch(_){}window.scrollTo(0,0);}else if(c.href)window.open(c.href,"_blank","noopener");};
  el.querySelector(".hbm-x").onclick=function(){miniHide=true;el.classList.remove("on");clearInterval(miniT);miniT=null;};}
 var fill=function(){var c=miniL[miniI%miniL.length];if(!c)return;var t=el.querySelector("b"),ic=el.querySelector(".hbm-ic"),k=c.lg+"|"+c.t;
  if(el.getAttribute("data-k")===k)return;el.setAttribute("data-k",k);
  ic.innerHTML=c.lg?'<img src="'+esc(c.lg)+'" alt="">':ico("📣");ic.classList.toggle("lg",!!c.lg);
  t.textContent=c.t;t.classList.remove("in");void t.offsetWidth;t.classList.add("in");};
 fill();requestAnimationFrame(function(){el.classList.add("on")});
 if(!miniT)miniT=setInterval(function(){miniI++;fill();},3500);}
window.addEventListener("scroll",function(){try{miniSync()}catch(e){}},{passive:true});
/* ---------- Thông báo đẩy (Web Push, miễn phí): nhận tin cả khi đã đóng web ---------- */
var PU={sub:null,topics:[],ready:false,login:false};
var PU_T=[["vb","Văn bản mới","Khi web có văn bản pháp luật, quy chuẩn mới"],["ev","Sự kiện","Sự kiện mới + nhắc trước giờ sự kiện bạn bấm Quan tâm"],["fr","Diễn đàn","Có người nhắn trong chủ đề bạn tham gia"]];
function puHost(){return /(^|\.)pages\.dev$|^localhost$|^127\./.test(location.hostname);}
function puOK(){return puHost()&&"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;}
function puKey(s){var b=atob(s.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((s.length+3)%4)),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a;}
function puApi(o){return fetch("/api/push",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(o)}).then(function(r){return r.json()});}
function puLoad(){if(!puOK())return Promise.resolve();return navigator.serviceWorker.ready.then(function(r){return r.pushManager.getSubscription()}).then(function(sub){PU.sub=sub;if(!sub){PU.ready=true;return;}
 return puApi({action:"get",endpoint:sub.endpoint}).then(function(j){PU.login=!!j.login;if(j.on)PU.topics=j.topics;else return puApi({action:"sub",sub:sub.toJSON(),topics:["vb","ev","fr"]}).then(function(k){PU.topics=k.topics||[]});});}).catch(function(){}).then(function(){PU.ready=true;});}
function puOn(topics){return fetch("/api/push").then(function(r){return r.json()}).then(function(k){if(!k.key)throw new Error("key");
 return navigator.serviceWorker.ready.then(function(r){return r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:puKey(k.key)})});}).then(function(sub){PU.sub=sub;return puApi({action:"sub",sub:sub.toJSON(),topics:topics||["vb","ev","fr"]});}).then(function(j){if(!j.ok)throw new Error("sub");PU.topics=j.topics||[];return j;});}
function puOff(){var s=PU.sub;PU.sub=null;PU.topics=[];if(!s)return Promise.resolve();return puApi({action:"unsub",endpoint:s.endpoint}).catch(function(){}).then(function(){return s.unsubscribe()}).catch(function(){});}
function puBox(){return '<div class="pu-box" data-pu="1"><p class="mut" style="margin:0">Đang kiểm tra thông báo…</p></div>';}
function puPaintAll(){Array.prototype.forEach.call(document.querySelectorAll("[data-pu]"),puPaint);}
function puPaint(el){var h='<div class="pu-h">Thông báo trên điện thoại / máy tính</div>';
 if(!puHost()){el.innerHTML=h+'<p class="mut pu-p">Thông báo chỉ có trên web chính thức <a href="https://niuphotdietnom.pages.dev" target="_blank" rel="noopener">niuphotdietnom.pages.dev</a>.</p>';return;}
 if(!puOK()){el.innerHTML=h+(appIOS()&&!appStandalone()?'<p class="pu-p">Trên iPhone/iPad: cài web lên màn hình chính trước (Safari → nút <b>Chia sẻ</b> → <b>"Thêm vào MH chính"</b>), rồi mở web từ biểu tượng đó để bật thông báo. Cần iOS 16.4 trở lên.</p>':'<p class="mut pu-p">Trình duyệt này chưa hỗ trợ thông báo đẩy. Hãy dùng Chrome, Edge, Firefox hoặc Safari bản mới.</p>');return;}
 if(!PU.ready){el.innerHTML=h+'<p class="mut pu-p">Đang kiểm tra…</p>';puLoad().then(function(){puPaint(el)});return;}
 if(Notification.permission==="denied"){el.innerHTML=h+'<p class="pu-p">Bạn đã chặn thông báo của web này. Mở cài đặt trang web (biểu tượng ổ khóa cạnh địa chỉ, hoặc Cài đặt → Thông báo trên điện thoại), cho phép Thông báo rồi tải lại trang.</p>';return;}
 if(!PU.sub){el.innerHTML=h+'<p class="pu-p">Nhận tin ngay cả khi đã đóng web: văn bản mới, sự kiện sắp diễn ra, tin nhắn diễn đàn. Miễn phí, tắt lúc nào cũng được.</p><button class="btn p sm" type="button" data-pua="on">Bật thông báo</button>';}
 else el.innerHTML=h+'<p class="pu-p pu-okl">Đã bật trên thiết bị này. Chọn loại tin muốn nhận:</p>'+PU_T.map(function(t){var dis=t[0]==="fr"&&!ME;return '<label class="pu-t'+(dis?' dis':'')+'"><input type="checkbox" data-put="'+t[0]+'"'+(PU.topics.indexOf(t[0])>=0&&!dis?' checked':'')+(dis?' disabled':'')+'><span><b>'+t[1]+'</b><small>'+t[2]+(dis?' – cần đăng nhập':'')+'</small></span></label>'}).join("")+'<div class="pu-row"><button class="btn sm" type="button" data-pua="test">Gửi thử</button><button class="btn sm" type="button" data-pua="off">Tắt thông báo</button></div>';
 el.onclick=function(e){var a=e.target.getAttribute&&e.target.getAttribute("data-pua");if(!a)return;var b=e.target;b.disabled=true;
  if(a==="on"){b.textContent="Đang bật…";Notification.requestPermission().then(function(p){if(p!=="granted")return puPaintAll();return puOn().then(function(){puPaintAll();puApi({action:"test",endpoint:PU.sub.endpoint});});}).catch(function(){b.disabled=false;b.textContent="Chưa bật được, thử lại";});}
  if(a==="off")puOff().then(puPaintAll);
  if(a==="test"){puApi({action:"test",endpoint:PU.sub.endpoint}).then(function(j){b.textContent=j.ok?"Đã gửi – chờ vài giây":"Chưa gửi được";setTimeout(function(){b.disabled=false;b.textContent="Gửi thử"},4000);});}};
 el.onchange=function(e){if(!e.target.getAttribute("data-put")||!PU.sub)return;var t=[].map.call(el.querySelectorAll("[data-put]:checked"),function(x){return x.getAttribute("data-put")});
  puApi({action:"sub",sub:PU.sub.toJSON(),topics:t}).then(function(j){if(j.ok)PU.topics=j.topics||t;});};}
// Đăng nhập xong: gắn thiết bị đã bật thông báo với tài khoản (để nhận tin diễn đàn, nhắc sự kiện)
function puLink(){if(!puOK()||!ME)return;puLoad().then(function(){if(!PU.sub||PU.login)return;var t=PU.topics.indexOf("fr")<0?PU.topics.concat(["fr"]):PU.topics;
 puApi({action:"sub",sub:PU.sub.toJSON(),topics:t}).then(function(j){if(j.ok){PU.topics=j.topics||t;PU.login=true;}puPaintAll();});});}
if(puHost()&&"serviceWorker" in navigator)navigator.serviceWorker.addEventListener("message",function(e){var d=e.data||{};if(d.type==="nd-nav"&&d.url){var u=new URL(d.url,location.href);if(u.origin===location.origin)location.hash=u.hash||"#/home";}});
/* ---------- Ứng dụng cài trên điện thoại (PWA) + dùng khi mất mạng ---------- */
var appDefer=null;
function appStandalone(){try{return window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}catch(e){return false}}
function appIOS(){return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)}
function appHidden(){try{return localStorage.getItem("nd_app_x")==="1"}catch(e){return false}}
function appCard(){
 if(appStandalone()||appHidden())return "";
 if(appDefer)return '<div class="appcard" id="appcard"><span class="ap-ic">'+ico("📲")+'</span><div><b>Cài Niu Phớt Diệt Nôm lên điện thoại</b><span>Mở nhanh từ màn hình chính, đọc được cả khi mất mạng.</span></div><button class="btn p sm" id="apgo" type="button">Cài đặt</button><button class="ap-x" id="apx" type="button" aria-label="Ẩn">×</button></div>';
 if(appIOS())return '<div class="appcard" id="appcard"><span class="ap-ic">'+ico("📲")+'</span><div><b>Cài lên iPhone/iPad</b><span>Trong Safari, bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên lên) rồi chọn <b>"Thêm vào MH chính"</b>.</span></div><button class="ap-x" id="apx" type="button" aria-label="Ẩn">×</button></div>';
 return "";}
function appBind(){var g=$("apgo"),x=$("apx");
 if(g)g.onclick=function(){if(!appDefer)return;appDefer.prompt();appDefer.userChoice.then(function(){appDefer=null;var c=$("appcard");if(c)c.remove();});};
 if(x)x.onclick=function(){try{localStorage.setItem("nd_app_x","1")}catch(e){}var c=$("appcard");if(c)c.remove();};}
function appPaint(){var slot=$("appslot");if(!slot)return;slot.innerHTML=appCard();appBind();}
window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();appDefer=e;appPaint();});
window.addEventListener("appinstalled",function(){appDefer=null;var c=$("appcard");if(c)c.remove();});
try{if("serviceWorker" in navigator&&/(^|\.)pages\.dev$|^localhost$|^127\./.test(location.hostname))window.addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){});});}catch(e){}
/* ---------- Theo dõi văn bản / nhóm công trình / tỉnh + chuông "Có gì mới" (lưu trong trình duyệt, miễn phí) ---------- */
var FL={r:{},g:{},p:{}};
function flLoad(){try{var j=JSON.parse(localStorage.getItem("nd_fl")||"null");if(j&&j.r)FL=j;}catch(e){}}
function flSave(){try{localStorage.setItem("nd_fl",JSON.stringify(FL))}catch(e){}}
function flRegSnap(r){return {st:r.st||"",ef:r.ef||""};}
function flIds(fn){return (D.regs||[]).filter(fn).map(function(r){return r.id});}
function flGroupIds(g){return flIds(function(r){return r.g.indexOf(g)>=0});}
function flProvIds(p){return flIds(function(r){return r.tinh===p});}
function flStar(id){var on=!!FL.r[id];return '<button class="fl-star'+(on?" on":"")+'" type="button" data-fr="'+esc(id)+'" title="'+(on?"Bỏ theo dõi":"Theo dõi văn bản này – báo khi đổi trạng thái hoặc hiệu lực")+'" aria-label="Theo dõi văn bản">'+(on?"★ Đang theo dõi":"☆ Theo dõi")+'</button>';}
function flName(kind,id){if(kind==="r"){var r=regById(id);return r?r.c:id;}if(kind==="g"){var g=(D.groups||[]).filter(function(x){return x.id===id})[0];return g?g.name:id;}return id;}
function flChanges(){var out=[],ST_N={hl:"Đang hiệu lực",sap:"Sắp có hiệu lực",thay:"Sắp bị thay thế",kt:"Cần kiểm tra",dt:"Dự thảo",hh:"Hết hiệu lực"};
 Object.keys(FL.r).forEach(function(id){var r=regById(id),sn=FL.r[id];if(!r)return;
  if((r.st||"")!==sn.st)out.push({k:"r",id:id,t:r.c,x:"Trạng thái: "+(ST_N[sn.st]||sn.st||"–")+" → "+(ST_N[r.st]||r.st)});
  else if((r.ef||"")!==sn.ef)out.push({k:"r",id:id,t:r.c,x:"Hiệu lực: "+(sn.ef||"–")+" → "+(r.ef||"–")});});
 [["g",flGroupIds],["p",flProvIds]].forEach(function(P){Object.keys(FL[P[0]]).forEach(function(id){var old=FL[P[0]][id],now=P[1](id);
  now.filter(function(x){return old.indexOf(x)<0}).forEach(function(rid){var r=regById(rid);if(r)out.push({k:"n",id:rid,t:r.c,x:"Văn bản mới trong "+(P[0]==="g"?"nhóm ":"")+flName(P[0],id)+": "+String(r.n||"").slice(0,90)});});});});
 try{JSON.parse(localStorage.getItem("nd_ev")||"[]").forEach(function(e){var t=evTime(e.s),dt=t-Date.now();if(dt>-3600e3&&dt<24*3600e3)out.unshift({k:"ev",id:e.id,t:"🎙 "+e.t,x:(dt>0?"Sắp diễn ra lúc ":"Đang diễn ra – bắt đầu ")+fDate(e.s)});});}catch(e){}
 var seen={};return out.filter(function(c){var k=c.k+c.id+c.x;if(seen[k])return false;seen[k]=1;return true;});}
function flMarkSeen(){Object.keys(FL.r).forEach(function(id){var r=regById(id);if(r)FL.r[id]=flRegSnap(r);});
 Object.keys(FL.g).forEach(function(id){FL.g[id]=flGroupIds(id);});Object.keys(FL.p).forEach(function(id){FL.p[id]=flProvIds(id);});flSave();}
function flCount(){return Object.keys(FL.r).length+Object.keys(FL.g).length+Object.keys(FL.p).length;}
function flBell(){var b=$("flbell");if(!b){var a=$("acct");if(!a)return;b=document.createElement("button");b.id="flbell";b.type="button";b.className="fl-bell";b.setAttribute("aria-label","Theo dõi và thông báo");a.parentNode.insertBefore(b,a);b.onclick=flPanel;}
 var n=flChanges().length;b.innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>'+(n?'<b>'+(n>9?"9+":n)+'</b>':'');b.title=n?n+" thay đổi mới trong mục bạn theo dõi":"Theo dõi văn bản: bấm ☆ trên văn bản, nhóm công trình hoặc tỉnh";}
function flToggle(kind,id){if(FL[kind][id])delete FL[kind][id];else FL[kind][id]=kind==="r"?flRegSnap(regById(id)||{}):(kind==="g"?flGroupIds(id):flProvIds(id));flSave();flRefresh();}
function flRefresh(){Array.prototype.forEach.call(document.querySelectorAll(".fl-star"),function(b){var id=b.getAttribute("data-fr"),on=!!FL.r[id];b.classList.toggle("on",on);b.textContent=on?"★ Đang theo dõi":"☆ Theo dõi";});
 Array.prototype.forEach.call(document.querySelectorAll(".fl-btn"),function(b){var k=b.getAttribute("data-fk"),id=b.getAttribute("data-fid"),on=!!FL[k][id];b.classList.toggle("on",on);b.textContent=on?"★ Đang theo dõi":"☆ Theo dõi "+(k==="g"?"nhóm này":"tỉnh này");});flBell();}
function flPost(){Array.prototype.forEach.call(document.querySelectorAll(".fl-btn"),function(b){b.remove()});var h=document.querySelector("#main .hero2"),k=null,id=null;
 if(view==="group"&&curG){k="g";id=curG;}else if(view==="regs"&&cqF&&cqF!=="all"&&cqF!=="tq"){k="p";id=cqF;}
 if(!h||!k)return;var b=document.createElement("button");b.type="button";b.className="fl-btn";b.setAttribute("data-fk",k);b.setAttribute("data-fid",id);h.appendChild(b);flRefresh();}
function flPanel(){var o=$("flm");if(o)o.remove();var ch=flChanges(),d=document.createElement("div");d.id="flm";d.className="lg-back";
 var items=[];["r","g","p"].forEach(function(k){Object.keys(FL[k]).forEach(function(id){items.push({k:k,id:id})})});
 var canN="Notification" in window,perm=canN?Notification.permission:"denied";
 d.innerHTML='<div class="lg-box fl-box" role="dialog" aria-modal="true"><button class="lg-x" aria-label="Đóng">×</button><h3 class="lg-t" style="text-align:left">Theo dõi của bạn</h3>'
  +(ch.length?'<div class="fl-h">Có gì mới ('+ch.length+')</div>'+ch.map(function(c){return '<a href="#" class="fl-it" data-k="'+c.k+'" data-id="'+esc(c.id)+'"><b>'+esc(c.t)+'</b><span>'+esc(c.x)+'</span></a>'}).join("")+'<button class="btn sm" id="flseen" type="button" style="margin:8px 0 14px">Đánh dấu đã xem</button>'
   :'<p class="mut" style="margin:0 0 12px">'+(items.length?"Chưa có thay đổi nào trong các mục bạn theo dõi.":"Bạn chưa theo dõi mục nào. Bấm ☆ Theo dõi trên một văn bản, nhóm công trình hoặc tỉnh – khi trạng thái, hiệu lực đổi hoặc có văn bản mới, chuông sẽ báo.")+'</p>')
  +(items.length?'<div class="fl-h">Đang theo dõi ('+items.length+')</div><div class="fl-list">'+items.map(function(x){return '<div class="fl-row"><span>'+({r:"📜 ",g:"🏛 ",p:"📍 "}[x.k])+esc(flName(x.k,x.id))+'</span><button type="button" data-un="'+x.k+'|'+esc(x.id)+'" aria-label="Bỏ theo dõi">×</button></div>'}).join("")+'</div>':'')
  +'<p class="mut" style="font-size:12px;margin:12px 0 14px">Danh sách theo dõi lưu ngay trong trình duyệt này, không cần đăng nhập.</p>'+puBox()+'</div>';
 document.body.appendChild(d);puPaintAll();var close=function(){d.remove()};
 d.onclick=function(e){if(e.target===d||e.target.className==="lg-x")close();
  var un=e.target.getAttribute&&e.target.getAttribute("data-un");if(un){var a=un.split("|");delete FL[a[0]][a.slice(1).join("|")];flSave();flRefresh();flPanel();return;}
  var it=e.target.closest&&e.target.closest(".fl-it");if(it){e.preventDefault();close();var k=it.getAttribute("data-k"),id=it.getAttribute("data-id");if(k==="ev"){goForum(id);return;}var r=regById(id);if(r){qF=r.c;statusF=loaiF=cdF=gF=yF=cqF=vfF="all";pageN=40;view="regs";render();window.scrollTo(0,0);}return;}
  if(e.target.id==="flseen"){flMarkSeen();flBell();flPanel();}
  if(e.target.id==="flnotif"){Notification.requestPermission().then(function(){flPanel();flNotify();});}};}
function flNotify(){try{if(!("Notification" in window)||Notification.permission!=="granted")return;var n=flChanges().length;if(!n)return;
 var day=new Date().toISOString().slice(0,10);if(localStorage.getItem("nd_fl_n")===day)return;localStorage.setItem("nd_fl_n",day);
 var msg=n+" thay đổi mới trong mục bạn theo dõi";
 if("serviceWorker" in navigator)navigator.serviceWorker.ready.then(function(r){r.showNotification("Niu Phớt Diệt Nôm",{body:msg,icon:"/img/icon-192.png",tag:"nd-fl"})}).catch(function(){new Notification("Niu Phớt Diệt Nôm",{body:msg})});else new Notification("Niu Phớt Diệt Nôm",{body:msg});}catch(e){}}
document.addEventListener("click",function(e){var st=e.target.closest&&e.target.closest(".fl-star");if(st){e.preventDefault();e.stopPropagation();flToggle("r",st.getAttribute("data-fr"));return;}
 var bt=e.target.closest&&e.target.closest(".fl-btn");if(bt){e.preventDefault();flToggle(bt.getAttribute("data-fk"),bt.getAttribute("data-fid"));}});
flLoad();
/* ---------- Trang quản trị (chỉ tài khoản được cấp quyền qua Telegram /admin <mã>) ---------- */
/* ----- Trang quản trị: thống kê ----- */
function admKV(rows){return '<div class="adm-kv">'+rows.map(function(r){return '<div><span>'+esc(r[0])+'</span><b>'+(r[1]==null?"–":(typeof r[1]==="number"?r[1].toLocaleString("vi-VN"):esc(r[1])))+'</b></div>'}).join("")+'</div>';}
function admData(){if(!D)return "";var R=D.regs||[],E=allEntries(),X=resAll(),c=function(L,f){var o={};L.forEach(function(x){var k=f(x);o[k]=(o[k]||0)+1});return o};
 var st=c(R,function(r){return r.st}),SN={hl:"Đang hiệu lực",sap:"Sắp có hiệu lực",thay:"Sắp bị thay thế",kt:"Cần kiểm tra",dt:"Dự thảo",hh:"Hết hiệu lực"};
 var ek=c(E,function(e){return e.k}),EK={ly:"Nguyên lý thiết kế",qt:"Quy tắc & quy chuẩn",sl:"Hình ảnh, số liệu",gt:"Giáo trình",da:"Đồ án"};
 var xc=c(X,function(x){return x.cat}),xv=c(X,function(x){return x.vs||"cho"});
 var h='<div class="adm-cols"><div class="card"><b>Văn bản pháp luật ('+R.length.toLocaleString("vi-VN")+')</b>'+admKV(Object.keys(SN).filter(function(k){return st[k]}).map(function(k){return [SN[k],st[k]]}).concat([["Đã xác thực (có người xác minh)",R.filter(function(r){return r.vf}).length],["Robot thu thập",R.filter(function(r){return r.auto}).length],["Văn bản địa phương",R.filter(function(r){return r.tinh}).length]]))+'</div>';
 h+='<div class="card"><b>Mục tra cứu ('+E.length+')</b>'+admKV(Object.keys(EK).filter(function(k){return ek[k]}).map(function(k){return [EK[k],ek[k]]}).concat([["Có giảng viên đối chiếu",E.filter(function(e){return e.rv}).length]]))+'</div>';
 h+='<div class="card"><b>Tài nguyên 11 danh mục ('+X.length+')</b>'+admKV((D.cats||[]).filter(function(ct){return xc[ct.id]}).map(function(ct){return [ct.n+". "+ct.t,xc[ct.id]]}).concat([["Đã xác thực",xv.xt||0],["Chờ đối chiếu",xv.cho||0],["Robot đề xuất",xv.robot||0]]))+'</div>';
 h+='<div class="card"><b>Khác</b>'+admKV([["Nhóm công trình",(D.groups||[]).length],["Bước quy trình",(D.steps||[]).length],["Câu hỏi gợi ý AI",(D.faq||[]).length],["Sách & dụng cụ (Shopee)",(D.aff||[]).length],["Banner quảng cáo",(D.ads||[]).length],["Nhiệm vụ thực nghiệm",(D.tasks||[]).length]])+'</div></div>';
 return h;}
function admBars(days){if(!days||!days.length)return '<p class="mut">Chưa có số liệu theo ngày.</p>';var W=760,H=180,pad=24,n=days.length,bw=(W-pad*2)/n,mx=Math.max.apply(null,days.map(function(d){return d.views}))||1;
 var bars=days.map(function(d,i){var x=pad+i*bw,hv=(d.views/mx)*(H-40),hs=(d.visits/mx)*(H-40);return '<g><title>'+d.d+': '+d.visits+' lượt truy cập, '+d.views+' lượt xem</title><rect x="'+(x+1)+'" y="'+(H-20-hv)+'" width="'+Math.max(bw-2,1)+'" height="'+hv+'" rx="2" class="b1"/><rect x="'+(x+bw*0.25)+'" y="'+(H-20-hs)+'" width="'+Math.max(bw*0.5,1)+'" height="'+hs+'" rx="2" class="b2"/>'+(i%Math.ceil(n/8)===0?'<text x="'+(x+bw/2)+'" y="'+(H-5)+'" text-anchor="middle">'+d.d.slice(8,10)+'/'+d.d.slice(5,7)+'</text>':'')+'</g>'}).join("");
 return '<svg viewBox="0 0 '+W+' '+H+'" class="adm-chart" role="img" aria-label="Biểu đồ truy cập 30 ngày">'+bars+'</svg><div class="adm-leg"><i class="l1"></i>Lượt xem trang <i class="l2"></i>Lượt truy cập</div>';}
function admList(t,L,fmt){if(!L||!L.length)return "";return '<div class="card"><b>'+t+'</b>'+admKV(L.map(function(x){return [fmt?fmt(x.k):(x.k||"(không rõ)"),x.n]}))+'</div>';}
function admPage(p){if(!p||p==="/")return "Trang chủ";try{p=decodeURIComponent(p)}catch(e){}return p;}
function admForum(){var box=$("adm-fr");if(!box)return;
 fetch("/api/forum?pending=1&t="+Date.now()).then(function(r){return r.json()}).then(function(j){if(!j.ok){box.innerHTML='<h3 class="sv-s">Diễn đàn – chờ duyệt</h3><p class="mut">Không tải được.</p>';return;}
  var P=j.posts||[],A=j.answers||[],st=j.stats||{};
  var h='<h3 class="sv-s">Diễn đàn – chờ duyệt ('+(P.length+A.length)+')</h3><div class="adm-ks">'+[["Câu hỏi đã đăng",st.q],["Trả lời",st.ans],["Sự kiện",st.ev],["Đang chờ duyệt",st.pending]].map(function(x){return '<div class="adm-k'+(x[0]==="Đang chờ duyệt"&&x[1]?" hot":"")+'"><b>'+(x[1]==null?"–":x[1])+'</b><span>'+x[0]+'</span></div>'}).join("")+'</div>';
  h+='<div class="f-row" style="margin:0 0 10px"><button class="btn p sm" id="admnewev" type="button">＋ Tạo sự kiện</button><button class="btn sm" id="admgoforum" type="button">Mở diễn đàn</button></div>';
  var row=function(id,title,body,who,kind){return '<div class="card adm-it"><div class="adm-hd"><b>'+kind+' '+esc(title||"")+'</b><span class="mut">'+esc(who)+'</span></div>'+(body?'<p style="margin:6px 0 0;white-space:pre-wrap">'+esc(String(body).slice(0,600))+'</p>':'')+'<div class="adm-act"><button class="btn p sm" data-fm="'+esc(id)+'" data-s="ok">✓ Duyệt, cho hiện</button><button class="btn sm" data-fm="'+esc(id)+'" data-s="an">✕ Ẩn</button><button class="btn sm" data-fm="'+esc(id)+'" data-s="xoa">Xóa</button></div></div>'};
  h+=(P.length||A.length)?P.map(function(x){return row(x.id,x.title,x.body,(x.uname||"")+(x.uemail?" · "+x.uemail:"")+" · "+String(x.created||"").slice(0,10),"❓")}).join("")+A.map(function(a){return row(a.id,"Trả lời cho: "+(a.title||""),a.body,(a.uname||"")+(a.uemail?" · "+a.uemail:"")+" · "+String(a.created||"").slice(0,10),"💬")}).join(""):'<p class="mut">Không có câu hỏi hay trả lời nào đang chờ.</p>';
  box.innerHTML=h;
  $("admnewev").onclick=function(){goForum("tao-su-kien");};$("admgoforum").onclick=function(){goForum("");};
  Array.prototype.forEach.call(box.querySelectorAll("[data-fm]"),function(b){b.onclick=function(){if(b.getAttribute("data-s")==="xoa"&&!confirm("Xóa hẳn nội dung này?"))return;b.disabled=true;fPost({action:"mod",id:b.getAttribute("data-fm"),status:b.getAttribute("data-s")}).then(function(){admForum();});};});
 }).catch(function(){box.innerHTML='<h3 class="sv-s">Diễn đàn – chờ duyệt</h3><p class="mut">Không tải được.</p>';});}
function admStats(){fetch("/api/admin-stats").then(function(r){return r.json()}).then(function(j){
  var tc=$("adm-tc"),rb=$("adm-rb");if(!tc)return;var t=j.traffic||{};
  if(t.err){tc.innerHTML='<h3 class="sv-s">Truy cập</h3><p class="mut">'+esc(t.err)+'</p>';}
  else{var pct=function(a,b){if(!b)return "";var c=Math.round((a-b)/b*100);return ' <span class="'+(c>=0?"up":"down")+'">'+(c>=0?"▲ +":"▼ ")+c+'%</span>'};
   var k=function(n,l,sub){return '<div class="adm-k"><b>'+(n==null?"–":n.toLocaleString("vi-VN"))+'</b><span>'+l+'</span>'+(sub?'<small>'+sub+'</small>':'')+'</div>'};
   var h='<h3 class="sv-s">Truy cập</h3><div class="adm-ks">'+k(t.today.visits,"Truy cập hôm nay",t.today.views+" lượt xem")+k(t.d7.visits,"Truy cập 7 ngày",t.d7.views+" lượt xem")
    +k(t.month.visits,"Tháng "+t.month_no+" (đến nay)",t.month.views+" lượt xem"+(t.same?pct(t.month.visits,t.same.visits)+" so cùng kỳ":""))+(t.prev?k(t.prev.visits,"Cả tháng "+t.prev_no,t.prev.views+" lượt xem"):"")+'</div>';
   h+='<div class="card">'+'<b>30 ngày gần nhất</b>'+(t.detail_err?'<p class="mut">Chưa đọc được chi tiết: '+esc(t.detail_err)+'</p>':admBars(t.days))+'</div>';
   var DV={desktop:"Máy tính",mobile:"Điện thoại",tablet:"Máy tính bảng"};
   h+='<div class="adm-cols">'+admList("Trang xem nhiều (30 ngày)",t.pages,admPage)+admList("Quốc gia",t.ctry)+admList("Thiết bị",t.dev,function(k){return DV[k]||k})+admList("Trình duyệt",t.br)+admList("Đến từ trang",t.ref)+'</div>';
   h+='<p class="mut" style="font-size:12px">Lượt truy cập ≈ số người vào web (Cloudflare không dùng cookie). Không tính robot. Báo cáo này cũng được gửi Telegram lúc 17:00.</p>';
   tc.innerHTML=h;}
  var r=j.robots||{};
  if(r.err){rb.innerHTML='<h3 class="sv-s">Robot và đề xuất chờ duyệt</h3><p class="mut">'+esc(r.err)+'</p>';}
  else{var lab=function(b){return /^auto\/van-ban/.test(b)?"Văn bản mới":/^auto\/tu-lieu/.test(b)?"Tư liệu":/^claude\//.test(b)?"Claude":"Khác"};
   var h2='<h3 class="sv-s">Robot và đề xuất chờ duyệt</h3><div class="card"><b>Đề xuất chờ duyệt ('+r.prs.length+')</b>'+(r.prs.length?r.prs.map(function(p){return '<div class="adm-pr"><span class="tag">'+lab(p.branch)+'</span><a href="'+esc(p.url)+'" target="_blank" rel="noopener">#'+p.n+' '+esc(p.t)+'</a><small>'+esc(p.at.slice(0,10))+'</small></div>'}).join(""):'<p class="mut">Không có đề xuất nào đang chờ.</p>')+'<p class="mut" style="font-size:12px;margin:8px 0 0">Bấm vào đề xuất → xem nội dung → <b>Merge</b> để đăng lên web, hoặc <b>Close</b> để bỏ.</p></div>';
   h2+='<div class="card"><b>Robot chạy gần đây</b>'+r.runs.slice(0,15).map(function(x){var ic=x.st!=="completed"?"⏳":x.ok==="success"?"✅":x.ok==="skipped"?"⏭":"❌";var at=new Date(x.at);return '<div class="adm-pr"><span>'+ic+'</span><a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.name)+'</a><small>'+at.toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh",hour:"2-digit",minute:"2-digit",day:"2-digit",month:"2-digit"})+'</small></div>'}).join("")+'</div>';
   rb.innerHTML=h2;}
 }).catch(function(){var tc=$("adm-tc");if(tc)tc.innerHTML='<h3 class="sv-s">Truy cập</h3><p class="mut">Không tải được thống kê.</p>';});}
var admTab="cho";
function adminView(m){
 if(!ME){m.innerHTML='<div class="hero2"><h2>Quản trị</h2></div><div class="card">Bạn cần đăng nhập bằng tài khoản quản trị.</div>';return;}
 if(!ME.admin){m.innerHTML='<div class="hero2"><h2>Quản trị</h2></div><div class="card">Tài khoản này chưa có quyền quản trị. Vào <a href="#/acc">Tài liệu của tôi</a> → "Nhận quyền quản trị".</div>';return;}
 m.innerHTML='<div class="hero2"><h2>Quản trị web</h2><p class="mut" style="margin:6px 0 0">Thống kê truy cập, duyệt tài liệu, dữ liệu trên web, robot và người dùng.</p></div>'
  +'<nav class="adm-nav"><a href="#" data-to="adm-tc">Truy cập</a><a href="#" data-to="admbox">Duyệt bài</a><a href="#" data-to="adm-fr">Diễn đàn</a><a href="#" data-to="adm-dl">Dữ liệu</a><a href="#" data-to="adm-rb">Robot</a><a href="#" data-to="adm-nd">Người dùng</a></nav>'
  +'<section id="adm-tc" class="adm-sec"><h3 class="sv-s">Truy cập</h3><div class="mut">Đang tải số liệu truy cập…</div></section>'
  +'<section class="adm-sec"><h3 class="sv-s">Duyệt tài liệu cộng đồng</h3><div id="admbox" class="mut">'+typingHTML("Đang tải")+'</div></section>'
  +'<section id="adm-fr" class="adm-sec"><h3 class="sv-s">Diễn đàn – chờ duyệt</h3><div class="mut">'+typingHTML("Đang tải")+'</div></section>'
  +'<section id="adm-dl" class="adm-sec"><h3 class="sv-s">Dữ liệu trên web</h3>'+admData()+'</section>'
  +'<section id="adm-rb" class="adm-sec"><h3 class="sv-s">Robot và đề xuất chờ duyệt</h3><div class="mut">'+typingHTML("Đang tải")+'</div></section>';
 Array.prototype.forEach.call(m.querySelectorAll(".adm-nav a"),function(a){a.onclick=function(e){e.preventDefault();var t=$(a.getAttribute("data-to"));if(t)t.scrollIntoView({behavior:"smooth",block:"start"});};});
 admStats();admForum();
 fetch("/api/admin").then(function(r){return r.json()}).then(function(j){
  if(!j.ok){$("admbox").textContent="Không tải được dữ liệu quản trị ("+(j.error||"lỗi")+").";return;}
  var s=j.stats||{},L=j.items||[],KN=KIND_NAME||{};
  var card=function(n,t,c){return '<div class="adm-k'+(c?" "+c:"")+'"><b>'+(n==null?"–":n)+'</b><span>'+t+'</span></div>'};
  var h='<div class="adm-ks">'+card(s.pending,"Tài liệu chờ duyệt","hot")+card(s.approved,"Đã đăng")+card(s.rejected,"Đã từ chối")+card(s.users,"Người dùng")+card(s.research,"Bản ghi khảo sát / thực nghiệm")+'</div>';
  var tabs=[["cho","Chờ duyệt"],["ok","Đã đăng"],["tu-choi","Đã từ chối"]];
  h+='<div class="cc-tabs">'+tabs.map(function(t){var n=L.filter(function(x){return x.status===t[0]}).length;return '<button data-t="'+t[0]+'" class="'+(admTab===t[0]?"on":"")+'">'+t[1]+' ('+n+')</button>'}).join("")+'</div>';
  var F=L.filter(function(x){return x.status===admTab});
  h+=F.length?F.map(function(x){return '<div class="card adm-it"><div class="adm-hd"><b>'+esc(x.title)+'</b><span class="mut">'+esc(KN[x.kind]||"Tài liệu")+' · '+esc((catById(x.cat)||{}).t||x.cat||"")+' · '+esc(String(x.created||"").slice(0,10))+'</span></div>'
    +(x.url?'<div><a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.url)+'</a></div>':'')+(x.note?'<p style="margin:6px 0 0">'+esc(x.note)+'</p>':'')
    +'<div class="mut" style="font-size:12.5px;margin-top:6px">Người gửi: '+esc(x.uname||x.by||"–")+(x.uemail?' · '+esc(x.uemail):'')+(x.src?' · Nguồn: '+esc(x.src):'')+'</div>'
    +'<div class="adm-act">'+(x.status!=="ok"?'<button class="btn p sm" data-s="ok" data-id="'+esc(x.id)+'">✓ Duyệt, đăng lên web</button>':'')+(x.status!=="tu-choi"?'<button class="btn sm" data-s="tu-choi" data-id="'+esc(x.id)+'">✕ Từ chối</button>':'')+(x.status!=="cho"?'<button class="btn sm" data-s="cho" data-id="'+esc(x.id)+'">↺ Đưa về chờ</button>':'')+'</div></div>'}).join(""):'<p class="mut">Không có tài liệu nào ở mục này.</p>';
  var R=s.recent||[];
  var AL=s.adminList||[];
  h+='<div class="adm-sec"><h3 class="sv-s" style="margin-top:22px">Quản trị viên ('+AL.length+')</h3><div class="card adm-users">'+(AL.length?AL.map(function(a){return '<div><b>'+esc(a.name||"(không tên)")+'</b><span>'+esc(a.email||"")+'</span><span>từ '+esc(String(a.since||"").slice(0,10))+'</span><button class="btn sm adm-rv" data-u="'+esc(a.uid)+'" type="button">Thu hồi quyền</button></div>'}).join(""):'<p class="mut" style="margin:8px 0">Chưa có quản trị viên.</p>')+'</div></div>';
  h+='<div id="adm-nd" class="adm-sec"><h3 class="sv-s" style="margin-top:22px">Người dùng mới nhất ('+(s.users||0)+')</h3></div>'+(R.length?'<div class="card adm-users">'+R.map(function(u){return '<div><b>'+esc(u.name||"(không tên)")+'</b><span>'+esc(u.email||"")+'</span><span>'+(u.provider==="google"?"Gmail":"Facebook")+' · '+esc(String(u.created||"").slice(0,10))+'</span></div>'}).join("")+'</div>':'<p class="mut">Chưa có.</p>');
  h+='<p class="mut" style="font-size:12px;margin-top:14px">Cấp quyền quản trị cho người khác: họ bấm "Nhận quyền quản trị" ở trang Tài liệu của tôi, bạn gõ /admin &lt;mã&gt; trong Telegram. Thu hồi: bấm nút "Thu hồi quyền" ở mục Quản trị viên phía trên, hoặc gõ /boadmin &lt;email&gt; trong Telegram (xem danh sách bằng /dsadmin).</p>';
  $("admbox").className="";$("admbox").innerHTML=h;
  Array.prototype.forEach.call(m.querySelectorAll(".cc-tabs button"),function(b){b.onclick=function(){admTab=b.getAttribute("data-t");adminView(m);};});
  Array.prototype.forEach.call(m.querySelectorAll(".adm-rv"),function(b){b.onclick=function(){if(!confirm("Thu hồi quyền quản trị của tài khoản này?"))return;b.disabled=true;fetch("/api/admin",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({revoke:b.getAttribute("data-u")})}).then(function(r){return r.json()}).then(function(j){if(j.self){ME.admin=false;acctPaint();view="acc";render();}else adminView(m);}).catch(function(){b.disabled=false;});};});
  Array.prototype.forEach.call(m.querySelectorAll(".adm-act button"),function(b){b.onclick=function(){b.disabled=true;fetch("/api/admin",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id:b.getAttribute("data-id"),status:b.getAttribute("data-s")})}).then(function(r){return r.json()}).then(function(){adminView(m);}).catch(function(){b.disabled=false;});};});
 }).catch(function(){$("admbox").textContent="Không tải được dữ liệu quản trị.";});}
/* Thẻ thu gọn theo lớp: tóm tắt luôn hiện, bấm "Xem chi tiết" hoặc tiêu đề để mở */
document.addEventListener("click",function(e){var t=e.target.closest&&(e.target.closest(".lay-tog")||e.target.closest(".lay > h4"));if(!t||e.target.closest(".fl-star,a"))return;var c=t.closest(".lay");if(!c)return;var on=c.classList.toggle("open");var b=c.querySelector(".lay-tog");if(b)b.setAttribute("aria-expanded",on?"true":"false");if(on){var d=c.querySelector(".lay-more details");if(d&&c.classList.contains("entry")&&!c.classList.contains("res"))d.open=true;}});
/* ================= SƠ ĐỒ ĐƯỜNG ĐI (breadcrumb) trên mọi trang ================= */
var crumbTail="",forumCrumbTitle="";
function topH(){var t=document.querySelector(".top");if(t)document.documentElement.style.setProperty("--toph",t.offsetHeight+"px");}
window.addEventListener("resize",topH);
function crumbs(){topH();var old=$("crumbs");if(old)old.remove();var m=$("main");if(!m||!D||view==="home")return;
 var C=function(id){var c=catById(id);return c?c.n+". "+c.t:""},home=["Tra cứu",function(){view="home";render();}],L=[];
 var goCat=function(id){return function(){if(id==="van-ban"){view="regs";statusF=loaiF=cdF=gF=yF=cqF=vfF="all";qF="";}else if(id==="do-an"){view="doan";doanG=null;}else{curCat=id;view="cat";}render();}};
 if(view==="cat")L=curSec?[home,[C(curCat),function(){goSec("");}],[curSec]]:[home,[C(curCat)]];
 else if(view==="calc")L=[home,[C("cong-nghe"),goCat("cong-nghe")],["Công cụ tính & mô phỏng"]];
 else if(view==="group"){var g=D.groups.filter(function(x){return x.id===curG})[0],gs=GSEC.filter(function(x){return x[0]===curSec})[0];L=[home,[C("the-loai"),goCat("the-loai")],[g?g.name:"",gs?function(){goSec("");}:null]];if(gs)L.push([gs[1]]);}
 else if(view==="regs")L=[home,[C("van-ban")]];
 else if(view==="steps")L=[home,[C("van-ban"),goCat("van-ban")],["Quy trình thủ tục"]];
 else if(view==="doan"){var dg=doanG&&D.groups.filter(function(x){return x.id===doanG})[0];L=dg?[home,[C("do-an"),goCat("do-an")],[dg.name]]:[home,[C("do-an")]];}
 else if(view==="search")L=[home,["Kết quả tìm “"+(lastSearch||"")+"”"]];
 else if(view==="tools"){var tm=toolCat==="__gt"?"Giáo trình & sách chuyên ngành":toolCat?(TCAT[toolCat]||["",toolCat])[1]:"";L=tm?[["Dụng cụ học tập",function(){view="tools";toolCat=null;render();}],[tm]]:[["Dụng cụ học tập"]];}
 else if(view==="forum"){var f0=["Diễn đàn",function(){goForum("");}];L=/^f/.test(forumP)&&forumCrumbTitle?[f0,[forumCrumbTitle]]:[["Diễn đàn"]];}
 else{var N={mine:"Tài liệu của tôi",acc:"Tài khoản của tôi",contrib:"Đóng góp",about:"Tụi tui là ai",admin:"Quản trị web","khao-sat":"Khảo sát nhu cầu","thuc-nghiem":"Thực nghiệm tra cứu",review:"Duyệt bài"};L=[[N[view]||view]];}
 if(crumbTail&&L.length){var last=L[L.length-1];if(!last[1])last[1]=function(){window.scrollTo({top:0,behavior:"smooth"});crumbTail="";crumbs();};L.push([crumbTail]);}
 var nav=document.createElement("nav");nav.id="crumbs";nav.className="crumbs";nav.setAttribute("aria-label","Bạn đang ở");
 nav.innerHTML='<a href="#" data-i="-1" class="cr-home" aria-label="Trang chủ">⌂</a>'+L.map(function(x,i){return '<span class="cr-sep">›</span>'+(x[1]&&i<L.length-1?'<a href="#" data-i="'+i+'">'+esc(x[0])+'</a>':'<b aria-current="page">'+esc(x[0])+'</b>')}).join("");
 m.insertBefore(nav,m.firstChild);
 Array.prototype.forEach.call(nav.querySelectorAll("a"),function(a){a.onclick=function(e){e.preventDefault();var i=+a.getAttribute("data-i");crumbTail="";if(i<0){view="home";render();window.scrollTo(0,0);return;}var f=L[i]&&L[i][1];if(f){f();window.scrollTo(0,0);}};});}
/* ================= DIỄN ĐÀN: Hỏi – Đáp (tầng 1) + Sự kiện (tầng 2) ================= */
var forumP="",forumCat="",forumCache={},forumOff=false;
function fGet(qs){var key=qs,c=forumCache[key];if(c&&Date.now()-c.t<60000)return Promise.resolve(c.v);
 return fetch("/api/forum?"+qs).then(function(r){var ct=r.headers.get("content-type")||"";if(ct.indexOf("json")<0)throw new Error("off");return r.json()}).then(function(j){forumCache[key]={t:Date.now(),v:j};return j;});}
function fPost(body){forumCache={};return fetch("/api/forum",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(j){if(r.status===401)j.error="login";return j;})});}
function fDate(s){if(!s)return "";var d=String(s).replace("T"," ").slice(0,16),p=d.split(/[- :]/);return p.length>=5?p[2]+"/"+p[1]+"/"+p[0]+" "+p[3]+":"+p[4]:d;}
function fAgo(iso){var t=Date.parse(iso);if(!t)return "";var m=Math.round((Date.now()-t)/60000);if(m<60)return Math.max(m,1)+" phút trước";var h=Math.round(m/60);if(h<24)return h+" giờ trước";var d=Math.round(h/24);return d<30?d+" ngày trước":new Date(t).toLocaleDateString("vi-VN");}
function evTime(s){var t=Date.parse(String(s||"").replace(" ","T")+(String(s||"").length<=16?":00+07:00":""));return isNaN(t)?0:t;}
function fBody(t){return String(t||"").split(/\n{2,}/).map(function(p){return '<p>'+esc(p).replace(/\n/g,"<br>")+'</p>'}).join("");}
function needLogin(msg){if(ME)return false;try{loginModal()}catch(e){}return true;}
function catOpts(sel,blank){return (blank?'<option value="">'+blank+'</option>':'')+(D.cats||[]).map(function(c){return '<option value="'+c.id+'"'+(sel===c.id?' selected':'')+'>'+c.n+'. '+esc(c.t)+'</option>'}).join("");}
function goForum(p){view="forum";forumP=p||"";render();window.scrollTo(0,0);}
/* --- Ô diễn đàn gần cuối mọi trang --- */
function forumBox(){var old=$("fbox");if(old)old.remove();if(!D||view==="forum"||view==="admin")return;
 var m=$("main");if(!m)return;var box=document.createElement("section");box.id="fbox";box.className="fbox2";
 var cat=view==="cat"?curCat:"";var cn=cat&&catById(cat)?catById(cat).t:"";
 box.innerHTML='<div class="fb-hd"><div><h3><a href="#" data-f="go" class="fb-title">Diễn đàn Niu Phớt <span aria-hidden="true">›</span></a></h3><span>'+(cn?'Trao đổi về <b>'+esc(cn)+'</b> và các buổi talk, workshop sắp tới':'Nhóm chat chuyên môn, chủ đề thảo luận, talk – workshop cùng cộng đồng kiến trúc')+'</span></div><div class="fb-act"><button class="btn p sm" data-f="ask" type="button">＋ Chủ đề mới</button><button class="btn sm" data-f="go" type="button">Vào diễn đàn →</button></div></div>'
  +'<div class="fb-cols fb-3"><div class="fb-c" data-f="go"><h4>Trao đổi chung</h4><div class="fb-r mut">'+typingHTML("Đang tải")+'</div></div><div class="fb-c"><h4>Chủ đề đang bàn</h4><div class="fb-q mut">'+typingHTML("Đang tải")+'</div></div><div class="fb-c"><h4>Sự kiện sắp tới</h4><div class="fb-e mut">'+typingHTML("Đang tải")+'</div></div></div>';
 m.appendChild(box);
 Array.prototype.forEach.call(box.querySelectorAll('[data-f="go"]'),function(x){x.onclick=function(e){if(e.target.closest("[data-p]"))return;e.preventDefault();forumCat=cat;goForum("");};});
 box.querySelector('[data-f="ask"]').onclick=function(){if(needLogin())return;forumCat=cat;goForum("moi");};
 if(forumOff)return fbOffline(box);
 Promise.all([fGet("kind=q&limit=4&cat="+encodeURIComponent(cat)),fGet("kind=ev&limit=20"),fGet("msgs="+FROOM)]).then(function(r){
  var Q=(r[0].items||[]),now=Date.now(),E=(r[1].items||[]).filter(function(e){return evTime(e.ev_start)>=now-3*3600e3}).sort(function(a,b){return evTime(a.ev_start)-evTime(b.ev_start)}).slice(0,2),M=(r[2].items||[]).slice(-3);
  if(!Q.length&&cat)return fGet("kind=q&limit=4").then(function(j){paintFB(box,j.items||[],E,M,true)});paintFB(box,Q,E,M,false);
 }).catch(function(){forumOff=true;fbOffline(box);});}
/* Bản không có máy chủ diễn đàn (bản trên Claude): vẫn hiện ô, bấm mở diễn đàn trên web public */
function fbOffline(box){var U="https://niuphotdietnom.pages.dev/#/forum";
 box.querySelector(".fb-cols").innerHTML='<div class="fb-c"><h4>Trao đổi chung</h4><p class="mut fb-note">Nhóm chat cho mọi người – vào trên web chính thức.</p></div><div class="fb-c"><h4>Chủ đề đang bàn</h4><p class="mut fb-note">Mở chủ đề và bàn sâu trên web chính thức.</p></div><div class="fb-c"><h4>Sự kiện sắp tới</h4><p class="mut fb-note">Talk, workshop online – xem lịch trên web chính thức.</p></div>';
 Array.prototype.forEach.call(box.querySelectorAll("[data-f]"),function(b){b.onclick=function(e){e.preventDefault();window.open(U+(b.getAttribute("data-f")==="ask"?"/moi":""),"_blank","noopener");};});}
function paintFB(box,Q,E,M,gen){
 box.querySelector(".fb-r").outerHTML='<div class="fb-r">'+(M.length?M.map(function(x){return '<div class="fb-msg">'+fAv(x)+'<div><b>'+esc(x.uname||"Thành viên")+(x.isbot?' <i class="f-tag bot">AI</i>':'')+'</b><span>'+esc(String(x.body||"").slice(0,90))+(String(x.body||"").length>90?'…':'')+'</span></div></div>'}).join(""):'<p class="mut fb-note">Chưa có tin nhắn – mở lời trước nhé!</p>')+'</div>';
 box.querySelector(".fb-q").outerHTML='<div class="fb-q">'+(Q.length?(gen?'<p class="mut fb-note">Chưa có chủ đề ở danh mục này – chủ đề sôi nổi nhất:</p>':'')+Q.map(function(x){return '<a href="#" class="fb-it" data-p="'+esc(x.id)+'"><b>'+esc(x.title)+'</b><span>'+(x.nans||0)+' tin nhắn · '+esc(fAgo(x.lastm||x.created))+'</span></a>'}).join(""):'<p class="mut fb-note">Chưa có chủ đề nào. Hãy mở chủ đề đầu tiên!</p>')+'</div>';
 box.querySelector(".fb-e").outerHTML='<div class="fb-e">'+(E.length?E.map(function(e){var d=fDate(e.ev_start);return '<a href="#" class="fb-it fb-ev" data-p="'+esc(e.id)+'"><i>'+esc(d.slice(0,5))+'</i><b>'+esc(e.title)+'</b><span>'+esc(d.slice(11))+(e.ev_who?' · '+esc(e.ev_who):'')+'</span></a>'}).join(""):'<p class="mut fb-note">Chưa có sự kiện sắp tới.</p>')+'</div>';
 Array.prototype.forEach.call(box.querySelectorAll("[data-p]"),function(a){a.onclick=function(e){e.preventDefault();goForum(a.getAttribute("data-p"));};});}
/* --- Trang diễn đàn kiểu nhóm chat: 3 hộp (chung · chủ đề · sự kiện) --- */
var FROOM="f00000000000",FT={topics:[],cur:"",tab:"c1",timer:0,last:{}};
function forumView(m){
 var adm=ME&&ME.admin;
 m.innerHTML='<div class="hero2 f-hero"><h2>Diễn đàn Niu Phớt</h2><p class="mut">Trò chuyện như nhóm chat – hỏi nhanh ở hộp chung, bàn sâu trong từng chủ đề, theo dõi talk – workshop sắp tới.</p></div>'
  +'<div class="f-grid f-stack" id="fgrid">'
  +'<section class="f-col f-c1"><header class="f-ch"><div><b>Trao đổi chung</b><span>Hỏi nhanh, làm quen, chia sẻ</span></div></header><div class="f-msgs" id="fm1"><p class="mut f-load">'+typingHTML("Đang tải")+'</p></div>'+fInput("fi1","Nhắn cho mọi người…")+'</section>'
  +'<section class="f-col f-c2"><header class="f-ch"><div><b>Chủ đề đang bàn</b><span>Chọn chủ đề để vào trao đổi</span></div><button class="btn p sm" id="fnt" type="button">＋ Chủ đề mới</button></header><div class="f-topics" id="ftp"></div><div class="f-ttl" id="ftt"></div><div class="f-msgs" id="fm2"></div>'+fInput("fi2","Góp ý vào chủ đề này…")+'</section>'
  +'<section class="f-col f-c3"><header class="f-ch"><div><b>Sự kiện sắp tới</b><span>Talk · workshop · cinema</span></div>'+(adm?'<button class="btn p sm" id="fnew" type="button">＋ Tạo</button>':'')+'</header><div id="fform"></div><div class="f-evs" id="fev"><p class="mut f-load">'+typingHTML("Đang tải")+'</p></div></section>'
  +'</div><p class="mut f-rule">Quy tắc: tôn trọng, đúng chuyên môn, không quảng cáo, không chia sẻ tài liệu vi phạm bản quyền. Tin có nhãn 🤖 là trợ lý AI của web, có thể sai – hãy đối chiếu văn bản gốc. Quản trị viên có thể ẩn tin vi phạm.</p>';
 Array.prototype.forEach.call(m.querySelectorAll(".f-mtabs button"),function(b){b.onclick=function(){fTab(b.getAttribute("data-t"));};});
 if($("fnew"))$("fnew").onclick=function(){fEvForm(null);};
 $("fnt").onclick=function(){if(needLogin())return;fNewTopic();};
 fBindInput("fi1",function(){return FROOM;});fBindInput("fi2",function(){return FT.cur;});
 FT.last={};fLoadMsgs("fm1",FROOM,true);
 fGet("kind=q&limit=60&t="+Date.now()).then(function(j){FT.topics=j.items||[];var want=/^f[0-9a-f]{11}$/.test(forumP)&&FT.topics.some(function(t){return t.id===forumP})?forumP:(FT.topics[0]||{}).id||"";var deep=want&&want===forumP;fTopics();if(want)fPick(want,true);else fEmptyTopic();if(forumP==="moi"&&ME)fNewTopic();if(deep)fTab("c2",1);})
  .catch(function(){$("ftp").innerHTML='<p class="mut f-load">Diễn đàn hoạt động trên web chính niuphotdietnom.pages.dev.</p>';});
 fEvents();
 if(forumP==="su-kien"||forumP==="tao-su-kien")setTimeout(function(){fTab("c3",1)},300);
 clearInterval(FT.timer);FT.timer=setInterval(function(){if(view!=="forum"){clearInterval(FT.timer);return;}if(document.hidden)return;fLoadMsgs("fm1",FROOM);if(FT.cur)fLoadMsgs("fm2",FT.cur);},6000);}
function fTab(t,go){FT.tab=t;var g=$("fgrid");if(g&&go){var c=g.querySelector(".f-"+t);c&&c.scrollIntoView({block:"start",behavior:"smooth"});}Array.prototype.forEach.call(document.querySelectorAll(".f-mtabs button"),function(b){b.classList.toggle("on",b.getAttribute("data-t")===t);});}
function fInput(id,ph){return ME?'<form class="f-in" id="'+id+'"><textarea rows="1" maxlength="2000" placeholder="'+ph+'"></textarea><button class="btn p" type="submit" aria-label="Gửi">➤</button></form>'
  :'<div class="f-in f-in-lg"><button class="btn p" type="button" data-login="1">Đăng nhập để nhắn tin</button></div>';}
function fBindInput(id,pid){var f=$(id);if(!f){Array.prototype.forEach.call(document.querySelectorAll("[data-login]"),function(x){x.onclick=function(){needLogin();};});return;}
 var ta=f.querySelector("textarea");
 ta.oninput=function(){ta.style.height="auto";ta.style.height=Math.min(ta.scrollHeight,120)+"px";};
 ta.onkeydown=function(e){if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();f.requestSubmit?f.requestSubmit():f.onsubmit(e);}};
 f.onsubmit=function(e){e&&e.preventDefault&&e.preventDefault();var v=ta.value.trim(),p=pid();if(!v||!p)return;var bt=f.querySelector("button");bt.disabled=true;
  fPost({action:"answer",pid:p,body:v}).then(function(r){bt.disabled=false;if(r.error==="login")return needLogin();if(!r.ok){alert(r.error||"Chưa gửi được.");return;}ta.value="";ta.style.height="auto";fLoadMsgs(id==="fi1"?"fm1":"fm2",p,false,true);if(id==="fi2"){FT.topics.forEach(function(t){if(t.id===p){t.nans=(+t.nans||0)+1;t.lastm=new Date().toISOString();}});}}).catch(function(){bt.disabled=false;});};}
function fAv(x){var n=String(x.uname||"?").trim(),c=x.isbot?"🤖":(n[0]||"?").toUpperCase();return x.uavatar&&!x.isbot?'<img class="f-av" src="'+esc(x.uavatar)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="f-av'+(x.isbot?' bot':'')+'">'+esc(c)+'</span>';}
function fMsg(x){var t=Date.parse(x.created),hh=t?new Date(t).toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"}):"";
 return '<div class="f-m'+(x.mine?' me':'')+(x.isbot?' bot':'')+'" data-id="'+esc(x.id)+'">'+(x.mine?'':fAv(x))+'<div class="f-bub"><div class="f-who">'+(x.mine?'Bạn':esc(x.uname||"Thành viên"))+(x.isbot?' <i class="f-tag bot">Trợ lý AI</i>':x.expert?' <i class="f-tag adm">Quản trị</i>':'')+'<time title="'+esc(fDate(x.created))+'">'+esc(hh)+'</time>'+(ME&&ME.admin?'<button class="f-hide" data-hide="'+esc(x.id)+'" type="button" title="Ẩn tin này">Ẩn</button>':'')+'</div><div class="f-txt">'+esc(x.body).replace(/\n/g,"<br>")+'</div></div></div>';}
function fLoadMsgs(box,pid,first,force){var el=$(box);if(!el||!pid)return;var key=box+pid,after=first?"":(FT.last[key]||"");
 fetch("/api/forum?msgs="+encodeURIComponent(pid)+"&after="+encodeURIComponent(after)+"&t="+Date.now()).then(function(r){return r.json()}).then(function(j){if($(box)!==el||(box==="fm2"&&pid!==FT.cur))return;var L=j.items||[];
  if(first||!FT.last[key]){el.innerHTML=L.length?fDays(L):'<p class="mut f-load">Chưa có tin nhắn. Hãy mở lời trước nhé!</p>';}
  else if(L.length){var near=el.scrollHeight-el.scrollTop-el.clientHeight<120;var ld=el.querySelector(".f-load");if(ld)ld.remove();L=L.filter(function(x){return !el.querySelector('[data-id="'+x.id+'"]')});el.insertAdjacentHTML("beforeend",L.map(fMsg).join(""));if(!near&&!force)return fNewBadge(el);}
  if(L.length)FT.last[key]=(j.items[j.items.length-1]||{}).created||FT.last[key];else if(first)FT.last[key]=FT.last[key]||"";
  el.scrollTop=el.scrollHeight;fBindHide(el);})
 .catch(function(){if(first)el.innerHTML='<p class="mut f-load">Diễn đàn hoạt động trên web chính niuphotdietnom.pages.dev.</p>';});}
function fDays(L){var h="",d0="";L.forEach(function(x){var t=Date.parse(x.created),d=t?new Date(t).toLocaleDateString("vi-VN",{weekday:"long",day:"2-digit",month:"2-digit"}):"";if(d&&d!==d0){h+='<div class="f-day"><span>'+esc(d)+'</span></div>';d0=d;}h+=fMsg(x);});return h;}
function fNewBadge(el){var b=el.parentNode.querySelector(".f-newb");if(!b){b=document.createElement("button");b.type="button";b.className="f-newb";b.textContent="↓ Có tin mới";b.onclick=function(){el.scrollTop=el.scrollHeight;b.remove();};el.parentNode.appendChild(b);}fBindHide(el);}
function fBindHide(el){Array.prototype.forEach.call(el.querySelectorAll("[data-hide]"),function(b){b.onclick=function(){if(!confirm("Ẩn tin nhắn này?"))return;fPost({action:"mod",id:b.getAttribute("data-hide"),status:"an"}).then(function(r){if(r.ok){var m=b.closest(".f-m");m&&m.remove();}});};});}
function fTopics(){var el=$("ftp");if(!el)return;var T=FT.topics;
 el.innerHTML=T.length?T.map(function(t){var c=catById(t.cat);return '<button type="button" class="f-tp'+(t.id===FT.cur?' on':'')+'" data-tp="'+esc(t.id)+'" title="'+esc(t.title)+'"><b>'+esc(t.title)+'</b><span>'+(c?esc(c.ic||"")+' ':'')+(+t.nans||0)+' tin · '+esc(fAgo(t.lastm||t.created))+'</span></button>'}).join(""):'<p class="mut f-load">Chưa có chủ đề nào – bấm "＋ Chủ đề mới".</p>';
 Array.prototype.forEach.call(el.querySelectorAll("[data-tp]"),function(b){b.onclick=function(){fPick(b.getAttribute("data-tp"));};});}
function fPick(id,quiet){var t=FT.topics.filter(function(x){return x.id===id})[0];if(!t)return;FT.cur=id;if(!quiet||forumP===id){forumP=id;forumCrumbTitle=t.title;}else forumCrumbTitle="";
 Array.prototype.forEach.call(document.querySelectorAll(".f-tp"),function(b){b.classList.toggle("on",b.getAttribute("data-tp")===id);});
 var on=document.querySelector('.f-tp.on');if(on&&on.scrollIntoView&&!quiet)on.scrollIntoView({block:"nearest",inline:"nearest"});
 var c=catById(t.cat);$("ftt").innerHTML='<h4>'+esc(t.title)+'</h4><span>'+(c?esc((c.ic||"")+" "+c.t)+' · ':'')+'Mở bởi '+esc(t.uname||"Thành viên")+(t.isbot?' (trợ lý AI)':'')+'</span>'+(ME&&ME.admin?'<button class="f-hide" data-tpmod="'+esc(id)+'" type="button">Ẩn chủ đề</button>':'');
 var b=$("ftt").querySelector("[data-tpmod]");if(b)b.onclick=function(){if(!confirm("Ẩn cả chủ đề này?"))return;fPost({action:"mod",id:id,status:"an"}).then(function(){goForum("");});};
 var nb=document.querySelector(".f-c2 .f-newb");if(nb)nb.remove();
 $("fm2").innerHTML='<p class="mut f-load">'+typingHTML("Đang tải")+'</p>';fLoadMsgs("fm2",id,true);
 if(!quiet){try{pushNav()}catch(e){}}try{crumbs()}catch(e){}}
function fEmptyTopic(){$("ftt").innerHTML="";$("fm2").innerHTML='<p class="mut f-load">Chọn một chủ đề ở trên để xem trao đổi.</p>';}
function fNewTopic(){fTab("c2",1);var t=$("ftt");t.innerHTML='<form class="f-form f-nt" id="fntf"><label>Tên chủ đề *</label><input id="fnt_t" maxlength="160" placeholder="Ví dụ: Cách bố trí thang thoát nạn cho nhà 9 tầng"><label>Danh mục liên quan</label><select id="fnt_c">'+catOpts(forumCat||"","Không chọn")+'</select><label>Tin mở đầu</label><textarea id="fnt_b" rows="3" maxlength="2000" placeholder="Bạn muốn mọi người cùng bàn điều gì?"></textarea><div class="f-row"><button class="btn p" type="submit">Mở chủ đề</button><button class="btn" type="button" id="fnt_x">Hủy</button><span class="mut" id="fnt_m"></span></div></form>';
 $("fm2").innerHTML="";$("fnt_t").focus();
 $("fnt_x").onclick=function(){FT.cur?fPick(FT.cur,true):fEmptyTopic();};
 $("fntf").onsubmit=function(e){e.preventDefault();var ti=$("fnt_t").value.trim(),bd=$("fnt_b").value.trim(),bt=this.querySelector("button");bt.disabled=true;
  fPost({action:"ask",title:ti,cat:$("fnt_c").value,body:""}).then(function(r){if(!r.ok){bt.disabled=false;$("fnt_m").textContent=r.error==="login"?"Cần đăng nhập.":(r.error||"Chưa tạo được.");return;}
   var done=function(){forumCache={};fGet("kind=q&limit=60&t="+Date.now()).then(function(j){FT.topics=j.items||[];fTopics();fPick(r.id);});};
   bd?fPost({action:"answer",pid:r.id,body:bd}).then(done,done):done();}).catch(function(){bt.disabled=false;});};}
function fEvents(){var box=$("fev");if(!box)return;
 fGet("kind=ev&limit=100&t="+Date.now()).then(function(j){var L=j.items||[],now=Date.now();
  var U=L.filter(function(e){return evTime(e.ev_start)>=now-3*3600e3}).sort(function(a,b){return evTime(a.ev_start)-evTime(b.ev_start)}),P=L.filter(function(e){return evTime(e.ev_start)<now-3*3600e3});
  var h=U.length?U.map(function(e){return fEvCard(e,e.id===forumP)}).join(""):'<p class="mut f-load">Chưa có sự kiện sắp tới. Bấm ☆ Quan tâm khi có sự kiện để được nhắc trước 24 giờ.</p>';
  if(P.length)h+='<div class="f-day"><span>Đã diễn ra – xem lại</span></div>'+P.map(function(e){return fEvCard(e,e.id===forumP)}).join("");
  box.innerHTML=h;fBind(box,fEvents);
  if(L.some(function(e){return e.id===forumP})){fTab("c3",1);var o=box.querySelector(".f-ev.open");o&&o.scrollIntoView({block:"nearest"});}
  Array.prototype.forEach.call(box.querySelectorAll(".f-open"),function(a){a.style.display="none";});
  Array.prototype.forEach.call(box.querySelectorAll("[data-edit]"),function(b){b.onclick=function(){var e=L.filter(function(x){return x.id===b.getAttribute("data-edit")})[0];fEvForm(e);};});
 }).catch(function(){box.innerHTML='<p class="mut f-load">Diễn đàn hoạt động trên web chính niuphotdietnom.pages.dev.</p>';});}
function fBind(box,reload){
 Array.prototype.forEach.call(box.querySelectorAll(".f-like"),function(b){b.onclick=function(){if(needLogin())return;fPost({action:"like",id:b.getAttribute("data-l")}).then(function(r){if(r.ok){b.classList.toggle("on",r.liked);b.querySelector("b").textContent=r.n;}});};});
 Array.prototype.forEach.call(box.querySelectorAll(".f-rsvp"),function(b){b.onclick=function(){if(needLogin())return;var id=b.getAttribute("data-r");fPost({action:"rsvp",id:id}).then(function(r){if(!r.ok)return;b.classList.toggle("on",r.on);b.innerHTML=(r.on?"★ Đã quan tâm":"☆ Quan tâm")+' <b>'+r.n+'</b>';evRemember(id,b.getAttribute("data-t"),b.getAttribute("data-s"),r.on);if(r.on&&puOK()&&!PU.sub&&Notification.permission!=="denied"&&!b.parentNode.querySelector(".pu-box")){var x=document.createElement("div");x.className="pu-box pu-inl";x.setAttribute("data-pu","1");b.parentNode.appendChild(x);puPaintAll();}});};});
 Array.prototype.forEach.call(box.querySelectorAll("[data-mod]"),function(b){b.onclick=function(){if(!confirm("Ẩn nội dung này khỏi diễn đàn?"))return;fPost({action:"mod",id:b.getAttribute("data-mod"),status:b.getAttribute("data-s")}).then(function(){reload&&reload();});};});
 Array.prototype.forEach.call(box.querySelectorAll(".f-evtog"),function(b){b.onclick=function(e){if(e.target.closest("a,button:not(.f-evtog)"))return;b.closest(".f-ev").classList.toggle("open");};});}
function evRemember(id,t,st,on){try{var L=JSON.parse(localStorage.getItem("nd_ev")||"[]").filter(function(x){return x.id!==id});if(on)L.push({id:id,t:t,s:st});localStorage.setItem("nd_ev",JSON.stringify(L));}catch(e){}try{flBell()}catch(e){}}
function fEvCard(e,open,mine){var t=evTime(e.ev_start),up=t>=Date.now()-3*3600e3,d=fDate(e.ev_start),on=mine&&mine.rsvp;
 return '<article class="card f-ev'+(open?' open':'')+(up?'':' past')+'"><div class="f-evtog"><div class="f-date"><b>'+esc(d.slice(0,2))+'</b><span>Th'+esc(d.slice(3,5))+'</span></div><div class="f-ev-b"><h4>'+esc(e.title)+'</h4><div class="f-meta"><span>🕘 '+esc(d.slice(11))+(e.ev_end?' – '+esc(fDate(e.ev_end).slice(11)):'')+'</span>'+(e.ev_who?'<span>🎤 '+esc(e.ev_who)+'</span>':'')+(e.ev_place?'<span>📍 '+esc(e.ev_place)+'</span>':'')+'<span>'+(up?'Sắp diễn ra':'Đã diễn ra')+'</span></div></div></div>'
  +'<div class="f-ev-more">'+(e.body?'<div class="f-body">'+fBody(e.body)+'</div>':'')+'<div class="f-row">'+(up&&e.ev_link?'<a class="btn p sm" href="'+esc(e.ev_link)+'" target="_blank" rel="noopener">▶ Tham gia / xem trực tiếp</a>':'')+(e.ev_rec?'<a class="btn sm" href="'+esc(e.ev_rec)+'" target="_blank" rel="noopener">Xem lại</a>':'')+(up?'<button class="btn sm f-rsvp'+(on?' on':'')+'" data-r="'+esc(e.id)+'" data-t="'+esc(e.title)+'" data-s="'+esc(e.ev_start)+'" type="button">'+(on?"★ Đã quan tâm":"☆ Quan tâm")+' <b>'+(e.nrsvp||0)+'</b></button>':'')+(open?'':'<a href="#" class="f-open" data-p="'+esc(e.id)+'">Trang sự kiện →</a>')+(ME&&ME.admin?'<button class="btn sm" data-edit="'+esc(e.id)+'" type="button">✎ Sửa</button><button class="btn sm" data-mod="'+esc(e.id)+'" data-s="an" type="button">Ẩn</button>':'')+'</div></div></article>';}
function fEvForm(e){var f=$("fform");if(!f)return;e=e||{};var v=function(k){return esc(e[k]||"")};
 f.innerHTML='<div class="f-form"><h4>'+(e.id?'Sửa sự kiện':'Tạo sự kiện mới')+'</h4><label>Tên sự kiện *</label><input id="ft" maxlength="200" value="'+v("title")+'" placeholder="Ví dụ: Talk – Kiến trúc nhiệt đới cho nhà phố Việt Nam">'
  +'<div class="f-2"><div><label>Bắt đầu *</label><input id="fs" type="datetime-local" value="'+v("ev_start")+'"></div><div><label>Kết thúc</label><input id="fe" type="datetime-local" value="'+v("ev_end")+'"></div></div>'
  +'<label>Người trình bày / khách mời</label><input id="fw" maxlength="300" value="'+v("ev_who")+'" placeholder="KTS. … , TS. …">'
  +'<div class="f-2"><div><label>Hình thức / địa điểm</label><input id="fpl" maxlength="200" value="'+v("ev_place")+'" placeholder="Online – YouTube Live / Google Meet / Zoom"></div><div><label>Danh mục liên quan</label><select id="fc">'+catOpts(e.cat||"","Không chọn")+'</select></div></div>'
  +'<label>Link tham gia / xem trực tiếp (https://…)</label><input id="fl" maxlength="400" value="'+v("ev_link")+'" placeholder="https://youtube.com/live/… hoặc https://meet.google.com/…">'
  +'<label>Link xem lại sau buổi (https://…)</label><input id="fr" maxlength="400" value="'+v("ev_rec")+'" placeholder="Thêm sau khi buổi diễn ra">'
  +'<label>Giới thiệu</label><textarea id="fb" rows="4" maxlength="5000">'+v("body")+'</textarea><div class="f-row"><button class="btn p" id="fsv" type="button">'+(e.id?'Lưu':'Đăng sự kiện')+'</button><button class="btn" id="fx" type="button">Hủy</button><span id="fm" class="mut"></span></div></div>';
 $("fx").onclick=function(){f.innerHTML="";};
 $("fsv").onclick=function(){var b=this;b.disabled=true;var g=function(i){return $(i).value};
  fPost({action:e.id?"edit":"event",id:e.id||"",title:g("ft"),ev_start:g("fs"),ev_end:g("fe"),ev_who:g("fw"),ev_place:g("fpl"),cat:g("fc"),ev_link:g("fl"),ev_rec:g("fr"),body:g("fb")}).then(function(r){b.disabled=false;if(!r.ok){$("fm").textContent=r.error||"Chưa lưu được.";return;}f.innerHTML='<div class="f-ok">Đã lưu sự kiện.</div>';fEvents();}).catch(function(){b.disabled=false;});};}
function communityBlock(c){
 var h='<div class="sec-h" id="s-cong"><h3>Tài liệu cộng đồng</h3><span id="cong-n">…</span></div><div id="conglist" class="cong-list"><p class="mut">'+typingHTML("Đang tải")+'</p></div>';
 h+=ME?'<details class="ly-more cong-form"><summary><span class="lm-o">+ Lưu tài liệu lên cẩm nang</span><span class="lm-c">Thu gọn</span></summary><div class="ly-d">'
  +'<label>Loại tài liệu</label><select id="cfk">'+Object.keys(KIND_NAME).map(function(k){return '<option value="'+k+'">'+KIND_NAME[k]+'</option>'}).join("")+'</select>'
  +'<label>Tiêu đề *</label><input id="cft" maxlength="200" placeholder="Ví dụ: Giáo trình Nguyên lý nhà ở, nhà xuất bản…">'
  +'<label>Liên kết (https, nếu có)</label><input id="cfu" maxlength="400" placeholder="https://…">'
  +'<label>Ghi chú ngắn</label><textarea id="cfn" maxlength="1000" rows="3" placeholder="Vì sao tài liệu này hữu ích, nội dung chính…"></textarea>'
  +'<div class="acts"><button class="btn p" id="cfs">Gửi để duyệt</button><span class="mut" id="cfm"></span></div></div></details>'
  :'<div class="card empty cong-login">Muốn lưu tài liệu cho mọi người cùng xem? <a href="#/acc">Đăng nhập bằng Gmail hoặc Facebook</a> (tra cứu vẫn miễn phí).</div>';
 return h;}
function communityLoad(c){
 fetch("/api/community?cat="+encodeURIComponent(c.id)).then(function(r){return r.json()}).then(function(j){var L=j.items||[];
  var n=$("cong-n");if(n)n.textContent=L.length+" tài liệu";
  var box=$("conglist");if(!box)return;
  box.innerHTML=L.length?L.map(function(x){return '<div class="card entry cong-card"><h4>'+esc(x.title)+'</h4><div class="badges">'+bd("b-ly",KIND_NAME[x.kind]||"Tài liệu")+bd("",x.by||"Thành viên",1)+'</div>'+(x.note?'<p>'+esc(x.note)+'</p>':'')+'<div class="src">'+(x.src?esc(x.src)+' · ':'')+(x.url?'<a href="'+esc(x.url)+'" target="_blank" rel="noopener ugc">Mở liên kết ↗</a>':'')+'</div></div>'}).join(""):'<p class="mut">Chưa có tài liệu cộng đồng cho danh mục này. Bạn có thể là người đầu tiên lưu!</p>';
 }).catch(function(){var b=$("conglist");if(b)b.innerHTML='<p class="mut">Chưa tải được tài liệu cộng đồng.</p>'});
 if(ME){var go=$("cfs");if(go)go.onclick=function(){var t=$("cft").value.trim(),u=$("cfu").value.trim(),msg=$("cfm");
  if(t.length<4){msg.textContent="Tiêu đề cần ít nhất 4 ký tự.";return;}
  if(u&&!/^https:\/\//i.test(u)){msg.textContent="Liên kết phải bắt đầu bằng https://";return;}
  msg.textContent="Đang gửi…";
  fetch("/api/community",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({cat:c.id,kind:$("cfk").value,title:t,url:u,note:$("cfn").value.trim(),src:""})}).then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j}})}).then(function(x){msg.textContent=x.ok?x.j.msg:"Chưa gửi được, thử lại sau.";if(x.ok){$("cft").value="";$("cfu").value="";$("cfn").value="";}});};}
}
})();
