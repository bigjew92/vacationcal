exports.id=691,exports.ids=[691],exports.modules={16435:(a,b,c)=>{Promise.resolve().then(c.t.bind(c,81170,23)),Promise.resolve().then(c.t.bind(c,23597,23)),Promise.resolve().then(c.t.bind(c,36893,23)),Promise.resolve().then(c.t.bind(c,89748,23)),Promise.resolve().then(c.t.bind(c,6060,23)),Promise.resolve().then(c.t.bind(c,7184,23)),Promise.resolve().then(c.t.bind(c,69576,23)),Promise.resolve().then(c.t.bind(c,73041,23)),Promise.resolve().then(c.t.bind(c,51384,23))},29595:(a,b,c)=>{"use strict";c.d(b,{Lf:()=>z,PL:()=>A,wQ:()=>d,ZC:()=>B});var d={};c.r(d),c.d(d,{bookings:()=>q,houseInfo:()=>t,inviteCodes:()=>r,notes:()=>u,settings:()=>v,supplies:()=>s,users:()=>p});var e=c(87550),f=c.n(e),g=c(91744),h=c(77598),i=c(73024),j=c.n(i),k=c(76760),l=c.n(k),m=c(22985),n=c(51166),o=c(72873);let p=(0,m.D)("users",{id:(0,n.nd)("id").primaryKey({autoIncrement:!0}),name:(0,o.Qq)("name").notNull(),email:(0,o.Qq)("email").notNull().unique(),passwordHash:(0,o.Qq)("password_hash").notNull(),role:(0,o.Qq)("role",{enum:["admin","member"]}).notNull().default("member"),colorHex:(0,o.Qq)("color_hex").notNull(),createdAt:(0,n.nd)("created_at").notNull()}),q=(0,m.D)("bookings",{id:(0,n.nd)("id").primaryKey({autoIncrement:!0}),userId:(0,n.nd)("user_id").notNull().references(()=>p.id,{onDelete:"cascade"}),startDate:(0,o.Qq)("start_date").notNull(),endDate:(0,o.Qq)("end_date").notNull(),guestCount:(0,n.nd)("guest_count"),notes:(0,o.Qq)("notes"),allowOverlap:(0,n.nd)("allow_overlap",{mode:"boolean"}).notNull().default(!1),createdAt:(0,n.nd)("created_at").notNull(),updatedAt:(0,n.nd)("updated_at").notNull()}),r=(0,m.D)("invite_codes",{code:(0,o.Qq)("code").primaryKey(),createdBy:(0,n.nd)("created_by").references(()=>p.id,{onDelete:"set null"}),usedBy:(0,n.nd)("used_by").references(()=>p.id,{onDelete:"set null"}),createdAt:(0,n.nd)("created_at").notNull(),expiresAt:(0,n.nd)("expires_at").notNull(),usedAt:(0,n.nd)("used_at")}),s=(0,m.D)("supplies",{id:(0,n.nd)("id").primaryKey({autoIncrement:!0}),text:(0,o.Qq)("text").notNull(),done:(0,n.nd)("done",{mode:"boolean"}).notNull().default(!1),addedBy:(0,n.nd)("added_by").references(()=>p.id,{onDelete:"set null"}),doneBy:(0,n.nd)("done_by").references(()=>p.id,{onDelete:"set null"}),createdAt:(0,n.nd)("created_at").notNull(),doneAt:(0,n.nd)("done_at")}),t=(0,m.D)("house_info",{id:(0,n.nd)("id").primaryKey({autoIncrement:!0}),label:(0,o.Qq)("label").notNull(),value:(0,o.Qq)("value").notNull(),sortOrder:(0,n.nd)("sort_order").notNull().default(0),updatedBy:(0,n.nd)("updated_by").references(()=>p.id,{onDelete:"set null"}),updatedAt:(0,n.nd)("updated_at").notNull()}),u=(0,m.D)("notes",{id:(0,n.nd)("id").primaryKey({autoIncrement:!0}),userId:(0,n.nd)("user_id").references(()=>p.id,{onDelete:"set null"}),body:(0,o.Qq)("body").notNull(),createdAt:(0,n.nd)("created_at").notNull()}),v=(0,m.D)("settings",{key:(0,o.Qq)("key").primaryKey(),value:(0,o.Qq)("value").notNull()}),w=[`
  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
    color_hex TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    guest_count INTEGER,
    notes TEXT,
    allow_overlap INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    CHECK (end_date >= start_date)
  );
  CREATE INDEX bookings_dates ON bookings(start_date, end_date);
  CREATE TABLE invite_codes (
    code TEXT PRIMARY KEY,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    used_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  );
  CREATE TABLE supplies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    done_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL,
    done_at INTEGER
  );
  CREATE TABLE house_info (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    label TEXT NOT NULL,
    value TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `],x=[["Wi-Fi","Network: \nPassword: "],["Door / lockbox code",""],["Trash & recycling day",""],["Checkout checklist","- Strip beds & start laundry\n- Run dishwasher\n- Take out trash\n- Lock all doors & windows\n- Set thermostat"]],y=globalThis;function z(){if(y.__vhDb)return y.__vhDb;let a=process.env.DATABASE_PATH||l().join(process.cwd(),"data","vacation-home.db");j().mkdirSync(l().dirname(a),{recursive:!0});let b=new(f())(a);b.pragma("journal_mode = WAL"),b.pragma("foreign_keys = ON"),b.pragma("busy_timeout = 5000");let c=b.pragma("user_version",{simple:!0});for(let a=c;a<w.length;a++)b.transaction(()=>{b.exec(w[a]),b.pragma(`user_version = ${a+1}`)})(),console.log(`[db] applied migration ${a+1}`);let e=Date.now();if(b.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('feed_token', ?)").run((0,h.randomUUID)()),!b.prepare("SELECT value FROM settings WHERE key = 'house_info_seeded'").get()){let a=b.prepare("INSERT INTO house_info (label, value, sort_order, updated_at) VALUES (?, ?, ?, ?)");b.transaction(()=>{x.forEach(([b,c],d)=>a.run(b,c,d,e)),b.prepare("INSERT INTO settings (key, value) VALUES ('house_info_seeded', '1')").run()})()}let i=(0,g.f)(b,{schema:d});return y.__vhDb=i,i}function A(a){let b=z().$client.prepare("SELECT value FROM settings WHERE key = ?").get(a);return b?.value}function B(a,b){z().$client.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(a,b)}},36472:(a,b,c)=>{"use strict";c.d(b,{jw:()=>o,lx:()=>p,HW:()=>q,JR:()=>r});var d=c(86802),e=c(82161),f=c(48689),g=c(72879),h=c(70142),i=c(7935);let j="vh_session";function k(){let a=process.env.SESSION_SECRET;if(!a||a.length<32)throw Error("SESSION_SECRET must be set to a random string of at least 32 characters.");return new TextEncoder().encode(a)}async function l(a){return new h.P(a).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("2592000s").sign(k())}async function m(a){if(!a)return null;try{let{payload:b}=await (0,i.V)(a,k(),{algorithms:["HS256"]});if("number"!=typeof b.uid||"number"!=typeof b.ver)return null;return{uid:b.uid,ver:b.ver}}catch{return null}}function n(a){return Number((0,g.PL)(`session_ver:${a}`)??"0")}async function o(a){let b=await l({uid:a,ver:n(a)});(await (0,d.UL)()).set(j,b,{httpOnly:!0,secure:"false"!==process.env.COOKIE_SECURE,sameSite:"lax",path:"/",maxAge:2592e3})}async function p(){(await (0,d.UL)()).delete(j)}async function q(){let a=await (0,d.UL)(),b=await m(a.get(j)?.value);if(!b)return null;let c=(0,g.Lf)().select().from(g.wQ.users).where((0,f.eq)(g.wQ.users.id,b.uid)).get();if(!c||b.ver!==n(c.id))return null;let{passwordHash:e,...h}=c;return h}async function r(){let a=await q();return a||(0,e.redirect)("/login"),a}},51472:(a,b,c)=>{"use strict";c.r(b),c.d(b,{default:()=>h,generateMetadata:()=>f,viewport:()=>g});var d=c(75338),e=c(52604);function f(){let a=(0,e.f)();return{title:a,description:`Shared calendar and notes for ${a}`,appleWebApp:{capable:!0,title:a,statusBarStyle:"default"},icons:{icon:"/icon.svg",apple:"/icon.svg"}}}c(61135);let g={width:"device-width",initialScale:1,viewportFit:"cover",themeColor:[{media:"(prefers-color-scheme: light)",color:"#f5f5f4"},{media:"(prefers-color-scheme: dark)",color:"#020617"}]};function h({children:a}){return(0,d.jsxs)("html",{lang:"en",suppressHydrationWarning:!0,children:[(0,d.jsx)("head",{children:(0,d.jsx)("script",{dangerouslySetInnerHTML:{__html:"(function(){try{var t=localStorage.getItem('theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();"}})}),(0,d.jsx)("body",{children:a})]})}},52604:(a,b,c)=>{"use strict";function d(){return process.env.NEXT_PUBLIC_APP_NAME||"Vacation Home"}c.d(b,{f:()=>d})},53387:(a,b,c)=>{Promise.resolve().then(c.t.bind(c,54160,23)),Promise.resolve().then(c.t.bind(c,31603,23)),Promise.resolve().then(c.t.bind(c,68495,23)),Promise.resolve().then(c.t.bind(c,75170,23)),Promise.resolve().then(c.t.bind(c,77526,23)),Promise.resolve().then(c.t.bind(c,78922,23)),Promise.resolve().then(c.t.bind(c,29234,23)),Promise.resolve().then(c.t.bind(c,12263,23)),Promise.resolve().then(c.bind(c,82146))},61135:()=>{},61310:()=>{},67215:(a,b,c)=>{"use strict";c.d(b,{eu:()=>m,C5:()=>k,cj:()=>l,b7:()=>j,g$:()=>i});var d=c(21124),e=c(38301),f=c(23312),g=c(90386);let h={};function i(a){let[b,c,d]=(0,e.useActionState)(a,h);return{state:b,onSubmit:a=>{a.preventDefault();let b=new FormData(a.currentTarget);(0,e.startTransition)(()=>c(b))},pending:d}}function j({children:a,pendingText:b,className:c="btn-primary",pending:e}){let g=(0,f.useFormStatus)(),h=e??g.pending;return(0,d.jsx)("button",{type:"submit",disabled:h,className:c,children:h?b??"Saving…":a})}function k({state:a}){return a.error?(0,d.jsx)("p",{role:"alert",className:"rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300",children:a.error}):a.message&&a.ok?(0,d.jsx)("p",{className:"rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",children:a.message}):null}function l({open:a,onClose:b,title:c,children:h}){let i=(0,e.useRef)(null);return a&&"undefined"!=typeof document?(0,f.createPortal)((0,d.jsxs)("div",{className:"fixed inset-0 z-50 flex items-end justify-center sm:items-center",role:"dialog","aria-modal":"true","aria-label":c,children:[(0,d.jsx)("button",{"aria-label":"Close",className:"absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]",onClick:b}),(0,d.jsxs)("div",{ref:i,tabIndex:-1,className:"pb-safe relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white shadow-2xl outline-none dark:bg-slate-900 sm:rounded-3xl",children:[(0,d.jsxs)("div",{className:"sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-white/95 px-4 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95",children:[(0,d.jsx)("div",{className:"absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-stone-300 dark:bg-slate-700 sm:hidden"}),(0,d.jsx)("h2",{className:"pt-1 text-lg font-semibold",children:c}),(0,d.jsx)("button",{className:"icon-btn",onClick:b,"aria-label":"Close",children:(0,d.jsx)(g.A,{className:"h-5 w-5"})})]}),(0,d.jsx)("div",{className:"p-4",children:h})]})]}),document.body):null}function m({name:a,color:b,size:c=32}){let e=a.split(/\s+/).map(a=>a[0]).slice(0,2).join("").toUpperCase();return(0,d.jsx)("span",{className:"inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white",style:{backgroundColor:b,width:c,height:c,fontSize:.4*c},"aria-hidden":!0,children:e})}},72879:(a,b,c)=>{"use strict";c.d(b,{Lf:()=>z,PL:()=>A,wQ:()=>d});var d={};c.r(d),c.d(d,{bookings:()=>q,houseInfo:()=>t,inviteCodes:()=>r,notes:()=>u,settings:()=>v,supplies:()=>s,users:()=>p});var e=c(87550),f=c.n(e),g=c(40919),h=c(77598),i=c(73024),j=c.n(i),k=c(76760),l=c.n(k),m=c(12873),n=c(20377),o=c(58040);let p=(0,m.D)("users",{id:(0,n.nd)("id").primaryKey({autoIncrement:!0}),name:(0,o.Qq)("name").notNull(),email:(0,o.Qq)("email").notNull().unique(),passwordHash:(0,o.Qq)("password_hash").notNull(),role:(0,o.Qq)("role",{enum:["admin","member"]}).notNull().default("member"),colorHex:(0,o.Qq)("color_hex").notNull(),createdAt:(0,n.nd)("created_at").notNull()}),q=(0,m.D)("bookings",{id:(0,n.nd)("id").primaryKey({autoIncrement:!0}),userId:(0,n.nd)("user_id").notNull().references(()=>p.id,{onDelete:"cascade"}),startDate:(0,o.Qq)("start_date").notNull(),endDate:(0,o.Qq)("end_date").notNull(),guestCount:(0,n.nd)("guest_count"),notes:(0,o.Qq)("notes"),allowOverlap:(0,n.nd)("allow_overlap",{mode:"boolean"}).notNull().default(!1),createdAt:(0,n.nd)("created_at").notNull(),updatedAt:(0,n.nd)("updated_at").notNull()}),r=(0,m.D)("invite_codes",{code:(0,o.Qq)("code").primaryKey(),createdBy:(0,n.nd)("created_by").references(()=>p.id,{onDelete:"set null"}),usedBy:(0,n.nd)("used_by").references(()=>p.id,{onDelete:"set null"}),createdAt:(0,n.nd)("created_at").notNull(),expiresAt:(0,n.nd)("expires_at").notNull(),usedAt:(0,n.nd)("used_at")}),s=(0,m.D)("supplies",{id:(0,n.nd)("id").primaryKey({autoIncrement:!0}),text:(0,o.Qq)("text").notNull(),done:(0,n.nd)("done",{mode:"boolean"}).notNull().default(!1),addedBy:(0,n.nd)("added_by").references(()=>p.id,{onDelete:"set null"}),doneBy:(0,n.nd)("done_by").references(()=>p.id,{onDelete:"set null"}),createdAt:(0,n.nd)("created_at").notNull(),doneAt:(0,n.nd)("done_at")}),t=(0,m.D)("house_info",{id:(0,n.nd)("id").primaryKey({autoIncrement:!0}),label:(0,o.Qq)("label").notNull(),value:(0,o.Qq)("value").notNull(),sortOrder:(0,n.nd)("sort_order").notNull().default(0),updatedBy:(0,n.nd)("updated_by").references(()=>p.id,{onDelete:"set null"}),updatedAt:(0,n.nd)("updated_at").notNull()}),u=(0,m.D)("notes",{id:(0,n.nd)("id").primaryKey({autoIncrement:!0}),userId:(0,n.nd)("user_id").references(()=>p.id,{onDelete:"set null"}),body:(0,o.Qq)("body").notNull(),createdAt:(0,n.nd)("created_at").notNull()}),v=(0,m.D)("settings",{key:(0,o.Qq)("key").primaryKey(),value:(0,o.Qq)("value").notNull()}),w=[`
  CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin','member')),
    color_hex TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    guest_count INTEGER,
    notes TEXT,
    allow_overlap INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    CHECK (end_date >= start_date)
  );
  CREATE INDEX bookings_dates ON bookings(start_date, end_date);
  CREATE TABLE invite_codes (
    code TEXT PRIMARY KEY,
    created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    used_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    used_at INTEGER
  );
  CREATE TABLE supplies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    added_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    done_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at INTEGER NOT NULL,
    done_at INTEGER
  );
  CREATE TABLE house_info (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    label TEXT NOT NULL,
    value TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  `],x=[["Wi-Fi","Network: \nPassword: "],["Door / lockbox code",""],["Trash & recycling day",""],["Checkout checklist","- Strip beds & start laundry\n- Run dishwasher\n- Take out trash\n- Lock all doors & windows\n- Set thermostat"]],y=globalThis;function z(){if(y.__vhDb)return y.__vhDb;let a=process.env.DATABASE_PATH||l().join(process.cwd(),"data","vacation-home.db");j().mkdirSync(l().dirname(a),{recursive:!0});let b=new(f())(a);b.pragma("journal_mode = WAL"),b.pragma("foreign_keys = ON"),b.pragma("busy_timeout = 5000");let c=b.pragma("user_version",{simple:!0});for(let a=c;a<w.length;a++)b.transaction(()=>{b.exec(w[a]),b.pragma(`user_version = ${a+1}`)})(),console.log(`[db] applied migration ${a+1}`);let e=Date.now();if(b.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('feed_token', ?)").run((0,h.randomUUID)()),!b.prepare("SELECT value FROM settings WHERE key = 'house_info_seeded'").get()){let a=b.prepare("INSERT INTO house_info (label, value, sort_order, updated_at) VALUES (?, ?, ?, ?)");b.transaction(()=>{x.forEach(([b,c],d)=>a.run(b,c,d,e)),b.prepare("INSERT INTO settings (key, value) VALUES ('house_info_seeded', '1')").run()})()}let i=(0,g.f)(b,{schema:d});return y.__vhDb=i,i}function A(a){let b=z().$client.prepare("SELECT value FROM settings WHERE key = ?").get(a);return b?.value}},74061:(a,b,c)=>{"use strict";c.d(b,{jw:()=>o,lx:()=>p,ZT:()=>s,JR:()=>r,bF:()=>n});var d=c(70495),e=c(69206),f=c(6486),g=c(29595),h=c(51759),i=c(56524);let j="vh_session";function k(){let a=process.env.SESSION_SECRET;if(!a||a.length<32)throw Error("SESSION_SECRET must be set to a random string of at least 32 characters.");return new TextEncoder().encode(a)}async function l(a){return new h.P(a).setProtectedHeader({alg:"HS256"}).setIssuedAt().setExpirationTime("2592000s").sign(k())}async function m(a){if(!a)return null;try{let{payload:b}=await (0,i.V)(a,k(),{algorithms:["HS256"]});if("number"!=typeof b.uid||"number"!=typeof b.ver)return null;return{uid:b.uid,ver:b.ver}}catch{return null}}function n(a){return Number((0,g.PL)(`session_ver:${a}`)??"0")}async function o(a){let b=await l({uid:a,ver:n(a)});(await (0,d.UL)()).set(j,b,{httpOnly:!0,secure:"false"!==process.env.COOKIE_SECURE,sameSite:"lax",path:"/",maxAge:2592e3})}async function p(){(await (0,d.UL)()).delete(j)}async function q(){let a=await (0,d.UL)(),b=await m(a.get(j)?.value);if(!b)return null;let c=(0,g.Lf)().select().from(g.wQ.users).where((0,f.eq)(g.wQ.users.id,b.uid)).get();if(!c||b.ver!==n(c.id))return null;let{passwordHash:e,...h}=c;return h}async function r(){let a=await q();return a||(0,e.redirect)("/login"),a}async function s(){let a=await r();if("admin"!==a.role)throw Error("Admins only.");return a}},97917:(a,b,c)=>{"use strict";function d(a,b,c=2e3){let e=a.get(b);return"string"==typeof e?e.trim().slice(0,c):""}c.d(b,{g:()=>d})},98102:()=>{}};