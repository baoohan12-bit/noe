// NOE Quiz Lab · đo lường và thu email
// - Pixel chỉ chạy trên quiz.noe.com.vn, tắt phần tự thu thập nút bấm của Meta.
// - KHÔNG gửi câu trả lời, điểm hay kết quả Quiz cho Meta hoặc cho máy chủ NOE.
(function(){
  var C=window.NOE_QL||{},SRC='noe-ql-src',Q='noe-ql-lead-queue',FIELDS=['utm_source','utm_medium','utm_campaign','utm_content'];
  function get(k){try{return JSON.parse(localStorage.getItem(k)||'null');}catch(e){return null;}}
  function set(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v));}catch(e){}}

  // Nguồn khách: lấy lần gần nhất có utm
  var qs=new URLSearchParams(location.search),now={},has=false;
  FIELDS.forEach(function(f){var v=(qs.get(f)||'').slice(0,120);now[f]=v;if(v)has=true;});
  if(has)set(SRC,now);
  function source(){return get(SRC)||now;}

  // Meta Pixel
  var on=!!C.PIXEL_ID&&location.hostname==='quiz.noe.com.vn';
  if(on){
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;
    s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('set','autoConfig',false,C.PIXEL_ID);
    fbq('init',C.PIXEL_ID);
    fbq('track','PageView');
  }
  function track(ev,params,id){if(on)try{fbq('track',ev,params||{},id?{eventID:id}:{});}catch(e){}}
  function custom(ev,params){if(on)try{fbq('trackCustom',ev,params||{});}catch(e){}}

  function post(action,data){
    if(!C.LEAD_URL)return Promise.reject(Error('no LEAD_URL'));
    return fetch(C.LEAD_URL,{method:'POST',headers:{'content-type':'text/plain;charset=utf-8'},body:JSON.stringify({action:action,data:data})})
      .then(function(r){return r.json();}).then(function(j){if(!j.success)throw Error(j.error||'failed');return j;});
  }
  function withSource(d){var s=source();FIELDS.forEach(function(f){d[f]=s[f]||'';});return d;}
  // Gửi lỗi thì giữ lại trên máy khách và thử lại ở lần mở trang sau
  function lead(d){
    d=withSource(d);
    return post('createLead',d).catch(function(){set(Q,d);});
  }
  var waiting=get(Q);
  if(waiting&&C.LEAD_URL)post('createLead',waiting).then(function(){set(Q,null);}).catch(function(){});

  window.noeLaunch={
    leadOn:!!C.LEAD_URL,gateFrom:C.GATE_FROM||'',
    landingClick:function(pos){custom('LandingClick',{position:pos});},
    quizStart:function(id){custom('QuizStart',{quiz:id});},
    quizDone:function(id){custom('QuizComplete',{quiz:id});},
    lead:function(d){
      var id='ql-lead-'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
      track('Lead',{content_name:'NOE Quiz Lab · Quiz '+d.quiz},id);
      return lead(d);
    },
    orderCreated:function(o,item){
      track('InitiateCheckout',{value:o.amount,currency:'VND',content_name:'NOE Quiz Lab · '+item},'ql-ic-'+o.orderId);
      post('logOrder',withSource({orderId:o.orderId,item:item})).catch(function(){});
    },
    orderPaid:function(o,item){
      var k='noe-ql-paid-'+o.orderId;if(get(k))return;set(k,1);
      track('Purchase',{value:o.amount,currency:'VND',content_name:'NOE Quiz Lab · '+(item||'')},'ql-buy-'+o.orderId);
    }
  };
})();
