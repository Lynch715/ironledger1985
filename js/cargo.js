// =============================================================
//  铁道春秋 · 货物、产业、时令与历史大事件
//  数值为游戏化近似，仅借鉴时代背景。
// =============================================================
const CARGO = {
  coal:    { name:'煤炭',   rate:0.90, color:'#6b6a60', k:1.40 },
  ore:     { name:'矿石',   rate:0.85, color:'#9a5b2e', k:0.90 },
  steel:   { name:'钢材',   rate:1.15, color:'#1d3f6e', k:1.00 },
  grain:   { name:'粮食',   rate:1.00, color:'#b8902a', k:1.00 },
  oil:     { name:'油品',   rate:1.30, color:'#5e4b8b', k:1.00 },
  cont:    { name:'集装箱', rate:1.50, color:'#b3261e', k:1.10 },
  general: { name:'件杂货', rate:1.25, color:'#2f6b3f', k:1.20 },
};
const CARGO_IDS = Object.keys(CARGO);

// 货车厢可装货种
const CAR_CARGO = {
  TWBox:['general','grain'], TWCont:['cont'], JPCont:['cont'], JPBox:['general','grain'],
  P62:['general','grain'], C62A:['coal','ore'], C64:['coal','ore'], G60:['oil'], N17:['steel'],
  C70:['coal','ore','steel'], C80:['coal'], X1K:['cont'], US_HOPPER:['coal','grain'], US_STACK:['cont'],
  P64:['general','grain'], P70:['general','grain'], G70:['oil'], KM70:['coal','grain'], X2K:['cont'], NX70:['steel','cont'],
  C82:['coal','ore','steel'], KM82:['coal','grain'], P82:['general','grain'], G82:['oil'], X4K:['cont'], NX82:['steel','cont'],
};

// 特定城市的产业（万吨/月 量级的指数）
const INDUSTRY = {
  // 产铁矿
  ore:   { 鞍山:16, 攀枝花:12, 包头:12, 邯郸:6, 本溪:0 },
  // 产原油
  oil:   { 大庆:30, 乌鲁木齐:8, 天津:6, 兰州:5, 濮阳:0 },
  // 粮食主产（在地区规则之外额外加）
  grain: { 哈尔滨:8, 长春:7, 齐齐哈尔:6, 四平:5, 佳木斯:6, 郑州:4, 驻马店:4, 商丘:4, 阜阳:3, 菏泽:3, 聊城:3, 成都:3, 长沙:3, 南昌:3 },
};
const PORT_IMPORT = { ore:['青岛','宁波','大连','天津','上海'], oil:['大连','宁波','青岛','天津'] };

// 时令客流系数（月份 1–12）
function seasonPax(y, m){
  let k = [0, 1.35, 1.45, 1.0, 0.92, 0.98, 0.95, 1.18, 1.2, 0.95, 1.0, 0.9, 0.95][m];
  if (y >= 1999 && m === 10) k = 1.22;            // 国庆黄金周
  if (y >= 2000 && y <= 2007 && m === 5) k = 1.12; // 五一黄金周
  return k;
}
function seasonFreight(y, m){ return [0, 1.08, 0.95, 1.0, 1.0, 1.0, 0.98, 0.98, 1.0, 1.02, 1.03, 1.06, 1.1][m]; }

// 历史大事件：from/to 为 [年, 月]（含）
//  pax/freight：全国客货需求系数；city：城市客流系数；block：中断的地区（经纬度框），列车不能通行
const HIST_EVENTS = [
  { id:'asiad',  from:[1990,9],  to:[1990,10], title:'北京亚运会', text:'亚运会在北京举行，进京客流明显增加。', city:{ 北京:1.25 } },
  { id:'flood91',from:[1991,6],  to:[1991,7],  title:'江淮大水', text:'淮河、太湖流域发生严重洪涝，蚌埠—南京一带铁路多处中断。', block:{ lon:[116.6,119.6], lat:[31.6,33.4] }, freight:0.95 },
  { id:'hk97',   from:[1997,7],  to:[1997,7],  title:'香港回归', text:'香港回归祖国，深圳、广州方向客流增加。', city:{ 深圳:1.25, 广州:1.1 } },
  { id:'flood98',from:[1998,7],  to:[1998,8],  title:'长江特大洪水', text:'长江全流域洪水，九江、武汉一带铁路受阻，抢险物资运输需求上升。', block:{ lon:[113.6,116.4], lat:[29.4,30.8] }, freight:1.05 },
  { id:'mo99',   from:[1999,12], to:[1999,12], title:'澳门回归', text:'澳门回归祖国，珠海方向客流增加。', city:{ 珠海:1.3 } },
  { id:'sars',   from:[2003,4],  to:[2003,6],  title:'非典疫情', text:'非典疫情期间旅客出行大幅减少。', pax:0.55 },
  { id:'snow08', from:[2008,1],  to:[2008,2],  title:'南方雨雪冰冻灾害', text:'南方大范围冰冻，京广线湖南、广东段一度中断，正值春运。', block:{ lon:[111.6,114.2], lat:[24.2,27.2] } },
  { id:'oly08',  from:[2008,8],  to:[2008,8],  title:'北京奥运会', text:'奥运会在北京举行，进京客流大增。', city:{ 北京:1.45, 天津:1.15 } },
  { id:'crisis', from:[2008,11], to:[2009,6],  title:'国际金融危机', text:'外需下滑，港口集装箱与工业品货运量减少。', freight:0.85 },
  { id:'expo10', from:[2010,5],  to:[2010,10], title:'上海世博会', text:'世博会在上海举行，长三角客流持续高位。', city:{ 上海:1.35, 杭州:1.1, 南京:1.1, 苏州:1.15 } },
];

// 全国铁路客货运量（近似，用于计算市场份额）：亿人次 / 亿吨
const NATIONAL = { 1985:[11.2,13.1], 1990:[9.6,15.1], 1995:[10.3,16.6], 2000:[10.5,17.9], 2005:[11.6,26.9], 2010:[16.8,36.4], 2015:[25.3,33.6], 2020:[22.0,45.5] };
function nationalOf(y){ const ks = Object.keys(NATIONAL).map(Number); let a = ks[0], b = ks[ks.length-1];
  for (const k of ks){ if (k <= y) a = k; if (k >= y){ b = k; break; } }
  if (a === b) return NATIONAL[a]; const f = (y-a)/(b-a); return NATIONAL[a].map((v,i) => v + (NATIONAL[b][i]-v)*f); }

// 城市规模等级（按城区人口，万人）
const CITY_LEVELS = [[0,'县城'],[20,'中等城市'],[50,'大城市'],[100,'特大城市'],[500,'超大城市']];
function cityLevel(p){ let n = 0; CITY_LEVELS.forEach(([t],i) => { if (p >= t) n = i; }); return n; }

// A 股市场情绪（近似，用于估值波动）
const MARKET_SENT = { 1990:0.8, 1991:1.0, 1992:1.3, 1993:1.1, 1994:0.8, 1995:0.8, 1996:1.2, 1997:1.3, 1998:1.1, 1999:1.3, 2000:1.4, 2001:1.1, 2002:0.9, 2003:0.85, 2004:0.8, 2005:0.75,
  2006:1.3, 2007:2.1, 2008:0.85, 2009:1.35, 2010:1.2, 2011:0.9, 2012:0.85, 2013:0.85, 2014:1.1, 2015:1.55, 2016:1.0, 2017:1.05, 2018:0.85, 2019:1.0, 2020:1.15 };
