const l="'Inter','Noto Sans Arabic',Arial,'Segoe UI',Tahoma,sans-serif",p="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=Noto+Sans+Arabic:wght@300;400;500;600;700;800&display=swap";function s(e){return String(e??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")}function c(){return`<style>
    @page { size: A4; margin: 12mm; }
    html, body { margin: 0; padding: 0; background: #ffffff; }
    body {
      font-family: ${l};
      font-size: 12px;
      line-height: 1.5;
      color: #1e293b;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    h1 { font-size: 19px; margin: 0 0 4px; }
    h2 { font-size: 14px; margin: 14px 0 6px; padding: 5px 8px; background: #ebf1fc; border-radius: 5px; }
    h3 { font-size: 11px; margin: 10px 0 4px; color: #475569; text-transform: uppercase; letter-spacing: .04em; }
    p { margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; margin: 0 0 10px; }
    th, td { padding: 5px 6px; text-align: start; vertical-align: top; border-bottom: 1px solid #e2e8f0; }
    th { background: #f1f5f9; font-weight: 600; border-bottom: 1px solid #cbd5e1; }
    thead { display: table-header-group; }
    tr { break-inside: avoid; page-break-inside: avoid; }
    h2, h3 { break-after: avoid; page-break-after: avoid; }
    .num, .bidi-num { unicode-bidi: plaintext; }
    .bidi-iso { unicode-bidi: isolate; }
    /* Arabic letter joins must never be broken by tracking. */
    [dir="rtl"] * { letter-spacing: normal !important; }
    [dir="rtl"] :where(span, p, td, li, label, strong, b, small, div, h1, h2, h3, h4):not(:has(*)) {
      unicode-bidi: plaintext;
      text-align: match-parent;
      text-align: -webkit-match-parent;
    }
  </style>`}function m({html:e,title:i="Document",dir:a="ltr"}){const o=a==="rtl"?"rtl":"ltr";return`<!doctype html><html dir="${o}" lang="${o==="rtl"?"ar":"en"}"><head><meta charset="utf-8"><title>${s(i)}</title><style>@import url('${p}');</style>`+c()+`</head><body>${e}</body></html>`}async function f({html:e,filename:i="document.pdf",dir:a}){if(typeof document>"u")return;const o=a||(document.documentElement.dir==="rtl"?"rtl":"ltr"),d=String(i).replace(/\.pdf$/i,""),n=document.createElement("iframe");n.setAttribute("aria-hidden","true"),n.style.cssText="position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;",document.body.appendChild(n);const t=n.contentWindow;t.document.open(),t.document.write(m({html:e,title:d,dir:o})),t.document.close();const r=()=>{n.parentNode&&n.parentNode.removeChild(n)};t.addEventListener("afterprint",r),t.document.fonts&&await t.document.fonts.ready,t.focus(),t.print(),setTimeout(r,12e4)}async function u({html:e,filename:i,dir:a}){await f({html:e,filename:i,dir:a})}export{l as P,m as b,u as d,s as e};
