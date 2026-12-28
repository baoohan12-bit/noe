// NOE Quiz Lab · Chế độ thử cho NOE
// Chỉ chạy trên bản xem trước (địa chỉ có "-git-") khi mở bằng đường dẫn có ?thu=1. Trên quiz.noe.com.vn tệp này không làm gì.
// Máy chủ, thanh toán, email và phản hồi AI đều là giả lập: không gọi máy chủ thật, không ghi Google Sheet.
(function(){
  var h=location.hostname;
  if(!(/-git-[a-z0-9-]+\.vercel\.app$/.test(h)||h==='127.0.0.1'||h==='localhost'))return;
  var K='noe-thu',q=new URLSearchParams(location.search).get('thu'),T=null;
  try{if(q==='0')localStorage.removeItem(K);T=JSON.parse(localStorage.getItem(K)||'null');}catch(e){}
  if(!T&&q!=='1')return;
  var PROFILE=['01','02','03','09','11'],CR={0:0,1:49000,2:99000,3:149000,4:199000,5:249000},H=null;
  function vai(k){return {vai:k,email:'thu@noe.test',name:'Khách thử',phone:'0900000000',token:'thu',credits:k==='cu'?6:0,creditsOld:k==='cu'?3:0,owned:{},combos:{},full:k==='full',profile:k==='profile',val:k==='profile'?share(PROFILE,299000):{},lots:k==='cu'?[{n:3,unit:39800},{n:3,unit:39800}]:[],orders:{},direction:''};}
  function keep(){try{localStorage.setItem(K,JSON.stringify(T));}catch(e){}}
  var COST={'01':1,'02':0,'03':1,'05':1,'07':3,'08':1,'09':2,'10':1,'11':4,'12':5,'14':2,'15':2,'16':1,'17':2,'18':3,'20':1,'21':1,'22':3,'24':1};
  function share(ids,sum){var w=ids.map(function(i){return CR[COST[i]];}),t=w.reduce(function(a,b){return a+b;},0),o={},left=sum,last=-1;w.forEach(function(x,n){if(x)last=n;});ids.forEach(function(i,n){if(!w[n])return;var x=n===last?left:Math.round(sum*w[n]/t);o[i]=x;left-=x;});return o;}
  if(!T){T=vai('full');keep();}
  function acc(){return {email:T.email,name:T.name,phone:T.phone,token:T.token,credits:T.credits,creditsOld:T.creditsOld||0,owned:T.owned,combos:T.combos,full:T.full,profile:T.profile,direction:T.direction};}
  function owns(it){return it==='full'?T.full:it==='profile'?T.full||T.profile:/^combo/.test(it)?T.full||!!T.combos[it.slice(6)]:false;}
  function quote(it){
    var ids=it==='profile'?PROFILE:it==='full'?Object.keys(COST):[],base=H.price(it),sum=0,inP=0,l=[];
    ids.forEach(function(i){var v=T.val[i];if(!v)return;sum+=v;if(it==='full'&&T.profile&&PROFILE.indexOf(i)>=0)inP+=v;else l.push({quiz:i,amount:v});});
    if(inP)l.unshift({label:'Communication Profile',amount:inP});sum=Math.min(sum,base);
    return {success:true,owned:owns(it),basePrice:base,deduct:sum,lines:l,amount:base-sum};
  }
  function grant(o){
    var it=o.item,s={};
    if(/^pack|^single/.test(it)){var n=it==='pack-0'?5:it==='pack-1'?12:+it.slice(7);T.credits+=n;T.lots.push({n:n,unit:o.amount/n});}
    else if(/^combo/.test(it)){T.combos[it.slice(6)]=true;s=share(H.path(+it.slice(6)),o.amount);Object.keys(s).forEach(function(i){T.val[i]=Math.max(T.val[i]||0,s[i]);});}
    else{s=share(it==='profile'?PROFILE:Object.keys(COST),o.amount);Object.keys(s).forEach(function(i){T.val[i]=(T.val[i]||0)+s[i];});T[it]=true;}
    o.paid=true;keep();
  }
  function server(a,d){
    if(a==='account')return {success:true,account:acc()};
    if(a==='requestCode')return {success:true,sent:true};
    if(a==='verifyCode'){T.email=d.email||T.email;if(d.name)T.name=d.name;keep();return {success:true,account:acc()};}
    if(a==='quote')return quote(d.item);
    if(a==='createOrder'){
      if(d.token&&owns(d.item))return {success:false,error:'Tài khoản của bạn đã có quyền này rồi.'};
      var Q=d.token?quote(d.item):{basePrice:H.price(d.item),deduct:0,amount:H.price(d.item),lines:[]},id='THU'+Date.now().toString(36).toUpperCase(),o={item:d.item,amount:Q.amount,paid:false};
      T.name=d.name;T.phone=d.phone;T.email=d.email;T.orders[id]=o;keep();
      if(Q.amount<=0){grant(o);return {success:true,free:true,account:acc()};}
      return {success:true,orderId:id,amount:Q.amount,basePrice:Q.basePrice,deduct:Q.deduct,discount:0,lines:Q.lines,ckContent:'THU NGHIEM',itemLabel:H.label(d.item)};
    }
    if(a==='spend'){
      var c=T.creditsOld>0&&{'07':2,'12':4,'18':2,'22':2}[d.quizId]||COST[d.quizId];if(T.credits<c)return {success:false,error:'not_enough_credits',account:acc()};
      var need=c,x=0;while(need>0&&T.lots.length){var k=Math.min(need,T.lots[0].n);x+=k*T.lots[0].unit;T.lots[0].n-=k;need-=k;if(!T.lots[0].n)T.lots.shift();}
      T.creditsOld=Math.max(0,(T.creditsOld||0)-c);T.credits-=c;T.owned[d.quizId]=true;T.val[d.quizId]=Math.max(T.val[d.quizId]||0,Math.round(x));keep();return {success:true,account:acc()};
    }
    if(a==='bookSession'){
      if(d.type==='dinh-huong'){if(!T.full)return {success:false,error:'not_eligible'};if(T.direction)return {success:false,error:'already'};T.direction='MỚI';keep();return {success:true,sessionId:'DHTHU',key:''};}
      return {success:true,sessionId:'PRTHU1',key:'0123456789abcdef0123456789abcdef'};
    }
    if(a==='prepSession')return {success:true};
    if(a==='gopY')return {success:true};
    return {success:false,error:'Unknown request'};
  }
  var N=' (Phản hồi mẫu của chế độ thử, không phải nhận xét thật.)';
  function ai(b){
    if(b.mode==='compare')return {headline:'Mẫu so sánh hai lần viết',before_quote:'',after_quote:'',what_improved:'Phần này sẽ nêu điều đã thay đổi giữa hai bản viết.'+N,what_still_needs_work:'Phần này sẽ nêu điều còn cần chú ý.',next_step:'Đọc to bản viết lại một lần và sửa chỗ bạn thấy vấp.'};
    var t=String(b.text||''),c=(t.match(/^[^.!?\n]+/)||[t])[0].slice(0,110).trim(),l=H.checks(b.quizId);
    return {assessment_status:'sufficient',headline:'Mẫu hiển thị phản hồi',overall:'Phần này sẽ là nhận xét tổng quát 40–70 từ dựa trên bài viết.'+N,strengths:[{quote:c,analysis:'Phần này sẽ giải thích vì sao câu trích hiệu quả.'}],improvements:[{quote:'',analysis:'Phần này sẽ nêu một điều có thể làm rõ hơn.'}],revised_example:'Phần này sẽ là một cách viết lại, giữ nguyên dữ kiện của bạn.',why_it_helps:'',next_step:'Đọc to câu mở đầu một lần và sửa chỗ bạn thấy vấp.',scope_note:'Phản hồi mẫu, chỉ để xem bố cục.',
      criteria:l.map(function(n,i){return {name:n,status:['Đã thể hiện rõ','Đã thể hiện một phần','Chưa thể hiện','Chưa đủ dữ liệu'][i%4],quote:i?'':c};})};
  }
  function reply(o){return new Promise(function(r){setTimeout(function(){r({ok:true,status:200,json:function(){return Promise.resolve(o);}});},350);});}
  function css(el,s){el.style.cssText=s;return el;}
  window.NOE_THU={
    fetch:function(u,o){
      u=String(u);
      if(u==='/api/noe-profile')return new Promise(function(r){setTimeout(function(){r({ok:false,status:503,json:function(){return Promise.resolve({error:'Chế độ thử không gọi AI nên chưa có góc đọc thêm.'});}});},350);});
      if(u.indexOf('/api/')===0)return reply({source:'ai',feedback:ai(JSON.parse(o.body)),version:'thu'});
      var m=/orderId=([^&]+)/.exec(u);
      if(m){var x=T.orders[decodeURIComponent(m[1])];return reply({status:x&&x.paid?'PAID':'PENDING',account:x&&x.paid?acc():undefined});}
      var b=JSON.parse(o&&o.body||'{}');return reply(server(b.action,b.data||{}));
    },
    // Thay mã QR thật bằng nút giả lập để không ai chuyển nhầm tiền
    pay:function(box,o){
      var p=box.querySelector('.nq-pay');if(!p)return;p.innerHTML='<div><p><b>Chế độ thử: Không cần chuyển tiền.</b></p><button type="button" class="btn btn-dark" id="thuPay">Giả lập đã thanh toán</button></div>';p.style.display='block';
      box.querySelector('#thuPay').addEventListener('click',function(){var x=T.orders[o.orderId];if(!x.paid)grant(x);this.disabled=true;this.textContent='Đã nhận, đợi vài giây…';});
    },
    start:function(hooks){
      H=hooks;H.apply(T.vai==='moi'&&!T.logged?null:acc());
      var bar=css(document.createElement('div'),'position:fixed;left:0;right:0;bottom:0;z-index:60;background:#2b1c14;color:#fff7ee;padding:9px 12px calc(9px + env(safe-area-inset-bottom));font:14px/1.4 inherit;display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:center');bar.id='thuBar';
      var add=function(t,on,f){var b=css(document.createElement('button'),'font:inherit;min-height:36px;padding:5px 12px;border-radius:999px;border:1px solid #c9a98f;cursor:pointer;'+(on?'background:#fff7ee;color:#2b1c14;font-weight:700':'background:transparent;color:#fff7ee'));b.type='button';b.textContent=t;b.setAttribute('aria-pressed',String(!!on));b.addEventListener('click',f);bar.appendChild(b);};
      var draw=function(){
        bar.innerHTML='<b style="margin-right:4px">Chế độ thử</b>';
        [['moi','Khách mới'],['cu','Có 3 credit cũ, 3 mới'],['profile','Có Profile'],['full','Có Deep Dive']].forEach(function(x){add(x[1],T.vai===x[0],function(){T=vai(x[0]);keep();H.apply(x[0]==='moi'?null:acc());draw();});});
        add('Điền kết quả mẫu',false,function(){H.fill();});add('Xóa kết quả',false,function(){H.wipe();});
        add('Thoát',false,function(){try{localStorage.removeItem(K);}catch(e){}H.apply(null);location.href=location.pathname;});
      };
      draw();document.body.appendChild(bar);document.body.style.paddingBottom='120px';
    }
  };
})();
