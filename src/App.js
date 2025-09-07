import React, { useEffect, useMemo, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { api } from "./electron-shim";   // <<< SADECE BURAYA EKLE
import { useFirebaseSync } from "./useFirebaseSync";
// import { useAlerts } from "./useAlerts";
// worker:
try { /* @ts-ignore */ 
  pdfjsLib.GlobalWorkerOptions.workerSrc = 
    `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`; 
} catch {}
import "./style.css";
import "./style-desktop.css";


/* ======================= LocalStorage Hook ======================= */
function useLS(key, initial) {
  const [state, setState] = useState(() => {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : initial; }
    catch { return initial; }
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(state)); } catch {}
  }, [key, state]);
  return [state, setState];
}

/* ========================== Temalar ========================== */
const BASE = {
  light:   { bg:"#f7f8fb", card:"#fff",     line:"#e5e7eb", text:"#111827", muted:"#6b7280", primary:"#2563eb", ok:"#16a34a", warn:"#f59e0b", danger:"#ef4444" },
  slate:   { bg:"#0f172a", card:"#111827",  line:"#1f2937", text:"#e5e7eb", muted:"#9ca3af", primary:"#7c3aed", ok:"#22c55e", warn:"#f59e0b", danger:"#ef4444" },
  dark:    { bg:"#0b0f17", card:"#0f1524",  line:"#172033", text:"#dbe4ff", muted:"#8da2c0", primary:"#6366f1", ok:"#22c55e", warn:"#f59e0b", danger:"#ef4444" },
  vibrant: { bg:"#0a0b12", card:"#17182f",  line:"#272a53", text:"#eaeaff", muted:"#a8b0ff", primary:"#8b5cf6", ok:"#22d3ee", warn:"#fbbf24", danger:"#fb7185" },
  ocean:   { bg:"#071824", card:"#0e2433",  line:"#15384d", text:"#dff6ff", muted:"#9ad1e8", primary:"#3db7ff", ok:"#22c55e", warn:"#f59e0b", danger:"#ef4444" },
  coffee:  { bg:"#0f0d0b", card:"#1a1410",  line:"#2a211c", text:"#efe6dd", muted:"#b6a79a", primary:"#d6a65c", ok:"#4ade80", warn:"#fbbf24", danger:"#f87171" },
};
const GLASS_ACCENTS = {
  blue:   { primary:"#60a5fa", tint:"rgba(96,165,250,.18)" },
  green:  { primary:"#34d399", tint:"rgba(52,211,153,.18)" },
  teal:   { primary:"#2dd4bf", tint:"rgba(45,212,191,.18)" },
  purple: { primary:"#a78bfa", tint:"rgba(167,139,250,.18)" },
  rose:   { primary:"#f472b6", tint:"rgba(244,114,182,.18)" },
  amber:  { primary:"#fbbf24", tint:"rgba(251,191,36,.18)" },
  slate:  { primary:"#94a3b8", tint:"rgba(148,163,184,.18)" },
};
function glassTheme(accent="blue"){
  const a = GLASS_ACCENTS[accent] || GLASS_ACCENTS.blue;
  return {
    bg:"#0b1220", card:"rgba(255,255,255,.06)", line:"rgba(255,255,255,.12)",
    text:"#e5e7eb", muted:"#9ca3af",
    primary:a.primary, ok:"#22c55e", warn:"#f59e0b", danger:"#ef4444",
    glassTint:a.tint,
  };
}

/* ====================== Yardımcılar ====================== */
const CURRENCY = "TRY";
const pad = (n)=>String(n).padStart(2,"0");
const todayISO = () => new Date().toISOString().slice(0,10);
function fmtDate(iso, fmt="dd.MM.yyyy"){
  if(!iso) return "—"; const d=new Date(iso); if(isNaN(d)) return iso;
  const map = { dd:pad(d.getDate()), MM:pad(d.getMonth()+1), yyyy:d.getFullYear() };
  return fmt.replace("dd",map.dd).replace("MM",map.MM).replace("yyyy",map.yyyy);
}
const daysLeft = (iso)=> iso ? Math.ceil((new Date(iso)-new Date())/86400000) : 9e9;
const toDataURL = (file)=> new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(file); });

