/* Ethryon — corporate finance engine: currencies, balances, P&L, burn, runway, subscriptions,
   budget vs actual and the cap table. Follows a lean startup model: one cash ledger, a small chart
   of accounts mapped to P&L lines, financing kept outside the P&L, everything reported in a base currency. */
const Fin = (() => {
  const S = Store;
  const cfg = () => S.settings.finance || { baseCurrency: 'COP', usdRate: 4000, agents: 0 };
  const base = () => cfg().baseCurrency || 'COP';
  const cat = (id) => S.FIN_CATEGORIES.find((c) => c.id === id) || null;
  const group = (id) => S.FIN_GROUPS.find((g) => g.id === id) || null;
  const accountOf = (id) => S.get('accounts', id);
  const curOf = (t) => accountOf(t.accountId)?.currency || base();

  // Convert to the base currency. USD↔COP uses the transaction's own rate or the workspace rate.
  function toBase(amount, currency, rate) {
    const a = Number(amount) || 0;
    const b = base();
    if (!currency || currency === b) return a;
    const r = Number(rate) || Number(cfg().usdRate) || 1;
    if (b === 'COP' && currency === 'USD') return a * r;
    if (b === 'USD' && currency === 'COP') return a / r;
    return a;
  }

  // Convert between the two supported currencies (COP per 1 USD)
  function convert(amount, from, to, rate) {
    const a = Number(amount) || 0;
    if (!from || !to || from === to) return a;
    const r = Number(rate) || Number(cfg().usdRate) || 1;
    if (from === 'USD' && to === 'COP') return a * r;
    if (from === 'COP' && to === 'USD') return a / r;
    return a;
  }

  function fmt(amount, currency = base(), { compact = false, sign = false } = {}) {
    const v = Number(amount) || 0;
    const locale = currency === 'COP' ? 'es-CO' : 'en-US';
    const opts = { style: 'currency', currency, maximumFractionDigits: currency === 'COP' ? 0 : 2, minimumFractionDigits: 0 };
    if (compact && Math.abs(v) >= 10000) Object.assign(opts, { notation: 'compact', maximumFractionDigits: 1 });
    const s = new Intl.NumberFormat(locale, opts).format(Math.abs(v));
    return `${sign ? (v < 0 ? '−' : v > 0 ? '+' : '') : (v < 0 ? '−' : '')}${s}`;
  }

  const active = (t) => t.status !== 'Planned';
  const kindOf = (t) => (t.kind === 'transfer' ? 'transfer' : group(cat(t.category)?.group)?.id || 'opex');

  // Signed amount in the transaction's own currency, from the point of view of its account
  function signed(t) {
    const a = Number(t.amount) || 0;
    if (t.kind === 'transfer') return -a;
    const c = cat(t.category);
    if (!c) return -a;
    if (c.group === 'financing') return (c.dir || 1) * a;
    return group(c.group).sign * a;
  }
  const baseAmount = (t) => toBase(t.amount, curOf(t), t.fxRate);

  function balance(accountId) {
    const acc = accountOf(accountId);
    if (!acc) return 0;
    let b = Number(acc.openingBalance) || 0;
    for (const t of S.all('transactions')) {
      if (!active(t)) continue;
      if (t.accountId === accountId) b += signed(t);
      if (t.kind === 'transfer' && t.toAccountId === accountId) b += Number(t.toAmount || t.amount) || 0;
    }
    return b;
  }
  const cash = () => S.all('accounts').filter((a) => !a.archived).reduce((s, a) => s + toBase(balance(a.id), a.currency), 0);

  const monthKey = (d) => (d || '').slice(0, 7);
  const monthsBack = (n) => {
    const out = [];
    const d = new Date();
    for (let i = n - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`); }
    return out;
  };
  const monthLabel = (m) => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo - 1, 1).toLocaleDateString('en-US', { month: 'short', year: '2-digit' }); };

  function pl(month) {
    const r = { revenue: 0, cogs: 0, opex: 0, financingIn: 0, financingOut: 0, byCategory: {} };
    for (const t of S.all('transactions')) {
      if (!active(t) || t.kind === 'transfer' || monthKey(t.date) !== month) continue;
      const c = cat(t.category);
      if (!c) continue;
      const v = baseAmount(t);
      if (c.group === 'financing') { if ((c.dir || 1) > 0) r.financingIn += v; else r.financingOut += v; continue; }
      r[c.group] += v;
      r.byCategory[c.id] = (r.byCategory[c.id] || 0) + v;
    }
    r.expenses = r.cogs + r.opex;
    r.net = r.revenue - r.expenses;
    r.grossMargin = r.revenue ? (r.revenue - r.cogs) / r.revenue : null;
    return r;
  }

  // Burn = average monthly operating loss over the last 3 complete months (or what exists so far)
  function burn() {
    const months = monthsBack(4).slice(0, 3).filter((m) => S.all('transactions').some((t) => monthKey(t.date) === m));
    const list = months.length ? months : [monthsBack(1)[0]];
    const losses = list.map((m) => -pl(m).net);
    const avg = losses.reduce((s, v) => s + v, 0) / list.length;
    return { monthly: Math.max(0, avg), months: list.length };
  }
  function runway() {
    const b = burn().monthly;
    const c = cash();
    if (b <= 0) return { months: Infinity, label: c > 0 ? 'Profitable / no burn' : '—' };
    const m = c / b;
    return { months: m, label: `${m.toFixed(1)} months`, until: U.addDays(U.today(), Math.round(m * 30.4)) };
  }

  // ---- Subscriptions & licenses ------------------------------------------------------------
  function subMonthly(s) {
    const amount = Number(s.amount) || 0;
    const seats = Number(s.seats) || 1;
    const perPeriod = s.cadence === 'Per seat / month' ? amount * seats : amount;
    const monthly = s.cadence === 'Annual' ? perPeriod / 12 : perPeriod;
    return toBase(monthly, s.currency || base());
  }
  const subsActive = () => S.all('subscriptions').filter((s) => s.status !== 'Cancelled');
  const committedMonthly = () => subsActive().reduce((t, s) => t + subMonthly(s), 0);
  const agentCount = () => S.all('agents').filter((a) => a.status === 'Active').length || Number(cfg().agents) || 0;
  const perAgent = () => {
    const agents = agentCount();
    const delivery = subsActive().filter((s) => s.category === 'cogs-licenses').reduce((t, s) => t + subMonthly(s), 0);
    return agents ? delivery / agents : null;
  };

  function upcoming(days = 30) {
    const until = U.addDays(U.today(), days);
    const items = [];
    subsActive().forEach((s) => { if (s.nextDate && s.nextDate <= until) items.push({ date: s.nextDate, label: s.name, amount: toBase(subPeriodAmount(s), s.currency), kind: 'subscription', id: s.id }); });
    S.all('transactions').filter((t) => t.status === 'Planned' && t.date && t.date <= until).forEach((t) => items.push({ date: t.date, label: t.description, amount: baseAmount(t) * Math.sign(signed(t) || -1), kind: 'planned', id: t.id }));
    return U.sortBy(items, 'date');
  }
  const subPeriodAmount = (s) => (Number(s.amount) || 0) * (s.cadence === 'Per seat / month' ? (Number(s.seats) || 1) : 1);
  const nextDateAfter = (s) => {
    const d = U.parse(s.nextDate || U.today()) || new Date();
    if (s.cadence === 'Annual') d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1);
    return U.toDateStr(d);
  };

  // ---- Founders: money they put in, and expenses they paid personally ------------------------
  const owedToFounders = () => S.all('transactions').filter((t) => active(t) && t.paidBy && !t.reimbursed && t.kind !== 'transfer' && signed(t) < 0)
    .reduce((s, t) => s + baseAmount(t), 0);
  const contributions = (personId) => S.all('transactions')
    .filter((t) => active(t) && (t.category === 'fin-capital' || t.category === 'fin-investment') && t.contributorId === personId)
    .reduce((s, t) => s + baseAmount(t), 0);

  // ---- Cap table ---------------------------------------------------------------------------
  function vested(sh) {
    const total = Number(sh.shares) || 0;
    if (!sh.vestingStart || !Number(sh.vestingMonths)) return total;
    const start = U.parse(sh.vestingStart);
    const now = new Date();
    const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth()) - (now.getDate() < start.getDate() ? 1 : 0);
    if (months < (Number(sh.cliffMonths) || 0)) return 0;
    return Math.min(total, Math.round((total * Math.max(0, months)) / Number(sh.vestingMonths)));
  }

  const budgetFor = (catId) => Number(S.all('budgets').find((b) => b.category === catId)?.monthly) || 0;

  // ---- Startup cost plan -------------------------------------------------------------------
  // A menu of what it costs to start: required items are always counted, optional ones only when
  // the partners include them. An item can carry a reduction (a subsidy, a startup program or a
  // free alternative) that the partners switch on once they know they qualify. Amounts are cheap
  // 2026 estimates for Medellín, editable per item; choices live in settings.finance.startup.
  const PLAN_GROUPS = ['Legal & incorporation', 'Accounting & taxes', 'Technology', 'Operations', 'Sales & marketing', 'Team'];
  const PLAN_ITEMS = [
    { id: 'sas', group: 'Legal & incorporation', required: true, cat: 'opex-taxes', once: 600000, monthly: 0,
      name: 'Register the SAS at the Cámara de Comercio de Medellín',
      note: 'Registry tax (a share of the subscribed capital in the by-laws) + registration fees + matrícula mercantil.',
      red: { kind: 'Subsidy', label: 'Ley 1780 de 2016 · young entrepreneurs', once: 300000,
        note: 'Matrícula mercantil and its first renewal are waived when partners aged 35 or younger hold at least half plus one of the shares (Decreto 639 de 2017). The registry tax is still paid. Confirm with the Cámara de Comercio.' } },
    { id: 'rut', group: 'Legal & incorporation', required: true, cat: 'opex-taxes', once: 0, monthly: 0,
      name: 'RUT and electronic signature at the DIAN', note: 'Free. Needed to invoice and to open the bank account.' },
    { id: 'lawyer', group: 'Legal & incorporation', required: true, cat: 'opex-legal', once: 1500000, monthly: 0,
      name: 'Lawyer: by-laws and shareholders’ agreement', note: 'Drafting or reviewing the by-laws and the agreement with vesting.',
      red: { kind: 'Startup program', label: 'Free incorporation advice', once: 500000,
        note: 'The Cámara de Comercio de Medellín para Antioquia and university entrepreneurship centers give free incorporation advice; you pay only a lawyer’s final review.' } },
    { id: 'tm-sic', group: 'Legal & incorporation', def: true, cat: 'opex-legal', once: 1371000, monthly: 0,
      name: 'Trademark “Ethryon” at the SIC (class 35)', note: 'Official 2026 fee per class, filed online. Protects the name in Colombia.',
      red: { kind: 'Subsidy', label: 'SIC MiPyme fee', once: 1179000,
        note: 'Reduced fee for micro and small companies; the discount certificate must be issued before filing. When the SIC runs its “Maratón de Marcas” the cut is larger.' } },
    { id: 'tm-us', group: 'Legal & incorporation', cat: 'opex-legal', once: 350, cur: 'USD', monthly: 0,
      name: 'US trademark at the USPTO (class 35)', note: 'Worth it once the first US clients sign.' },
    { id: 'accountant', group: 'Accounting & taxes', required: true, cat: 'opex-legal', once: 0, monthly: 600000,
      name: 'Accountant (contador público, part-time)', note: 'Monthly bookkeeping, VAT and withholding returns, the annual income tax return.',
      red: { kind: 'Startup program', label: 'University accounting clinic', monthly: 300000,
        note: 'Some Medellín universities and the SENA run accounting clinics for new companies. A contador público still has to sign the returns.' } },
    { id: 'invoice', group: 'Accounting & taxes', required: true, cat: 'opex-software', once: 0, monthly: 0,
      name: 'Electronic invoicing (DIAN free tool)', note: 'Free with the DIAN’s own invoicing tool. Paid software is optional below.' },
    { id: 'bank', group: 'Accounting & taxes', required: true, cat: 'opex-bank', once: 0, monthly: 25000,
      name: 'Company bank account', note: 'Handling fee and transfers; withdrawals also pay the 4×1000 tax. Some digital banks charge no fee.' },
    { id: 'books', group: 'Accounting & taxes', cat: 'opex-software', once: 0, monthly: 80000,
      name: 'Invoicing & accounting software', note: 'Alegra, Siigo or similar, if the accountant does not provide one.' },
    { id: 'domain', group: 'Technology', required: true, cat: 'opex-software', once: 160, cur: 'USD', monthly: 0,
      name: 'Domain ethryon.ai (2 years)', note: '.ai domains are sold with a 2-year minimum; the renewal costs about the same.' },
    { id: 'email', group: 'Technology', required: true, cat: 'opex-software', once: 0, monthly: 21, cur: 'USD',
      name: 'Email on @ethryon.ai · Google Workspace (3 users)', note: 'Business Starter, about USD 7 per user.',
      red: { kind: 'Free alternative', label: 'Zoho Mail free plan', monthly: 0,
        note: 'Free for up to 5 users with basic features (web and app, no desktop client). Move to Workspace later.' } },
    { id: 'supabase', group: 'Technology', cat: 'opex-software', once: 0, monthly: 25, cur: 'USD',
      name: 'Supabase Pro (this CRM’s database)', note: 'The free plan covers 3 users but pauses after a week without use; Pro adds daily backups.' },
    { id: 'ai', group: 'Technology', cat: 'opex-software', once: 0, monthly: 60, cur: 'USD',
      name: 'AI assistants (3 users)', note: 'Internal use only, as decided on Nov 28.' },
    { id: 'phone', group: 'Operations', cat: 'opex-software', once: 0, monthly: 30, cur: 'USD',
      name: 'US phone number and VoIP', note: 'A US number for sales calls and client support.' },
    { id: 'cowork', group: 'Operations', cat: 'opex-office', once: 0, monthly: 450000,
      name: 'Coworking desk in Medellín', note: 'One flexible desk for meetings; the team keeps working remotely.',
      red: { kind: 'Startup program', label: 'Incubator or accelerator space', monthly: 0,
        note: 'Programs such as Ruta N and university incubators often include desk space for the startups they select.' } },
    { id: 'insurance', group: 'Operations', cat: 'opex-other', once: 0, monthly: 250000,
      name: 'Professional liability / cyber insurance', note: 'US clients often ask for it before signing.' },
    { id: 'salesnav', group: 'Sales & marketing', cat: 'opex-marketing', once: 0, monthly: 99, cur: 'USD',
      name: 'LinkedIn Sales Navigator (1 seat)', note: 'For prospecting US decision makers.' },
    { id: 'print', group: 'Sales & marketing', cat: 'opex-marketing', once: 150000, monthly: 0,
      name: 'Business cards and printed one-pagers', note: 'For events and client visits.' },
    { id: 'travel', group: 'Sales & marketing', cat: 'opex-travel', once: 0, monthly: 300000,
      name: 'Client meetings and events', note: 'Local transport, meals and event tickets.' },
    { id: 'salary', group: 'Team', cat: 'opex-payroll', once: 0, monthly: 2952000,
      name: 'CEO salary · 1 minimum wage with benefits', note: '2026 minimum wage $1.750.905 + transport allowance + social security and benefits (about 1.7× the wage).',
      red: { kind: 'Subsidy', label: 'Employer contribution exemption (art. 114-1 E.T.)', monthly: 2715500,
        note: 'Companies that pay income tax skip the employer’s health (8.5%), SENA (2%) and ICBF (3%) contributions for staff earning under 10 minimum wages.' } },
  ];
  const RED_KINDS = ['Subsidy', 'Startup program', 'Free alternative'];

  const planCfg = () => cfg().startup || {};
  // Every item (catalog + custom) with the partners' choices and edited amounts applied
  function planItems() {
    const p = planCfg();
    const ov = p.items || {};
    return [...PLAN_ITEMS, ...(p.custom || []).map((c) => ({ ...c, custom: true }))].map((it) => {
      const o = ov[it.id] || {};
      const red = o.noRed ? null : (it.red || o.red ? { ...(it.red || {}), ...(o.red || {}) } : null);
      const x = { ...it, ...o, red, cur: o.cur || it.cur || 'COP' };
      x.on = it.required ? true : (o.on ?? it.on ?? !!it.def);
      x.reduce = !!red && !!(o.reduce ?? it.reduce);
      return x;
    });
  }
  // One item's cost in the base currency, with or without its reduction
  function itemCost(it, withReduction = it.reduce) {
    const r = withReduction && it.red ? it.red : {};
    const once = r.once ?? it.once;
    const monthly = r.monthly ?? it.monthly;
    return { once: convert(Number(once) || 0, it.cur, base()), monthly: convert(Number(monthly) || 0, it.cur, base()) };
  }
  function planTotals() {
    const t = { once: 0, monthly: 0, onceFull: 0, monthlyFull: 0, required: { once: 0, monthly: 0 }, optional: { once: 0, monthly: 0 }, byGroup: {}, count: 0 };
    for (const it of planItems()) {
      if (!it.on) continue;
      const c = itemCost(it);
      const f = itemCost(it, false);
      t.once += c.once; t.monthly += c.monthly; t.onceFull += f.once; t.monthlyFull += f.monthly; t.count++;
      const k = it.required ? 'required' : 'optional';
      t[k].once += c.once; t[k].monthly += c.monthly;
      t.byGroup[it.group] = (t.byGroup[it.group] || 0) + c.once + c.monthly * 12;
    }
    t.firstYear = t.once + t.monthly * 12;
    t.firstYearFull = t.onceFull + t.monthlyFull * 12;
    t.savings = t.firstYearFull - t.firstYear;
    return t;
  }
  // Month labels for the next n months, starting with the current one
  const monthsAhead = (n) => {
    const d = new Date();
    return Array.from({ length: n }, (_, i) => { const x = new Date(d.getFullYear(), d.getMonth() + i, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; });
  };

  return {
    PLAN_GROUPS, PLAN_ITEMS, RED_KINDS, planCfg, planItems, itemCost, planTotals, monthsAhead,
    cfg, base, cat, group, toBase, convert, fmt, signed, baseAmount, balance, cash, pl, burn, runway, monthsBack, monthLabel, monthKey,
    subMonthly, committedMonthly, perAgent, agentCount, upcoming, subPeriodAmount, nextDateAfter, owedToFounders, contributions, vested, budgetFor, kindOf, curOf, active,
  };
})();