async function extractDateFromPDF(file){
  try{
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({data:buf}).promise;
    let text=""; for(let i=1;i<=Math.min(pdf.numPages,2);i++){ const p=await pdf.getPage(i); const t=await p.getTextContent(); text += t.items.map(it=>it.str).join(" ")+" "; }
    const s=text.toLowerCase(); const re=/(\d{1,2}[.\-/]\d{1,2}[.\-/]\d{2,4}|\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/g;
    let best=null,m; while((m=re.exec(s))){ const win=s.slice(Math.max(0,m.index-60), m.index+60); let score=0;
      if(/sigorta|poliçe|kasko|trafik/.test(win)) score+=3;
      if(/muayene|tüv|tuv|egzoz/.test(win)) score+=2;
      if(/ruhsat/.test(win)) score+=1;
      if(!best || score>(best.score||0)) best={raw:m[0],score};
    }
    if(!best) return "";
    const raw = best.raw.replace(/-/g,"."); const p = raw.split(/[./]/);
    if(p.length===3){ let[a,b,c]=p; if(a.length===4) return `${a}-${pad(b)}-${pad(c)}`; if(c.length===2) c="20"+c; return `${c}-${pad(b)}-${pad(a)}`; }
  }catch{}
  return "";
}
function loadLegacy(key, fallback, candidates=[]){
  try{
    const raw = localStorage.getItem(key); if(raw) return JSON.parse(raw);
    for(const k of candidates){ const r = localStorage.getItem(k); if(r) return JSON.parse(r); }
  }catch{}
  return fallback;
}

/* === PDF & Görsel renk yardımcıları === */
function primaryFromSettings(settings){
  return settings.pdfPrimaryColor || (
    settings.theme==="glass"
      ? (GLASS_ACCENTS[settings.glassAccent]?.primary || "#1b2a3a")
      : (BASE[settings.theme]?.primary || "#1b2a3a")
  );
}
function overlayRGBA(hex, opacity){
  const c = (hex||"#0b1220").replace("#",""); const r=parseInt(c.slice(0,2),16), g=parseInt(c.slice(2,4),16), b=parseInt(c.slice(4,6),16);
  return `rgba(${r},${g},${b},${Math.max(0,Math.min(0.8,opacity||0))})`;
}

/* ==================== CSV & ICS ==================== */
function download(filename, text, mime="text/plain"){
  const a=document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], {type:mime})); a.download = filename; a.click();
}
function exportRentalsCSV(rows){
  const headers = ["Plaka","Müşteri","Başlangıç","Bitiş","Periyot","Ücret","KM Baş.","KM Bit.","KM Fark"];
  const sep = ";";
  const esc = (s)=> String(s).includes(sep)||/["\n\r]/.test(String(s)) ? `"${String(s).replace(/"/g,'""')}"` : String(s);
  const body = rows.map(r=>{
    const diff = (r.startKm!=null && r.endKm!=null) ? (r.endKm-r.startKm) : "";
    return [
      r.plate||"", r.customer||"",
      fmtDate(r.startDate,"yyyy-MM-dd"), fmtDate(r.endDate,"yyyy-MM-dd"),
      r.per||"", String(Number(r.rate||0)).replace(/\./g,","), r.startKm??"", r.endKm??"", diff
    ].map(esc).join(sep);
  }).join("\r\n");
  const csv = [headers.map(esc).join(sep), body].join("\r\n");
  const blob = new Blob(["\uFEFF"+csv], {type:"text/csv;charset=utf-8"}); // UTF-8 BOM
  const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=`kiralamalar_${todayISO()}.csv`; a.click();
}
function exportICS({vehicles,reservations,maintenance}){
  const lines = [ "BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Rehber Filo//TR" ];
  const pushEvt=(summary, dt, uid)=> {
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${uid}@rehber-filo`);
    lines.push(`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,"").split(".")[0]}Z`);
    lines.push(`DTSTART;VALUE=DATE:${dt.replaceAll("-","")}`);
    lines.push(`SUMMARY:${summary}`);
    lines.push("END:VEVENT");
  };
  reservations.forEach(z=> pushEvt(`Rez: ${z.plate} – ${z.customer}`, z.from, z.id||z.plate+z.from));
  reservations.forEach(z=> pushEvt(`Rez Bitiş: ${z.plate}`, z.to, (z.id||z.plate)+z.to));
  maintenance.forEach(m=> pushEvt(`Bakım: ${m.plate}`, m.date, m.id||m.plate+m.date));
  vehicles.forEach(v=> v.insurance && pushEvt(`Sigorta: ${v.plate}`, v.insurance, v.plate+"-ins"));
  vehicles.forEach(v=> v.inspection && pushEvt(`Muayene: ${v.plate}`, v.inspection, v.plate+"-insp"));
  lines.push("END:VCALENDAR");
  download(`rehber_filo_${todayISO()}.ics`, lines.join("\r\n"), "text/calendar");
}

/* ==================== PDF ==================== */
function openHTMLasPrint(html){
  const w = window.open("", "_blank", "width=900,height=700");
  if(!w){ alert("Popup engellendi."); return; }
  w.document.open(); w.document.write(html); w.document.close();
}
function printRentalSummary({ rental, settings }){
  const PRI = primaryFromSettings(settings);
  const MET = settings.pdfAccentMetal || "#94a3b8";
  const logo = settings.logo || "";
  const company = settings.companyName || "REHBER OTOMOTİV Filo";
  const vno = settings.taxNumber ? ` • Vergi No: ${settings.taxNumber}` : "";
  const addr = settings.address ? ` • ${settings.address}` : "";
  const price = (rental.rate!=null)
    ? Number(rental.rate).toLocaleString("tr-TR",{style:"currency",currency:"TRY",maximumFractionDigits:0})
    : "—";
  const kmDiff = (rental.startKm!=null && rental.endKm!=null) ? (rental.endKm-rental.startKm) : "—";

  const html = `
<!doctype html><html><head><meta charset="utf-8"/>
<title>Özet - ${rental.plate||"-"}</title>
<style>
  @media print { body{-webkit-print-color-adjust:exact;print-color-adjust:exact} }
  *{box-sizing:border-box} html,body{height:100%}
  body{margin:0;background:#ffffff;color:#0f172a;font:14px system-ui,-apple-system,Segoe UI,Roboto}
  .wm{position:fixed;inset:0;margin:auto;opacity:.09;filter:grayscale(100%);width:60%;max-width:900px;pointer-events:none}
  .hero{height:120px;background:linear-gradient(135deg, ${PRI}, #0b1220); color:#fff; display:flex; align-items:center; padding:22px}
  .hero .logo{width:64px;height:64px;border-radius:10px;object-fit:contain;background:#fff1;border:1px solid #ffffff33;margin-right:14px}
  .hero .ttl{font-size:22px;font-weight:800;letter-spacing:.2px}
  .hero .meta{opacity:.9;font-size:12px}
  .card{margin:-40px auto 0; width:calc(100% - 48px); background:#fff; border-radius:14px; border:1px solid #e2e8f0; box-shadow:0 10px 30px rgba(0,0,0,.08); padding:18px; position:relative}
  table{width:100%;border-collapse:collapse;margin-top:8px}
  th,td{padding:10px 8px;border-bottom:1px solid #e9edf3}
  th{background:#f8fafc;color:${PRI};font-size:12px;text-align:left}
  .muted{color:#475569}
  .line{height:2px;background:linear-gradient(90deg, ${MET}, transparent)}
  .foot{display:flex;justify-content:space-between;margin-top:16px;font-size:12px}
  .sign{min-width:220px;text-align:center;border-top:1px solid #e2e8f0;padding-top:6px}
  .tag{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border:1px solid #e2e8f0;border-radius:999px;font-size:12px;color:#334155}
  .dot{width:8px;height:8px;border-radius:50%;background:${MET}}
  @media screen { .card{animation:pop .35s ease} @keyframes pop{from{transform:translateY(6px);opacity:.0}to{transform:none;opacity:1}} }
</style></head>
<body>
  ${logo?`<img class="wm" src="${logo}" alt="wm"/>`:""}
  <div class="hero">
    ${logo?`<img class="logo" src="${logo}"/>`:""}
    <div>
      <div class="ttl">Kiralama Özeti – ${rental.plate||"-"}</div>
      <div class="meta">${company}${vno}${addr}</div>
      <div class="meta" style="margin-top:4px;"><span class="tag"><span class="dot"></span> Tarih: ${new Date().toLocaleDateString("tr-TR")}</span></div>
    </div>
  </div>

  <div class="card">
    <div class="line"></div>
    <table>
      <thead><tr>
        <th>Plaka</th><th>Müşteri</th><th>Başlangıç</th><th>Bitiş</th><th>Periyot</th><th>Ücret</th><th>KM Fark</th>
      </tr></thead>
      <tbody><tr>
        <td>${rental.plate||"-"}</td>
        <td>${rental.customer||"-"}</td>
        <td>${fmtDate(rental.startDate||rental.start, "dd.MM.yyyy")}</td>
        <td>${fmtDate(rental.endDate||rental.end, "dd.MM.yyyy")}</td>
        <td>${rental.per||"-"}</td>
        <td>${price}</td>
        <td>${kmDiff}</td>
      </tr></tbody>
    </table>
    ${settings.pdfIncludeCustomerNote && rental.note ? `<div class="muted" style="margin-top:10px">Müşteri Notu: ${rental.note}</div>` : ""}
    <div class="foot">
      <div class="muted">Oluşturma: ${new Date().toLocaleDateString("tr-TR")}</div>
      ${settings.pdfIncludeSignArea?`<div class="sign">Yetkili İmza</div>`:""}
    </div>
  </div>
  <script>addEventListener('load',()=>{print();setTimeout(()=>close(),300);});</script>
</body></html>`;
  openHTMLasPrint(html);
}
function printInvoice({ rental, settings }){
  const PRI = primaryFromSettings(settings);
  const MET = settings.pdfAccentMetal || "#94a3b8";
  const logo = settings.logo || "";
  const company = settings.companyName || "REHBER OTOMOTİV Filo";
  const vno = settings.taxNumber ? `Vergi No: ${settings.taxNumber}` : "";
  const addr = settings.address || "";
  const price = Number(rental.rate||0).toLocaleString("tr-TR",{style:"currency",currency:"TRY",maximumFractionDigits:0});
  const html = `
<!doctype html><html><head><meta charset="utf-8"/>
<title>Fatura - ${rental.plate||"-"}</title>
<style>
  @media print { body{-webkit-print-color-adjust:exact;print-color-adjust:exact} }
  *{box-sizing:border-box} body{margin:0;background:#ffffff;color:#0f172a;font:14px system-ui,-apple-system,Segoe UI,Roboto}
  .wm{position:fixed;inset:0;margin:auto;opacity:.08;filter:grayscale(100%);width:65%;max-width:950px;pointer-events:none}
  .hero{height:120px;background:linear-gradient(135deg, ${PRI}, #0b1220); color:#fff; display:flex; align-items:center; padding:22px}
  .logo{width:64px;height:64px;border-radius:10px;object-fit:contain;background:#fff1;border:1px solid #ffffff33;margin-right:14px}
  .ttl{font-size:22px;font-weight:900;letter-spacing:.3px}
  .meta{opacity:.9;font-size:12px}
  .paper{margin:-40px auto 0; width:calc(100% - 48px); background:#fff; border-radius:14px; border:1px solid #e2e8f0; box-shadow:0 10px 30px rgba(0,0,0,.08); padding:18px; position:relative}
  table{width:100%;border-collapse:collapse;margin-top:10px}
  th,td{padding:10px 8px;border-bottom:1px solid #e9edf3}
  th{text-align:left;background:#f8fafc;color:${PRI};font-size:12px}
  .r{text-align:right}
  .tot{margin-top:8px;text-align:right;font-weight:800;font-size:16px}
  .strip{height:3px;background:linear-gradient(90deg, ${MET}, transparent)}
</style></head>
<body>
  ${logo?`<img class="wm" src="${logo}" alt="wm"/>`:""}
  <div class="hero">
    ${logo?`<img class="logo" src="${logo}"/>`:""}
    <div>
      <div class="ttl">FATURA</div>
      <div class="meta">${company}</div>
      <div class="meta">${[vno,addr].filter(Boolean).join(" • ")}</div>
    </div>
  </div>

  <div class="paper">
    <div class="strip"></div>
    <table>
      <thead><tr><th>Açıklama</th><th class="r">Tutar</th></tr></thead>
      <tbody>
        <tr>
          <td>${rental.per||"Kiralama"} – ${rental.plate||"-"} – ${fmtDate(rental.startDate,"dd.MM.yyyy")} / ${fmtDate(rental.endDate,"dd.MM.yyyy")}</td>
          <td class="r">${price}</td>
        </tr>
      </tbody>
    </table>
    <div class="tot">TOPLAM: ${price}</div>
  </div>
  <script>addEventListener('load',()=>{print();setTimeout(()=>close(),300);});</script>
</body></html>`;
  openHTMLasPrint(html);
}
function printCompletedRentals({ rentals, settings }){
  const openOnes = rentals.filter(r=>!r.endDate);
  if(!openOnes.length){ alert("Açık sözleşme yok."); return; }
  openOnes.forEach((r,i)=> setTimeout(()=> printRentalSummary({rental:r, settings}), i*300));
}

/* ============================ App ============================ */
export default function App() {
  // Firebase senkronizasyon
  const { isOnline, lastSync, syncToFirebase, syncFromFirebase } = useFirebaseSync();
  // const { alertSettings, alerts, calculateAlerts, updateAlertSettings, clearAlerts } = useAlerts();

// (varsa) ping testi:
useEffect(() => {
  try {
    api?.ping?.().then((msg) => console.log("[electron ping]", msg));
  } catch (e) {
    console.warn("electron ping skipped", e);
  }
}, []);

// PWA Service Worker kaydı
useEffect(() => {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
      .then((registration) => {
        console.log('SW registered: ', registration);
      })
      .catch((registrationError) => {
        console.log('SW registration failed: ', registrationError);
      });
  }
}, []);

// Uyarıları hesapla
// useEffect(() => {
//   calculateAlerts(vehicles, rentals, maintenance);
// }, [vehicles, rentals, maintenance, calculateAlerts]);

  /* --------------- Ayarlar / Tema --------------- */
  const [settings, setSettings] = useLS("rehber-settings-v3", {
    companyName:"REHBER OTOMOTİV – Filo",
    iban:"", taxNumber:"", address:"",
    theme:"glass", glassAccent:"green",
    autoDayNight:true,
    customColorsEnabled:false,
    customColors:{ primary:"#22c55e", ok:"#22c55e", warn:"#f59e0b", danger:"#ef4444" },
    backgroundStyle:"solid",
    // yeni:
    backgroundImage:"rehber-bg.png",
    overlayColor:"#0b1220",
    overlayOpacity:0.45,
    pdfPrimaryColor:"#1b2a3a",
    pdfAccentMetal:"#94a3b8",
    // görünüm
    compactTable:true, iconSize:"small", fontWeight:"700", lineHeight:"M", dateFormat:"dd.MM.yyyy",
    // davranış
    kpiChipsEnabled:true, rememberLastTab:true, lastTab:"araclar", singleOpenAccordion:true, openSettingsPanelKey:"Genel",
    // pdf
    pdfIncludeCustomerNote:true, pdfIncludeSignArea:true,
  });

  const effectiveThemeKey = useMemo(()=>{
    if(!settings.autoDayNight) return settings.theme;
    const hour = new Date().getHours();
    const dayTheme = (settings.theme==="glass" ? "glass" : "light");
    const nightTheme = (settings.theme==="glass" ? "glass" : "dark");
    return (hour>=7 && hour<19) ? dayTheme : nightTheme;
  }, [settings.autoDayNight, settings.theme]);

  let THEME = effectiveThemeKey==="glass" ? glassTheme(settings.glassAccent) : (BASE[effectiveThemeKey] || BASE.slate);
  if(settings.customColorsEnabled){
    THEME = {...THEME, ...{
      primary:settings.customColors.primary||THEME.primary,
      ok:settings.customColors.ok||THEME.ok,
      warn:settings.customColors.warn||THEME.warn,
      danger:settings.customColors.danger||THEME.danger,
    }};
  }

  /* --------------- Veriler --------------- */
  const [vehicles, setVehicles] = useLS("rehber-vehicles-v2", loadLegacy("rehber-vehicles-v2", [], ["rehber-vehicles-v1","vehicles","araclar"]));
  const [rentals, setRentals]   = useLS("rehber-rentals-v2",  loadLegacy("rehber-rentals-v2",  [], ["rehber-rentals-v1","rentals","kiralamalar","rents"]));
  const [reservations, setReservations] = useLS("rehber-reservations-v2", loadLegacy("rehber-reservations-v2", [], ["rehber-reservations-v1","rezervasyonlar"]));
  const [maintenance, setMaintenance]   = useLS("rehber-maintenance-v2",  loadLegacy("rehber-maintenance-v2",  [], ["rehber-maintenance-v1","bakim"]));



  /* --------------- UI --------------- */
  const [tab, setTab] = useState(settings.rememberLastTab ? settings.lastTab : "araclar");
  useEffect(()=>{ if(settings.rememberLastTab) setSettings(s=>({...s, lastTab:tab })); }, [tab]);

  const containerStyle = useMemo(()=>{
    const lh = settings.lineHeight==="S"?1.2:settings.lineHeight==="L"?1.8:1.5;
    const base = { fontWeight:Number(settings.fontWeight), lineHeight:lh, color:THEME.text, minHeight:"100vh", backgroundColor:THEME.bg };

    // görsel + overlay
    const layer1 = settings.backgroundImage
      ? {
          backgroundImage: `
            linear-gradient(${overlayRGBA(settings.overlayColor, settings.overlayOpacity)}, ${overlayRGBA(settings.overlayColor, settings.overlayOpacity)}),
            url(${settings.backgroundImage})
          `,
          backgroundSize: "cover",
          backgroundPosition: "center center",
          backgroundAttachment: "fixed",
        }
      : {};

    // alternatif desenler (görsel yoksa)
    const layer0 = (!settings.backgroundImage && settings.backgroundStyle!=="solid")
      ? (settings.backgroundStyle==="dots"
          ? { backgroundImage:`radial-gradient(${THEME.line} 1px, transparent 1px)`, backgroundSize:"20px 20px", backgroundColor:THEME.bg }
          : settings.backgroundStyle==="grid"
            ? { backgroundImage:`linear-gradient(${THEME.line} 1px, transparent 1px), linear-gradient(90deg, ${THEME.line} 1px, transparent 1px)`, backgroundSize:"24px 24px", backgroundColor:THEME.bg }
            : { background: THEME.bg, backdropFilter:"blur(6px)" })
      : {};

    return { ...base, ...layer0, ...layer1 };
  }, [settings.lineHeight, settings.fontWeight, settings.backgroundStyle, settings.backgroundImage, settings.overlayColor, settings.overlayOpacity, THEME]);

  /* --------------- Arama & KPI --------------- */
  const [q, setQ] = useState("");
  const stats = useMemo(()=>{
    const total = vehicles.length;
    const rented = vehicles.filter(v=>v.status==="kirada").length;
    const free = total - rented;
    const openContracts = rentals.filter(r=>!r.endDate).length;
    return { total, rented, free, openContracts };
  }, [vehicles, rentals]);

  /* --------------- Araç CRUD --------------- */
  const [newVeh, setNewVeh] = useState({ plate:"", brand:"", model:"", km:0, insurance:"", inspection:"", status:"müsait", files:{} });
  const [editVeh, setEditVeh] = useState(null); // Düzenleme modal'ı için
  
  async function attachNewFile(key,file){
    const dataURL = await toDataURL(file);
    let extra={};
    if(file.type.includes("pdf") && (key==="insuranceFile"||key==="inspectionFile")){
      const auto = await extractDateFromPDF(file);
      if(key==="insuranceFile" && auto && !newVeh.insurance) extra.insurance=auto;
      if(key==="inspectionFile" && auto && !newVeh.inspection) extra.inspection=auto;
    }
    setNewVeh(v=>({...v, files:{...(v.files||{}),[key]:dataURL}, ...extra}));
  }
  
  async function attachEditFile(key,file){
    const dataURL = await toDataURL(file);
    let extra={};
    if(file.type.includes("pdf") && (key==="insuranceFile"||key==="inspectionFile")){
      const auto = await extractDateFromPDF(file);
      if(key==="insuranceFile" && auto && !editVeh.insurance) extra.insurance=auto;
      if(key==="inspectionFile" && auto && !editVeh.inspection) extra.inspection=auto;
    }
    setEditVeh(v=>({...v, files:{...(v.files||{}),[key]:dataURL}, ...extra}));
  }
  
  const addVehicle=()=>{
    if(!newVeh.plate.trim()) return alert("Plaka gerekli");
    if(vehicles.some(v=>v.plate.toLowerCase()===newVeh.plate.toLowerCase())) return alert("Bu plaka zaten var");
    setVehicles(a=>[{...newVeh, km:Number(newVeh.km||0)}, ...a]);
    setNewVeh({ plate:"", brand:"", model:"", km:0, insurance:"", inspection:"", status:"müsait", files:{} });
  };
  
  const editVehicle=(plate)=>{
    const v=vehicles.find(x=>x.plate===plate); 
    if(!v) return;
    setEditVeh({...v, km:Number(v.km||0)});
  };
  
  const saveEditVehicle=()=>{
    if(!editVeh) return;
    if(!editVeh.plate.trim()) return alert("Plaka gerekli");
    
    // Plaka değiştiyse kontrol et
    const originalVeh = vehicles.find(x=>x.plate===editVeh.plate);
    if(originalVeh && originalVeh !== vehicles.find(x=>x.plate===editVeh.plate)) {
      // Plaka değişmiş, yeni plaka kontrolü
      if(vehicles.some(v=>v.plate.toLowerCase()===editVeh.plate.toLowerCase() && v !== originalVeh)) {
        return alert("Bu plaka zaten var");
      }
    }
    
    setVehicles(a=>a.map(x=> x.plate===editVeh.plate?{...editVeh, km:Number(editVeh.km||0)}:x));
    setEditVeh(null);
  };
  const removeVehicle=(plate)=>{
    if(!window.confirm("Aracı silinsin mi?")) return;
    setVehicles(a=>a.filter(v=>v.plate!==plate));
    setRentals(a=>a.filter(r=>r.plate!==plate));
    setReservations(a=>a.filter(z=>z.plate!==plate));
    setMaintenance(a=>a.filter(m=>m.plate!==plate));
  };
  const attachDoc = async (plate, key, file)=>{
    const dataURL = await toDataURL(file);
    let autoDate = ""; if(file.type.includes("pdf") && (key==="insuranceFile"||key==="inspectionFile")) autoDate = await extractDateFromPDF(file);
    setVehicles(a=>a.map(v=>{
      if(v.plate!==plate) return v;
      const next = {...v, files:{...(v.files||{}), [key]:dataURL}};
      if(key==="insuranceFile" && autoDate && !next.insurance) next.insurance=autoDate;
      if(key==="inspectionFile" && autoDate && !next.inspection) next.inspection=autoDate;
      return next;
    }));
  };
  const clearDoc=(plate,key)=> setVehicles(a=>a.map(v=> v.plate===plate?{...v, files:{...(v.files||{}), [key]:undefined}}:v));
  const openDoc=(dataURL)=>{
    if(!dataURL) return alert("Belge yok");
    const w=window.open(); w.document.write(`<html><head><title>Belge</title></head>
      <body style='margin:0;background:#0b1220;display:flex;align-items:center;justify-content:center'>`);
    if(String(dataURL).startsWith("data:application/pdf"))
      w.document.write(`<embed src='${dataURL}' type='application/pdf' width='100%' height='100%'/>`);
    else w.document.write(`<img src='${dataURL}' style='max-width:100%;max-height:100vh;object-fit:contain'/>`);
    w.document.write(`</body></html>`); w.document.close();
  };

  /* --------------- Kiralama / Teslim --------------- */
  const [expandedPlate, setExpandedPlate] = useState(null);
  const [rentDraft, setRentDraft] = useState(null);   // { plate, customer, per, rate, startDate, startKm }
  const [returnDraft, setReturnDraft] = useState(null);// { rentalId, endDate, endKm }

  const openRent=(v)=>{
    if(v.status==="kirada") return alert("Araç zaten kirada");
    setExpandedPlate(v.plate); setReturnDraft(null);
    setRentDraft({ plate:v.plate, customer:"", per:"Günlük", rate:"", startDate:todayISO(), startKm:v.km||0 });
  };
  const startRent=(e)=>{
    e.preventDefault(); const d=rentDraft; if(!d) return; if(!d.customer) return alert("Müşteri gerekli");
    const rec={ id:Date.now().toString() + Math.random().toString(36).substr(2, 9), plate:d.plate, customer:d.customer, per:d.per, rate:Number(d.rate||0), startDate:d.startDate, startKm:Number(d.startKm||0), endDate:"", endKm:"", note:"" };
    setRentals(a=>[rec, ...a]); setVehicles(a=>a.map(v=>v.plate===d.plate?{...v, status:"kirada"}:v));
    setRentDraft(null); setExpandedPlate(null);
  };
  const openReturn=(v)=>{
    const r = rentals.find(x=>x.plate===v.plate && !x.endDate); if(!r) return alert("Açık sözleşme yok");
    setExpandedPlate(v.plate); setRentDraft(null);
    setReturnDraft({ rentalId:r.id, endDate:todayISO(), endKm:v.km||r.startKm||0 });
  };
  const finishReturn=(e)=>{
    e.preventDefault(); const d=returnDraft; if(!d) return;
    setRentals(a=>a.map(r=>r.id===d.rentalId?{...r, endDate:d.endDate, endKm:Number(d.endKm||0)}:r));
    const old = rentals.find(x=>x.id===d.rentalId);
    if(old) setVehicles(a=>a.map(v=> v.plate===old.plate?{...v, status:"müsait", km:Number(d.endKm||v.km)}:v));
    setReturnDraft(null); setExpandedPlate(null);
  };

  const addInvoice = async(id,file)=>{ const url=await toDataURL(file); setRentals(a=>a.map(r=>r.id===id?{...r,invoice:url}:r)); };
  const addContract= async(id,file)=>{ const url=await toDataURL(file); setRentals(a=>a.map(r=>r.id===id?{...r,contract:url}:r)); };
  const clearRentalFile=(id,key)=> setRentals(a=>a.map(r=>r.id===id?{...r,[key]:null}:r));
  const [editRental, setEditRental] = useState(null); // Düzenleme modal'ı için
  
  const openEditRental=(id)=>{
    const r=rentals.find(x=>x.id===id); 
    if(!r) return;
    setEditRental({...r, rate:Number(r.rate||0), startKm:Number(r.startKm||0), endKm:Number(r.endKm||0)});
  };
  
  const saveEditRental=()=>{
    if(!editRental) return;
    if(!editRental.customer.trim()) return alert("Müşteri gerekli");
    
    setRentals(a=>a.map(r=>r.id===editRental.id?{...editRental, rate:Number(editRental.rate||0), startKm:Number(editRental.startKm||0), endKm:Number(editRental.endKm||0)}:r));
    setEditRental(null);
  };
  
  const removeRental=(id)=>{ if(!window.confirm("Kiralama silinsin mi?")) return; setRentals(a=>a.filter(r=>r.id!==id)); };

  /* --------------- Rezervasyon & Bakım --------------- */
  const [resDraft, setResDraft] = useState(null);
  const openResNew=()=> setResDraft({ plate:"", customer:"", from:todayISO(), to:todayISO(), place:"" });
  const saveRes=(e)=>{ e.preventDefault(); const d=resDraft;
    if(!d?.plate||!d.customer||!d.from||!d.to) return alert("Eksik bilgi");
    if(d.id) setReservations(a=>a.map(x=>x.id===d.id?d:x));
    else setReservations(a=>[{ id:Date.now().toString() + Math.random().toString(36).substr(2, 9), ...d }, ...a]); setResDraft(null);
  };
  const editRes=(z)=> setResDraft({...z});
  const removeRes=(id)=>{ if(!window.confirm("Rezervasyon silinsin mi?")) return; setReservations(a=>a.filter(x=>x.id!==id)); };

  const [maintDraft, setMaintDraft] = useState({ plate:"", date:todayISO(), km:"", note:"", type:"Bakım" });
  const addMaint=(e)=>{ e.preventDefault(); const d=maintDraft; if(!d.plate) return alert("Plaka gerekli");
    setMaintenance(a=>[{ id:Date.now().toString() + Math.random().toString(36).substr(2, 9), ...d, km:Number(d.km||0) }, ...a]);
    setMaintDraft({ plate:"", date:todayISO(), km:"", note:"", type:"Bakım" });
  };
  const removeMaint=(id)=> setMaintenance(a=>a.filter(m=>m.id!==id));

  /* --------------- Hatırlatmalar & Bildirim --------------- */
  const reminders = useMemo(()=>{
    const list=[];
    vehicles.forEach(v=>{
      if (v.insurance && daysLeft(v.insurance)<=30) list.push({ type:"Sigorta", plate:v.plate, date:v.insurance });
      if (v.inspection && daysLeft(v.inspection)<=30) list.push({ type:"Muayene", plate:v.plate, date:v.inspection });
    });
    maintenance.forEach(m=>{
      const next=new Date(m.date); next.setMonth(next.getMonth()+12);
      const iso=next.toISOString().slice(0,10);
      if(daysLeft(iso)<=30) list.push({ type:"Bakım", plate:m.plate, date:iso });
    });
    return list.sort((a,b)=>a.date.localeCompare(b.date));
  }, [vehicles, maintenance]);

  useEffect(()=>{
    const can = "Notification" in window;
    if(!can) return;
    if(Notification.permission==="default") Notification.requestPermission();
    const key = "notif-guard-"+todayISO();
    if(localStorage.getItem(key)) return;
    reminders.slice(0,5).forEach(r=>{
      const dl = daysLeft(r.date);
      if(dl<=30){
        try { new Notification(`${r.plate} – ${r.type}`, { body:`${fmtDate(r.date)} (${dl} gün kaldı)` }); } catch {}
      }
    });
    localStorage.setItem(key,"1");
  }, [reminders]);

  /* --------------- Filtreler --------------- */
  const filteredVehicles = vehicles.filter(v=>{
    const s=q.toLowerCase();
    return v.plate.toLowerCase().includes(s) || (v.brand||"").toLowerCase().includes(s) || (v.model||"").toLowerCase().includes(s);
  });
  const [rentalQ,setRentalQ]=useState(""); const [rFrom,setRFrom]=useState(""); const [rTo,setRTo]=useState("");
  const vehicleMap = useMemo(()=> new Map(vehicles.map(v=>[v.plate,v])), [vehicles]);
  const filteredRentals = rentals.filter(r=>{
    const s=rentalQ.toLowerCase();
    const veh=vehicleMap.get(r.plate);
    const match = r.plate.toLowerCase().includes(s) || (veh?.brand||"").toLowerCase().includes(s) || (veh?.model||"").toLowerCase().includes(s) || (r.customer||"").toLowerCase().includes(s);
    const start=r.startDate||"0000-01-01"; const end=r.endDate||"9999-12-31";
    const within = (!rFrom || end>=rFrom) && (!rTo || start<=rTo);
    return match && within;
  });

  /* --------------- Export / Import (JSON) --------------- */
  const exportJSON=()=>{
    const json = JSON.stringify({ version:"3.0.0", exportedAt:new Date().toISOString(), vehicles, rentals, reservations, maintenance, settings }, null, 2);
    download("rehber_filo_yedek.json", json, "application/json");
  };
  const importJSON=(file)=>{
    const r=new FileReader();
    r.onload=()=>{ try{
      const obj=JSON.parse(r.result);
      setVehicles(obj.vehicles||[]); setRentals(obj.rentals||[]); setReservations(obj.reservations||[]); setMaintenance(obj.maintenance||[]);
      setSettings(s=>({...s, ...(obj.settings||{})})); 
      
      // Firebase'e senkronize et
      if (isOnline) {
        if (obj.vehicles && obj.vehicles.length > 0) {
          syncToFirebase(obj.vehicles, 'vehicles');
        }
        if (obj.rentals && obj.rentals.length > 0) {
          syncToFirebase(obj.rentals, 'rentals');
        }
        if (obj.reservations && obj.reservations.length > 0) {
          syncToFirebase(obj.reservations, 'reservations');
        }
        if (obj.maintenance && obj.maintenance.length > 0) {
          syncToFirebase(obj.maintenance, 'maintenance');
        }
        if (obj.settings) {
          syncToFirebase(obj.settings, 'settings');
        }
      }
      
      alert("Yedek yüklendi ve Firebase'e senkronize edildi.");
    }catch{ alert("Geçersiz JSON"); } };
    r.readAsText(file);
  };

  /* --------------- Görsel kontroller --------------- */
  const tableClass = settings.compactTable ? "tight" : "";
  const iconStyle  = settings.iconSize==="small" ? {fontSize:14} : {fontSize:16};
  const chipDot = (c)=> <span className="dot" style={{background:c}}/>;

  /* ========================== RENDER ========================== */
  return (
    <div style={{ minHeight:"100vh", ...containerStyle }}>
      <div className="wrap">

        {/* HEADER */}
        <div className="row" style={{ marginBottom:12 }}>
          {settings.logo ? (
            <img src={settings.logo} alt="logo" style={{ height:44, borderRadius:8, border:`1px solid ${THEME.line}` }}/>
          ) : (<div style={{ width:44,height:44,borderRadius:8, background:THEME.card, border:`1px solid ${THEME.line}` }}/>)}
          <div className="glassbar" style={{ fontWeight:800, color:THEME.text }}>{settings.companyName||"REHBER OTOMOTİV – Filo"}</div>
          
          {/* Firebase Senkronizasyon */}
          <div className="glassbar" style={{ fontSize:"12px", color:isOnline ? THEME.ok : THEME.danger }}>
            {isOnline ? "🟢 Çevrimiçi" : "🔴 Çevrimdışı"}
            {lastSync && <div style={{ fontSize:"10px", opacity:0.8 }}>Son senkronizasyon: {lastSync.toLocaleTimeString()}</div>}
          </div>
          
          {/* Uyarı Göstergesi */}
          {/* <div className="glassbar" style={{ 
            fontSize:"12px", 
            color: alerts.length > 0 ? THEME.danger : THEME.ok,
            cursor: "pointer"
          }} onClick={() => {
            // Ayarlar sekmesine git ve uyarıları göster
            setActiveTab('settings');
            // Uyarı accordion'unu aç
            setSettings(s => ({ ...s, openSettingsPanelKey: 'Alerts' }));
          }}>
            {alerts.length > 0 ? `🚨 ${alerts.length} Uyarı` : "✅ Uyarı Yok"}
          </div> */}
          
          {/* Firebase Senkronizasyon Butonları */}
          <button 
            className="btn" 
            onClick={() => {
              if (isOnline) {
                syncToFirebase(vehicles, 'vehicles');
                syncToFirebase(rentals, 'rentals');
                syncToFirebase(reservations, 'reservations');
                syncToFirebase(maintenance, 'maintenance');
                syncToFirebase(settings, 'settings');
                alert('Tüm veriler Firebase\'e senkronize edildi!');
              } else {
                alert('İnternet bağlantısı yok!');
              }
            }}
            style={{ fontSize:"12px" }}
          >
            🔄 Firebase'e Gönder
          </button>
          
          <button 
            className="btn" 
            onClick={() => {
              if (isOnline) {
                if (window.confirm('Firebase\'den veriler çekilsin mi? Mevcut veriler üzerine yazılacak!')) {
                  syncFromFirebase('vehicles', (data) => {
                    if (data && Array.isArray(data)) {
                      setVehicles(data);
                      console.log('Araçlar Firebase\'den yüklendi');
                    }
                  });
                  
                  syncFromFirebase('rentals', (data) => {
                    if (data && Array.isArray(data)) {
                      setRentals(data);
                      console.log('Kiralamalar Firebase\'den yüklendi');
                    }
                  });
                  
                  syncFromFirebase('reservations', (data) => {
                    if (data && Array.isArray(data)) {
                      setReservations(data);
                      console.log('Rezervasyonlar Firebase\'den yüklendi');
                    }
                  });
                  
                  syncFromFirebase('maintenance', (data) => {
                    if (data && Array.isArray(data)) {
                      setMaintenance(data);
                      console.log('Bakım kayıtları Firebase\'den yüklendi');
                    }
                  });
                  
                  syncFromFirebase('settings', (data) => {
                    if (data && typeof data === 'object') {
                      setSettings(data);
                      console.log('Ayarlar Firebase\'den yüklendi');
                    }
                  });
                  
                  alert('Tüm veriler Firebase\'den başarıyla çekildi!');
                }
              } else {
                alert('İnternet bağlantısı yok!');
              }
            }}
            style={{ fontSize:"12px" }}
          >
            ⬇️ Firebase'den Al
          </button>
          
          
          <div className="row" style={{ marginLeft:"auto" }}>
            {[
              ["araclar","🚗 Araçlar"],
              ["kiralamalar","📑 Kiralamalar"],
              ["rezervasyonlar","🗓️ Rezervasyonlar"],
              ["bakim","🛠️ Bakım"],
              ["takvim","📊 Takvim"],
              ["hatirlatmalar","⏰ Hatırlatmalar"],
              ["raporlar","🧾 Fatura/PDF"],
              ["ayarlar","⚙️ Ayarlar"],
            ].map(([k,label])=>(
              <button key={k} className={"btn"+(tab===k?" primary":"")} onClick={()=>setTab(k)}>{label}</button>
            ))}
          </div>
        </div>

        {/* KPI */}
        {settings.kpiChipsEnabled && (
          <div className="legend" style={{ display:"flex", gap:8, justifyContent:"flex-end", marginBottom:10 }}>
            <span className="chip" onClick={()=>setTab("araclar")} style={{cursor:"pointer"}}>{chipDot(THEME.text)}&nbsp;Toplam {stats.total}</span>
            <span className="chip" onClick={()=>setTab("kiralamalar")} style={{cursor:"pointer"}}>{chipDot("#22c55e")}&nbsp;Açık Söz. {stats.openContracts}</span>
            <span className="chip" onClick={()=>setTab("araclar")} style={{cursor:"pointer"}}>{chipDot("#f59e0b")}&nbsp;Kirada {stats.rented}</span>
            <span className="chip" onClick={()=>setTab("araclar")} style={{cursor:"pointer"}}>{chipDot("#16a34a")}&nbsp;Müsait {stats.free}</span>
          </div>
        )}

        {/* ================= Araçlar ================= */}
        {tab==="araclar" && (
          <div className="card">

            {/* Ekleme */}
            <div className="row tight" style={{ marginBottom:10 }}>
              <input placeholder="Plaka" value={newVeh.plate} onChange={e=>setNewVeh({...newVeh, plate:e.target.value.toUpperCase()})}/>
              <input placeholder="Marka" value={newVeh.brand} onChange={e=>setNewVeh({...newVeh, brand:e.target.value})}/>
              <input placeholder="Model" value={newVeh.model} onChange={e=>setNewVeh({...newVeh, model:e.target.value})}/>
              <input type="number" placeholder="KM" value={newVeh.km} onChange={e=>setNewVeh({...newVeh, km:e.target.value})}/>
              <label className="nowrap">Sigorta <input type="date" value={newVeh.insurance} onChange={e=>setNewVeh({...newVeh, insurance:e.target.value})}/></label>
              <label className="nowrap">Muayene <input type="date" value={newVeh.inspection} onChange={e=>setNewVeh({...newVeh, inspection:e.target.value})}/></label>
              <label className="btn">Sigorta PDF/JPG
                <input type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&attachNewFile("insuranceFile",e.target.files[0])}/>
              </label>
              <label className="btn">Muayene PDF/JPG
                <input type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&attachNewFile("inspectionFile",e.target.files[0])}/>
              </label>
              <label className="btn">Ruhsat PDF/JPG
                <input type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&attachNewFile("regFile",e.target.files[0])}/>
              </label>
              <button className="btn ok" onClick={addVehicle}>➕ Aracı Ekle</button>
            </div>

            {/* Araç listesi üst bar */}
            <div className="row" style={{ marginBottom:8 }}>
              <input className="nowrap" placeholder="Plaka / Marka / Model ara…" value={q} onChange={(e)=>setQ(e.target.value)} style={{minWidth:260}} />
              <div style={{flex:1}}/>
              <button className="btn" onClick={exportJSON}>⬇️ Dışa Aktar</button>
              <label className="btn">⬆️ Yedek Yükle
                <input type="file" accept="application/json" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&importJSON(e.target.files[0])}/>
              </label>
              <button className="btn" onClick={()=>exportICS({vehicles,reservations,maintenance})}>📤 iCal (.ics)</button>
            </div>

            {/* Tablo */}
            <table className={tableClass}>
              <thead>
                <tr>
                  <th>Durum</th><th>Plaka</th><th>Marka/Model</th><th>KM</th>
                  <th>Sigorta</th><th>Muayene</th><th>Ruhsat</th><th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {filteredVehicles.length===0 ? (
                  <tr><td colSpan={8} style={{textAlign:"center",color:THEME.muted}}>Araç yok.</td></tr>
                ) : filteredVehicles.map(v=>{
                  const soonIns = v.insurance && daysLeft(v.insurance)<=30;
                  const soonInsp= v.inspection && daysLeft(v.inspection)<=30;
                  return (
                    <React.Fragment key={v.plate}>
                      <tr className="mini">
                        <td className="nowrap">
                          <span title={v.status==="kirada"?"Kirada":"Müsait"} style={{fontSize:18,lineHeight:1}}>{v.status==="kirada"?"🚗":"🔑"}</span>
                        </td>
                        <td className="nowrap"><span className="ell" title={v.plate}>{v.plate}</span></td>
                        <td className="nowrap"><span className="ell" title={`${v.brand||"-"} ${v.model||""}`}>{(v.brand||"-")+" "+(v.model||"")}</span></td>
                        <td className="nowrap">{v.km??"-"}</td>

                        {/* Sigorta */}
                        <td className="nowrap">
                          <div className="row mini">
                            <span className="pill" title={v.insurance||"-"} style={{background:soonIns?"#fde68a":"#e5e7eb",color:"#111"}}>{fmtDate(v.insurance, settings.dateFormat)}</span>
                            <label className="btn icon-btn ghost" title="Sigorta Yükle">
                              <span style={iconStyle}>⬆</span>
                              <input type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&attachDoc(v.plate,"insuranceFile",e.target.files[0])}/>
                            </label>
                            {v.files?.insuranceFile && (
                              <>
                                <button className="btn icon-btn ghost" title="Gör" onClick={()=>openDoc(v.files.insuranceFile)}><span style={iconStyle}>👁</span></button>
                                <button className="btn icon-btn danger" title="Sil" onClick={()=>clearDoc(v.plate,"insuranceFile")}><span style={iconStyle}>🗑</span></button>
                              </>
                            )}
                          </div>
                        </td>

                        {/* Muayene */}
                        <td className="nowrap">
                          <div className="row mini">
                            <span className="pill" title={v.inspection||"-"} style={{background:soonInsp?"#fde68a":"#e5e7eb",color:"#111"}}>{fmtDate(v.inspection, settings.dateFormat)}</span>
                            <label className="btn icon-btn ghost" title="Muayene Yükle">
                              <span style={iconStyle}>⬆</span>
                              <input type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&attachDoc(v.plate,"inspectionFile",e.target.files[0])}/>
                            </label>
                            {v.files?.inspectionFile && (
                              <>
                                <button className="btn icon-btn ghost" title="Gör" onClick={()=>openDoc(v.files.inspectionFile)}><span style={iconStyle}>👁</span></button>
                                <button className="btn icon-btn danger" title="Sil" onClick={()=>clearDoc(v.plate,"inspectionFile")}><span style={iconStyle}>🗑</span></button>
                              </>
                            )}
                          </div>
                        </td>

                        {/* Ruhsat */}
                        <td className="nowrap">
                          <div className="row mini">
                            <label className="btn icon-btn ghost" title="Ruhsat Yükle">
                              <span style={iconStyle}>⬆</span>
                              <input type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&attachDoc(v.plate,"regFile",e.target.files[0])}/>
                            </label>
                            {v.files?.regFile ? (
                              <>
                                <button className="btn icon-btn ghost" title="Gör" onClick={()=>openDoc(v.files.regFile)}><span style={iconStyle}>👁</span></button>
                                <button className="btn icon-btn danger" title="Sil" onClick={()=>clearDoc(v.plate,"regFile")}><span style={iconStyle}>🗑</span></button>
                              </>
                            ) : (<span style={{color:THEME.muted, fontSize:"12px"}}>—</span>)}
                          </div>
                        </td>

                        <td className="nowrap">
                          <div className="row mini">
                            {v.status==="müsait"
                              ? <button className="btn ok" onClick={()=>openRent(v)}>Kiraya Ver</button>
                              : <button className="btn warn" onClick={()=>openReturn(v)}>Teslim Al</button>}
                            <button className="btn" onClick={()=>editVehicle(v.plate)}>Düzenle</button>
                            <button className="btn danger" onClick={()=>removeVehicle(v.plate)}>Sil</button>
                          </div>
                        </td>
                      </tr>

                      {/* Satır altı formlar */}
                      {expandedPlate===v.plate && rentDraft && rentDraft.plate===v.plate && (
                        <tr><td colSpan={8}>
                          <form onSubmit={startRent} className="card">
                            <div style={{fontWeight:700,marginBottom:8}}>Kiraya Ver – {rentDraft.plate}</div>
                            <div className="row">
                              <input placeholder="Müşteri" value={rentDraft.customer} onChange={e=>setRentDraft({...rentDraft, customer:e.target.value})}/>
                              <select value={rentDraft.per} onChange={e=>setRentDraft({...rentDraft, per:e.target.value})}><option>Günlük</option><option>Aylık</option></select>
                              <input type="number" placeholder="Ücret" value={rentDraft.rate} onChange={e=>setRentDraft({...rentDraft, rate:e.target.value})}/>
                              <input type="date" value={rentDraft.startDate} onChange={e=>setRentDraft({...rentDraft, startDate:e.target.value})}/>
                              <input type="number" placeholder="KM Başlangıç" value={rentDraft.startKm} onChange={e=>setRentDraft({...rentDraft, startKm:e.target.value})}/>
                              <button className="btn ok" type="submit">Başlat</button>
                              <button className="btn" type="button" onClick={()=>{setRentDraft(null);setExpandedPlate(null);}}>İptal</button>
                            </div>
                          </form>
                        </td></tr>
                      )}

                      {expandedPlate===v.plate && returnDraft && (
                        <tr><td colSpan={8}>
                          <form onSubmit={finishReturn} className="card">
                            <div style={{fontWeight:700,marginBottom:8}}>Teslim Al – {v.plate}</div>
                            <div className="row">
                              <input type="date" value={returnDraft.endDate} onChange={e=>setReturnDraft({...returnDraft, endDate:e.target.value})}/>
                              <input type="number" placeholder="KM Bitiş" value={returnDraft.endKm} onChange={e=>setReturnDraft({...returnDraft, endKm:e.target.value})}/>
                              <button className="btn ok" type="submit">Tamamla</button>
                              <button className="btn" type="button" onClick={()=>{setReturnDraft(null);setExpandedPlate(null);}}>İptal</button>
                            </div>
                          </form>
                        </td></tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
            
            {/* Araç Düzenleme Modal'ı */}
            {editVeh && (
              <div className="modal-overlay" onClick={()=>setEditVeh(null)}>
                <div className="modal" onClick={(e)=>e.stopPropagation()}>
                  <div className="modal-header">
                    <h3>Aracı Düzenle – {editVeh.plate}</h3>
                    <button className="btn danger" onClick={()=>setEditVeh(null)}>✕</button>
                  </div>
                  
                  <div className="modal-body">
                    <div className="row tight" style={{ marginBottom:10 }}>
                      <input placeholder="Plaka" value={editVeh.plate} onChange={e=>setEditVeh({...editVeh, plate:e.target.value.toUpperCase()})}/>
                      <input placeholder="Marka" value={editVeh.brand} onChange={e=>setEditVeh({...editVeh, brand:e.target.value})}/>
                      <input placeholder="Model" value={editVeh.model} onChange={e=>setEditVeh({...editVeh, model:e.target.value})}/>
                      <input type="number" placeholder="KM" value={editVeh.km} onChange={e=>setEditVeh({...editVeh, km:e.target.value})}/>
                      <label className="nowrap">Sigorta <input type="date" value={editVeh.insurance} onChange={e=>setEditVeh({...editVeh, insurance:e.target.value})}/></label>
                      <label className="nowrap">Muayene <input type="date" value={editVeh.inspection} onChange={e=>setEditVeh({...editVeh, inspection:e.target.value})}/></label>
                    </div>
                    
                    <div className="row tight" style={{ marginBottom:10 }}>
                      <label className="btn">Sigorta PDF/JPG
                        <input type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&attachEditFile("insuranceFile",e.target.files[0])}/>
                      </label>
                      <label className="btn">Muayene PDF/JPG
                        <input type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&attachEditFile("inspectionFile",e.target.files[0])}/>
                      </label>
                      <label className="btn">Ruhsat PDF/JPG
                        <input type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&attachEditFile("regFile",e.target.files[0])}/>
                      </label>
                    </div>
                    
                    <div className="row" style={{ justifyContent:"flex-end", gap:8 }}>
                      <button className="btn" onClick={()=>setEditVeh(null)}>İptal</button>
                      <button className="btn ok" onClick={saveEditVehicle}>Kaydet</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= Kiralamalar ================= */}
        {tab==="kiralamalar" && (
          <div className="card">
            <div className="row" style={{justifyContent:"space-between"}}>
              <h3 style={{margin:0}}>Kiralama Kayıtları</h3>
              <div className="row">
                <input placeholder="Plaka/Marka/Model/Müşteri" value={rentalQ} onChange={e=>setRentalQ(e.target.value)}/>
                <label className="nowrap">Başlangıç ≤ <input type="date" value={rFrom} onChange={e=>setRFrom(e.target.value)}/></label>
                <label className="nowrap">Bitiş ≥ <input type="date" value={rTo} onChange={e=>setRTo(e.target.value)}/></label>
                <button className="btn" onClick={()=>{setRentalQ("");setRFrom("");setRTo("");}}>Temizle</button>
                <button className="btn" onClick={()=>exportRentalsCSV(filteredRentals)}>📥 CSV/Excel</button>
              </div>
            </div>

            <table className={`${tableClass} rentals-table`}>
              <thead>
                <tr>
                  <th>Plaka</th><th>Müşteri</th><th>Başlangıç</th><th>Bitiş</th>
                  <th>Periyot</th><th>Ücret</th><th>KM Fark</th>
                  <th>Fatura</th><th>Sözleşme</th><th>Özet PDF</th><th>İşlem</th>
                </tr>
              </thead>
              <tbody>
                {filteredRentals.length===0 ? (
                  <tr><td colSpan={11} style={{textAlign:"center",color:THEME.muted}}>Kayıt yok.</td></tr>
                ) : filteredRentals.map(r=>{
                  const kmDiff = (r.endKm&&r.startKm)?(r.endKm-r.startKm):"—";
                  return (
                    <tr key={r.id} className="mini">
                      <td className="nowrap"><span className="ell" title={r.plate}>{r.plate}</span></td>
                      <td className="nowrap"><span className="ell" title={r.customer}>{r.customer}</span></td>
                      <td className="nowrap">{fmtDate(r.startDate, settings.dateFormat)}</td>
                      <td className="nowrap">{fmtDate(r.endDate, settings.dateFormat)}</td>
                      <td className="nowrap">{r.per}</td>
                      <td className="nowrap">{Number(r.rate||0).toLocaleString("tr-TR",{style:"currency",currency:CURRENCY,maximumFractionDigits:0})}</td>
                      <td className="nowrap">{kmDiff}</td>

                      <td className="nowrap" title={r.invoice?"Fatura yüklü":"Fatura yok"}>
                        {r.invoice?"✅":"❌"}
                        <label className="btn icon-btn ghost" title="Fatura Yükle">
                          <span style={iconStyle}>⬆</span>
                          <input type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&addInvoice(r.id,e.target.files[0])}/>
                        </label>
                        {r.invoice && (
                          <span className="icon-row">
                            <button className="btn icon-btn ghost" title="Gör" onClick={()=>openDoc(r.invoice)}><span style={iconStyle}>👁</span></button>
                            <button className="btn icon-btn danger" title="Sil" onClick={()=>clearRentalFile(r.id,"invoice")}><span style={iconStyle}>🗑</span></button>
                          </span>
                        )}
                      </td>

                      <td className="nowrap" title={r.contract?"Sözleşme yüklü":"Sözleşme yok"}>
                        {r.contract?"✅":"❌"}
                        <label className="btn icon-btn ghost" title="Sözleşme Yükle">
                          <span style={iconStyle}>⬆</span>
                          <input type="file" accept="application/pdf,image/*" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&addContract(r.id,e.target.files[0])}/>
                        </label>
                        {r.contract && (
                          <span className="icon-row">
                            <button className="btn icon-btn ghost" title="Gör" onClick={()=>openDoc(r.contract)}><span style={iconStyle}>👁</span></button>
                            <button className="btn icon-btn danger" title="Sil" onClick={()=>clearRentalFile(r.id,"contract")}><span style={iconStyle}>🗑</span></button>
                          </span>
                        )}
                      </td>

                      <td className="nowrap" style={{textAlign:"center"}}>
                        <button className="btn" onClick={()=>printInvoice({rental:r, settings})} title="Fatura PDF">🧾</button>
                      </td>

                      <td className="nowrap">
                        <button className="btn" onClick={()=>openEditRental(r.id)}>Düzenle</button>
                        <button className="btn danger" onClick={()=>removeRental(r.id)}>Sil</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            
            {/* Kiralama Düzenleme Modal'ı */}
            {editRental && (
              <div className="modal-overlay" onClick={()=>setEditRental(null)}>
                <div className="modal" onClick={(e)=>e.stopPropagation()}>
                  <div className="modal-header">
                    <h3>Kiralama Düzenle – {editRental.plate}</h3>
                    <button className="btn danger" onClick={()=>setEditRental(null)}>✕</button>
                  </div>
                  
                  <div className="modal-body">
                    <div className="row tight" style={{ marginBottom:10 }}>
                      <input placeholder="Müşteri" value={editRental.customer} onChange={e=>setEditRental({...editRental, customer:e.target.value})}/>
                      <select value={editRental.per} onChange={e=>setEditRental({...editRental, per:e.target.value})}>
                        <option>Günlük</option>
                        <option>Aylık</option>
                      </select>
                      <input type="number" placeholder="Ücret" value={editRental.rate} onChange={e=>setEditRental({...editRental, rate:e.target.value})}/>
                      <input type="date" value={editRental.startDate} onChange={e=>setEditRental({...editRental, startDate:e.target.value})}/>
                      <input type="date" value={editRental.endDate} onChange={e=>setEditRental({...editRental, endDate:e.target.value})}/>
                      <input type="number" placeholder="KM Başlangıç" value={editRental.startKm} onChange={e=>setEditRental({...editRental, startKm:e.target.value})}/>
                      <input type="number" placeholder="KM Bitiş" value={editRental.endKm} onChange={e=>setEditRental({...editRental, endKm:e.target.value})}/>
                    </div>
                    
                    <div className="row tight" style={{ marginBottom:10 }}>
                      <textarea placeholder="Not" value={editRental.note||""} onChange={e=>setEditRental({...editRental, note:e.target.value})} style={{minHeight:60, resize:"vertical"}}/>
                    </div>
                    
                    <div className="row" style={{ justifyContent:"flex-end", gap:8 }}>
                      <button className="btn" onClick={()=>setEditRental(null)}>İptal</button>
                      <button className="btn ok" onClick={saveEditRental}>Kaydet</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= Rezervasyonlar ================= */}
        {tab==="rezervasyonlar" && (
          <div className="card">
            <div className="row" style={{justifyContent:"space-between"}}>
              <h3 style={{margin:0}}>Rezervasyonlar</h3>
              <button className="btn ok" onClick={openResNew}>➕ Rezervasyon Ekle</button>
            </div>
            <table className={tableClass}>
              <thead><tr><th>Plaka</th><th>Müşteri</th><th>Başlangıç</th><th>Bitiş</th><th>Teslim Yeri</th><th>İşlem</th></tr></thead>
              <tbody>
                {reservations.length===0 ? (
                  <tr><td colSpan={6} style={{textAlign:"center",color:THEME.muted}}>Kayıt yok.</td></tr>
                ) : reservations.map(z=>(
                  <tr key={z.id} className="mini">
                    <td className="nowrap">{z.plate}</td>
                    <td className="nowrap"><span className="ell" title={z.customer}>{z.customer}</span></td>
                    <td className="nowrap">{fmtDate(z.from, settings.dateFormat)}</td>
                    <td className="nowrap">{fmtDate(z.to, settings.dateFormat)}</td>
                    <td className="nowrap"><span className="ell" title={z.place||"—"}>{z.place||"—"}</span></td>
                    <td className="nowrap">
                      <button className="btn" onClick={()=>editRes(z)}>Düzenle</button>
                      <button className="btn danger" onClick={()=>removeRes(z.id)}>Sil</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {resDraft && (
              <form onSubmit={saveRes} className="card" style={{marginTop:10}}>
                <div className="row">
                  <select value={resDraft.plate} onChange={e=>setResDraft({...resDraft, plate:e.target.value})}>
                    <option value="">Plaka seç</option>
                    {vehicles.map(v=><option key={v.plate} value={v.plate}>{v.plate}</option>)}
                  </select>
                  <input placeholder="Müşteri" value={resDraft.customer} onChange={e=>setResDraft({...resDraft, customer:e.target.value})}/>
                  <input type="date" value={resDraft.from} onChange={e=>setResDraft({...resDraft, from:e.target.value})}/>
                  <input type="date" value={resDraft.to} onChange={e=>setResDraft({...resDraft, to:e.target.value})}/>
                  <input placeholder="Teslim Yeri" value={resDraft.place||""} onChange={e=>setResDraft({...resDraft, place:e.target.value})}/>
                  <button className="btn ok" type="submit">{resDraft.id?"Güncelle":"Kaydet"}</button>
                  <button className="btn" type="button" onClick={()=>setResDraft(null)}>İptal</button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* ================= Bakım ================= */}
        {tab==="bakim" && (
          <div className="card">
            <h3 style={{marginTop:0}}>Bakım & Notlar</h3>
            <form onSubmit={addMaint} className="row" style={{marginBottom:8}}>
              <select value={maintDraft.plate} onChange={e=>setMaintDraft({...maintDraft, plate:e.target.value})}>
                <option value="">Plaka seç</option>
                {vehicles.map(v=><option key={v.plate} value={v.plate}>{v.plate}</option>)}
              </select>
              <input type="date" value={maintDraft.date} onChange={e=>setMaintDraft({...maintDraft, date:e.target.value})}/>
              <input type="number" placeholder="KM" value={maintDraft.km} onChange={e=>setMaintDraft({...maintDraft, km:e.target.value})}/>
              <input placeholder="Not" value={maintDraft.note} onChange={e=>setMaintDraft({...maintDraft, note:e.target.value})}/>
              <button className="btn ok" type="submit">Ekle</button>
            </form>
            <table className={tableClass}>
              <thead><tr><th>Plaka</th><th>Tarih</th><th>KM</th><th>Not</th><th>İşlem</th></tr></thead>
              <tbody>
                {maintenance.length===0 ? (
                  <tr><td colSpan={5} style={{textAlign:"center",color:THEME.muted}}>Kayıt yok.</td></tr>
                ) : maintenance.map(m=>(
                  <tr key={m.id} className="mini">
                    <td className="nowrap">{m.plate}</td>
                    <td className="nowrap">{fmtDate(m.date, settings.dateFormat)}</td>
                    <td className="nowrap">{m.km}</td>
                    <td className="nowrap" title={m.note||"—"}><span className="ell">{m.note||"—"}</span></td>
                    <td className="nowrap"><button className="btn danger" onClick={()=>removeMaint(m.id)}>Sil</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ================= Takvim ================= */}
        {tab==="takvim" && (
          <CalendarCard THEME={THEME} settings={settings} vehicles={vehicles} reservations={reservations} maintenance={maintenance} />
        )}

        {/* ================= Hatırlatmalar ================= */}
        {tab==="hatirlatmalar" && (
          <div className="card">
            <div className="row" style={{marginBottom:8}}>
              <div className="kpi">📦 Toplam: <b>{stats.total}</b></div>
              <div className="kpi">🔴 Kirada: <b>{stats.rented}</b></div>
              <div className="kpi">🟢 Müsait: <b>{stats.free}</b></div>
              <div className="kpi">📄 Açık Söz.: <b>{stats.openContracts}</b></div>
            </div>
            <div className="legend row" style={{marginBottom:6}}>
              <div className="chip">{chipDot("#60a5fa")}<span> Bilgi (&gt;30g)</span></div>
              <div className="chip">{chipDot("#fbbf24")}<span> Yakın (≤30g)</span></div>
              <div className="chip">{chipDot("#ef4444")}<span> Kritik (≤7g)</span></div>
            </div>
            {reminders.length===0 ? (
              <div style={{color:THEME.muted}}>Yaklaşan yok.</div>
            ) : (
              <ul style={{margin:0,paddingLeft:18}}>
                {reminders.map((r,i)=>{ const dl=daysLeft(r.date); const c=dl<=7?"#ef4444":dl<=30?"#fbbf24":"#60a5fa";
                  return <li key={i}><span className="dot" style={{background:c}}/> <b>{r.plate}</b> – {r.type}: {fmtDate(r.date, settings.dateFormat)}</li>;
                })}
              </ul>
            )}
          </div>
        )}

        {/* ================= Raporlar (PDF/Fatura/Toplu) ================= */}
        {tab==="raporlar" && (
          <div className="card">
            <h3 style={{marginTop:0}}>PDF & Fatura</h3>
            <div className="row" style={{gap:8, flexWrap:"wrap"}}>
              <button className="btn ok" onClick={()=>printCompletedRentals({rentals, settings})}>Açık Sözleşmeler → Toplu Özet PDF</button>
              <button className="btn" onClick={()=>exportRentalsCSV(rentals)}>Kiralama Tümü → CSV/Excel</button>
              <button className="btn" onClick={()=>exportICS({vehicles,reservations,maintenance})}>Takvim (Hepsi) → iCal</button>
            </div>
            <div style={{opacity:.8, marginTop:8, fontSize:12}}>Tek tek fatura/özet için “Kiralamalar” sekmesindeki satırdaki 🖨️ (Özet) ve 🧾 (Fatura) butonlarını kullan.</div>
            <div style={{marginTop:12, display:"grid", gridTemplateColumns:"repeat(2, minmax(240px,1fr))", gap:10}}>
              <label className="glassbar"> Vergi No <input value={settings.taxNumber||""} onChange={e=>setSettings(s=>({...s, taxNumber:e.target.value}))}/></label>
              <label className="glassbar"> Adres <input value={settings.address||""} onChange={e=>setSettings(s=>({...s, address:e.target.value}))}/></label>
            </div>
          </div>
        )}

        {/* ================= Ayarlar ================= */}
        {tab==="ayarlar" && (
          <div className="card">
            <h3 style={{marginTop:0}}>Ayarlar</h3>

            {/* Genel */}
            <Accordion title="Genel" openKey="Genel" settings={settings} setSettings={setSettings}>
              <div className="row">
                <input placeholder="Firma Adı" value={settings.companyName} onChange={e=>setSettings({...settings, companyName:e.target.value})}/>
                <input placeholder="IBAN" value={settings.iban} onChange={e=>setSettings({...settings, iban:e.target.value})}/>
                <label className="btn">Logo Yükle
                  <input type="file" accept="image/*" style={{display:"none"}}
                    onChange={async(e)=>{ const f=e.target.files?.[0]; if(!f) return; const url=await toDataURL(f); setSettings(s=>({...s, logo:url})); }}/>
                </label>
                {settings.logo && <button className="btn danger" onClick={()=>setSettings(s=>({...s, logo:""}))}>Logoyu Kaldır</button>}
              </div>
            </Accordion>

            {/* Görünüm */}
            <Accordion title="Görünüm" openKey="Görünüm" settings={settings} setSettings={setSettings}>
              <div className="row" style={{gap:8, flexWrap:"wrap"}}>
                <label className="glassbar"><input type="checkbox" checked={settings.autoDayNight}
                  onChange={e=>setSettings(s=>({...s, autoDayNight:e.target.checked}))}/> Gece/Gündüz otomatik</label>

                <label style={{display:"flex",flexDirection:"column",gap:6}}>
                  <span>Tema</span>
                  <select value={settings.theme} onChange={(e)=>setSettings(s=>({...s, theme:e.target.value}))}>
                    <option value="light">light</option>
                    <option value="slate">slate</option>
                    <option value="dark">dark</option>
                    <option value="vibrant">vibrant</option>
                    <option value="ocean">ocean</option>
                    <option value="coffee">coffee</option>
                    <option value="glass">glass</option>
                  </select>
                </label>

                {(settings.theme==="glass") && (
                  <label style={{display:"flex",flexDirection:"column",gap:6}}>
                    <span>Glass Accent</span>
                    <select value={settings.glassAccent} onChange={(e)=>setSettings(s=>({...s, glassAccent:e.target.value}))}>
                      {Object.keys(GLASS_ACCENTS).map(k=><option key={k} value={k}>{k}</option>)}
                    </select>
                  </label>
                )}

                <label style={{display:"flex",flexDirection:"column",gap:6}}>
                  <span>Arka plan stili</span>
                  <select value={settings.backgroundStyle} onChange={(e)=>setSettings(s=>({...s, backgroundStyle:e.target.value}))}>
                    <option value="solid">solid</option><option value="blur">blur</option>
                    <option value="dots">dots</option><option value="grid">grid</option>
                  </select>
                </label>

                {/* Arka plan resmi + overlay kontrolleri */}
                <div className="row" style={{gap:8, flexWrap:"wrap", marginTop:6}}>
                  <label className="btn">Arka Plan Yükle
                    <input type="file" accept="image/*" style={{display:"none"}}
                      onChange={async(e)=>{ const f=e.target.files?.[0]; if(!f) return;
                        const url = await toDataURL(f);
                        setSettings(s=>({...s, backgroundImage:url}));
                      }}/>
                  </label>
                  {settings.backgroundImage && (
                    <button className="btn danger" onClick={()=>setSettings(s=>({...s, backgroundImage:""}))}>Arka Planı Kaldır</button>
                  )}

                  <label className="glassbar">Overlay Renk
                    <input type="color" value={settings.overlayColor}
                      onChange={e=>setSettings(s=>({...s, overlayColor:e.target.value}))}/>
                  </label>

                  <label className="glassbar">Overlay Yoğunluk
                    <input type="range" min="0" max="0.7" step="0.05" value={settings.overlayOpacity}
                      onChange={e=>setSettings(s=>({...s, overlayOpacity:Number(e.target.value)}))}/>
                  </label>
                </div>

                <label className="glassbar">
                  <input type="checkbox" checked={settings.customColorsEnabled}
                    onChange={(e)=>setSettings(s=>({...s, customColorsEnabled:e.target.checked}))}/> Özel renkler
                </label>
                {settings.customColorsEnabled && (
                  <div className="row" style={{gap:8}}>
                    {["primary","ok","warn","danger"].map(k=>(
                      <label key={k} className="glassbar">{k}
                        <input type="color" value={settings.customColors[k]}
                          onChange={e=>setSettings(s=>({...s, customColors:{...s.customColors, [k]:e.target.value}}))}/>
                      </label>
                    ))}
                  </div>
                )}

                <label className="glassbar">
                  <input type="checkbox" checked={settings.compactTable}
                    onChange={e=>setSettings(s=>({...s, compactTable:e.target.checked}))}/> Sıkı tablo
                </label>

                <label style={{display:"flex",flexDirection:"column",gap:6}}>
                  <span>İkon boyutu</span>
                  <select value={settings.iconSize} onChange={(e)=>setSettings(s=>({...s, iconSize:e.target.value}))}>
                    <option value="small">small</option><option value="normal">normal</option>
                  </select>
                </label>

                <label style={{display:"flex",flexDirection:"column",gap:6}}>
                  <span>Yazı ağırlığı</span>
                  <select value={settings.fontWeight} onChange={(e)=>setSettings(s=>({...s, fontWeight:e.target.value}))}>
                    <option value="400">normal</option><option value="600">yarı-kalın</option><option value="700">kalın</option>
                  </select>
                </label>

                <label style={{display:"flex",flexDirection:"column",gap:6}}>
                  <span>Satır yüksekliği</span>
                  <select value={settings.lineHeight} onChange={(e)=>setSettings(s=>({...s, lineHeight:e.target.value}))}>
                    <option value="S">S</option><option value="M">M</option><option value="L">L</option>
                  </select>
                </label>

                <label style={{display:"flex",flexDirection:"column",gap:6}}>
                  <span>Tarih formatı</span>
                  <select value={settings.dateFormat} onChange={(e)=>setSettings(s=>({...s, dateFormat:e.target.value}))}>
                    <option value="dd.MM.yyyy">gg.aa.yyyy</option>
                    <option value="yyyy-MM-dd">yyyy-aa-gg</option>
                  </select>
                </label>

                {/* PDF renkleri */}
                <div className="row" style={{gap:8, flexWrap:"wrap", marginTop:6}}>
                  <label className="glassbar">PDF Başlık Rengi
                    <input type="color" value={settings.pdfPrimaryColor}
                      onChange={e=>setSettings(s=>({...s, pdfPrimaryColor:e.target.value}))}/>
                  </label>
                  <label className="glassbar">PDF Metalik Gri
                    <input type="color" value={settings.pdfAccentMetal}
                      onChange={e=>setSettings(s=>({...s, pdfAccentMetal:e.target.value}))}/>
                  </label>
                </div>
              </div>
            </Accordion>

            {/* Davranış */}
            <Accordion title="Davranış" openKey="Davranış" settings={settings} setSettings={setSettings}>
              <div className="row">
                <label className="glassbar"><input type="checkbox" checked={settings.kpiChipsEnabled}
                  onChange={(e)=>setSettings(s=>({...s, kpiChipsEnabled:e.target.checked}))}/> KPI chip kısayolları</label>
                <label className="glassbar"><input type="checkbox" checked={settings.rememberLastTab}
                  onChange={(e)=>setSettings(s=>({...s, rememberLastTab:e.target.checked}))}/> Son sekmeyi hatırla</label>
                <label className="glassbar"><input type="checkbox" checked={settings.singleOpenAccordion}
                  onChange={(e)=>setSettings(s=>({...s, singleOpenAccordion:e.target.checked}))}/> Akordeon tek açık</label>
              </div>
            </Accordion>

            {/* Firebase Senkronizasyon */}
            <Accordion title="Firebase Senkronizasyon" openKey="Firebase" settings={settings} setSettings={setSettings}>
              <div className="row" style={{gap:8, flexWrap:"wrap"}}>
                <div className="glassbar" style={{fontSize:"12px", color:isOnline ? THEME.ok : THEME.danger}}>
                  {isOnline ? "🟢 Çevrimiçi" : "🔴 Çevrimdışı"}
                  {lastSync && <div style={{fontSize:"10px", opacity:0.8}}>Son senkronizasyon: {lastSync.toLocaleTimeString()}</div>}
                </div>
                
                <button className="btn ok" onClick={() => {
                  if (isOnline) {
                    syncToFirebase(vehicles, 'vehicles');
                    syncToFirebase(rentals, 'rentals');
                    syncToFirebase(reservations, 'reservations');
                    syncToFirebase(maintenance, 'maintenance');
                    syncToFirebase(settings, 'settings');
                    alert('Tüm veriler Firebase\'e senkronize edildi!');
                  } else {
                    alert('İnternet bağlantısı yok!');
                  }
                }}>
                  🔄 Firebase'e Gönder
                </button>
                
                <button className="btn warn" onClick={() => {
                  if (isOnline) {
                    if (window.confirm('Firebase\'den veriler çekilsin mi? Mevcut veriler üzerine yazılacak!')) {
                      syncFromFirebase('vehicles', (data) => {
                        if (data && Array.isArray(data)) {
                          setVehicles(data);
                          console.log('Araçlar Firebase\'den yüklendi');
                        }
                      });
                      
                      syncFromFirebase('rentals', (data) => {
                        if (data && Array.isArray(data)) {
                          setRentals(data);
                          console.log('Kiralamalar Firebase\'den yüklendi');
                        }
                      });
                      
                      syncFromFirebase('reservations', (data) => {
                        if (data && Array.isArray(data)) {
                          setReservations(data);
                          console.log('Rezervasyonlar Firebase\'den yüklendi');
                        }
                      });
                      
                      syncFromFirebase('maintenance', (data) => {
                        if (data && Array.isArray(data)) {
                          setMaintenance(data);
                          console.log('Bakım kayıtları Firebase\'den yüklendi');
                        }
                      });
                      
                      syncFromFirebase('settings', (data) => {
                        if (data && typeof data === 'object') {
                          setSettings(data);
                          console.log('Ayarlar Firebase\'den yüklendi');
                        }
                      });
                      
                      alert('Tüm veriler Firebase\'den başarıyla çekildi!');
                    }
                  } else {
                    alert('İnternet bağlantısı yok!');
                  }
                }}>
                  ⬇️ Firebase'den Al
                </button>
              </div>
            </Accordion>


            {/* PDF / İhracat */}
            <Accordion title="PDF / İhracat" openKey="PDF" settings={settings} setSettings={setSettings}>
              <div className="row">
                <label className="glassbar"><input type="checkbox" checked={settings.pdfIncludeCustomerNote}
                  onChange={(e)=>setSettings(s=>({...s, pdfIncludeCustomerNote:e.target.checked}))}/> Müşteri notu</label>
                <label className="glassbar"><input type="checkbox" checked={settings.pdfIncludeSignArea}
                  onChange={(e)=>setSettings(s=>({...s, pdfIncludeSignArea:e.target.checked}))}/> İmza alanı</label>
                <button className="btn" onClick={exportJSON}>Dışa Aktar (JSON)</button>
                <label className="btn">Yedek Yükle
                  <input type="file" accept="application/json" style={{display:"none"}} onChange={(e)=>e.target.files[0]&&importJSON(e.target.files[0])}/>
                </label>
              </div>
            </Accordion>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================= Takvim Bileşeni ================= */
function CalendarCard({THEME, settings, vehicles, reservations, maintenance}){
  const [year,setYear]=useState(new Date().getFullYear());
  const [month,setMonth]=useState(new Date().getMonth());
  const first=new Date(year,month,1); const startDow=(first.getDay()+6)%7;
  const days=[...Array(42)].map((_,i)=> new Date(year,month,1-startDow+i));
  const dateISO=(d)=> d.toISOString().slice(0,10);
  const DAY_COLORS={ res:"#3b82f6", maint:"#f59e0b", ins:"#fbbf24", insp:"#ef4444" };
  function evts(iso){
    const arr=[];
    reservations.forEach(z=>{ if(z.from<=iso && iso<=z.to) arr.push({type:"res", plate:z.plate, label:`Rezervasyon – ${z.plate}`}); });
    maintenance.forEach(m=>{ if(m.date===iso) arr.push({type:"maint", plate:m.plate, label:`Bakım – ${m.plate}`}); });
    vehicles.forEach(v=>{ if(v.insurance===iso) arr.push({type:"ins", plate:v.plate, label:`Sigorta – ${v.plate}`}); if(v.inspection===iso) arr.push({type:"insp", plate:v.plate, label:`Muayene – ${v.plate}`}); });
    return arr;
  }
  const shift=(d)=>{ let y=year,m=month+d; if(m<0){m=11;y--} if(m>11){m=0;y++} setYear(y); setMonth(m); };

  return (
    <div className="card">
      <div className="row" style={{justifyContent:"space-between"}}>
        <div className="legend row">
          <div className="chip"><span className="dot" style={{background:DAY_COLORS.res}}/><span>Rezervasyon</span></div>
          <div className="chip"><span className="dot" style={{background:DAY_COLORS.maint}}/><span>Bakım</span></div>
          <div className="chip"><span className="dot" style={{background:DAY_COLORS.ins}}/><span>Sigorta</span></div>
          <div className="chip"><span className="dot" style={{background:DAY_COLORS.insp}}/><span>Muayene</span></div>
        </div>
        <div className="row">
          <button className="btn" onClick={()=>shift(-1)}>◀︎</button>
          <select value={month} onChange={e=>setMonth(Number(e.target.value))}>
            {["Ocak","Şubat","Mart","Nisan","Mayıs","Haz","Tem","Ağu","Eyl","Eki","Kas","Ara"].map((m,i)=><option key={i} value={i}>{m}</option>)}
          </select>
          <select value={year} onChange={e=>setYear(Number(e.target.value))}>
            {Array.from({length:7},(_,i)=> new Date().getFullYear()-3+i).map(y=><option key={y} value={y}>{y}</option>)}
          </select>
          <button className="btn" onClick={()=>{const d=new Date(); setYear(d.getFullYear()); setMonth(d.getMonth());}}>Bugün</button>
          <button className="btn" onClick={()=>shift(1)}>▶︎</button>
        </div>
      </div>
      <div className="grid-7" style={{marginTop:8}}>
        {days.map((d,i)=>{ const iso=dateISO(d); const arr=evts(iso);
          return (
            <div key={i} className="cell" title={arr.map(e=>e.label).join("\n")}>
              <div style={{fontWeight:700, marginBottom:6}}>{d.getDate()}</div>
              {arr.map((e,idx)=>(
                <div key={idx} className="evt">
                  <span className="dot" style={{background:DAY_COLORS[e.type]}}/>
                  <span className="nowrap" title={e.label}>{e.plate}</span>
                </div>
              ))}
              {arr.length>0 && <div className="tooltip">{arr.map((e,ii)=><div key={ii}>{e.label}</div>)}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* =============== Basit Accordion (Ayarlar için) =============== */
function Accordion({ title, openKey, settings, setSettings, children }) {
  const single = !!settings.singleOpenAccordion;
  const isOpen = single ? settings.openSettingsPanelKey === openKey : true;
  const toggle = () => {
    if (!single) return;
    setSettings(s => ({ ...s, openSettingsPanelKey: isOpen ? "" : openKey }));
  };
  return (
    <div className="accordion" style={{ border: `1px solid rgba(255,255,255,.12)`, borderRadius: 10, marginBottom: 10 }}>
      <div
        className="accordion-head"
        onClick={toggle}
        style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "10px 12px", cursor: single ? "pointer" : "default",
          background: "rgba(255,255,255,.06)", borderTopLeftRadius: 10, borderTopRightRadius: 10,
          fontWeight: 700
        }}
      >
        <span>{title}</span>
        {single && <span style={{ opacity: .8 }}>{isOpen ? "▾" : "▸"}</span>}
      </div>
      {(!single || isOpen) && (
        <div className="accordion-body" style={{ padding: 12, background: "rgba(255,255,255,.03)", borderBottomLeftRadius: 10, borderBottomRightRadius: 10 }}>
          {children}
        </div>
      )}
    </div>
  );
}

/* ================= Küçük CSS notu (istersen style.css’e ekle)
.ell{max-width:220px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap}
.pill{padding:0 6px; border-radius:6px; display:inline-block}
.tooltip{display:none; position:absolute; background:#111; color:#fff; padding:6px 8px; border-radius:6px; font-size:12px}
.cell:hover .tooltip{display:block}
================================================================= */
