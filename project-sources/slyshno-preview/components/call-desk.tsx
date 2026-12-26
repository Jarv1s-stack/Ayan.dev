"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { isWhisperPrepared, prepareLocalWhisper, transcribeLocally } from "@/lib/transcribe-client";
import type { CallRecord, CallSummary } from "@/lib/types";

type SessionInfo = { authorized: boolean; demoMode: boolean; needsSetup: boolean; canSave: boolean };
type View = "overview" | "archive" | "privacy";

const demoCalls: CallRecord[] = [
  {
    id: "demo-01", created_at: "2026-11-20T10:42:00+05:00", employee: "Алина М.", client_label: "Оптовый заказ · Алматы", duration_seconds: 248,
    transcript: "Менеджер: Добрый день, компания Север, Алина.\nКлиент: Здравствуйте. Мы хотим заказать двенадцать коробок, но в прошлый раз доставка задержалась почти на неделю.\nМенеджер: Понимаю. Проверю остатки и пришлю точную дату до трёх часов.\nКлиент: Хорошо, но без подтверждения сегодня заказ оформлять не буду.\nМенеджер: Договорились, напишу вам в WhatsApp сегодня до 15:00.",
    summary: { topic: "Повторный оптовый заказ", customer_need: "Клиент хочет заказать 12 коробок и получить подтверждённую дату доставки.", agreement: "Алина проверит наличие и напишет в WhatsApp до 15:00.", follow_up: "Проверить остатки и отправить точную дату доставки сегодня до 15:00.", highlights: ["12 коробок", "Прошлая доставка задержалась на неделю", "Клиент ждёт подтверждения до оформления"], sentiment: "negative", flag: true, flag_reason: "Риск потери заказа после прошлой задержки доставки." }, audio_path: "", audio_mime_type: "audio/webm", consent_recorded_at: "2026-11-20T10:41:00+05:00",
  },
  {
    id: "demo-02", created_at: "2026-11-20T09:18:00+05:00", employee: "Данияр К.", client_label: "Первый заказ · Астана", duration_seconds: 182,
    transcript: "Клиент: Подскажите, можно ли получить образцы перед заказом?\nМенеджер: Да. Я отправлю каталог и условия доставки. Для образцов нужно оформить заявку, подготовлю её сегодня.\nКлиент: Отлично, жду сообщение.",
    summary: { topic: "Запрос образцов", customer_need: "Клиент хочет посмотреть образцы и получить каталог с условиями доставки.", agreement: "Данияр отправит каталог и подготовит заявку на образцы сегодня.", follow_up: "Отправить каталог и заявку клиенту.", highlights: ["Новый клиент", "Запросил образцы", "Ждёт сообщение сегодня"], sentiment: "positive", flag: false, flag_reason: "" }, audio_path: "", audio_mime_type: "audio/webm", consent_recorded_at: "2026-11-20T09:17:00+05:00",
  },
  {
    id: "demo-03", created_at: "2026-11-19T16:35:00+05:00", employee: "Марат С.", client_label: "Возврат · Караганда", duration_seconds: 321,
    transcript: "Клиент: В заказе пришло три повреждённых упаковки. Как оформить замену?\nМенеджер: Пришлите фото, пожалуйста. Я передам информацию в отдел качества и вернусь с ответом завтра.\nКлиент: Хорошо, фото отправлю сейчас.",
    summary: { topic: "Повреждённый товар", customer_need: "Клиент просит заменить три повреждённые упаковки.", agreement: "Клиент отправит фото; Марат вернётся с ответом завтра.", follow_up: "Проверить фото с отделом качества и связаться с клиентом завтра.", highlights: ["3 повреждённые упаковки", "Фото обещано сегодня", "Ответ ожидается завтра"], sentiment: "neutral", flag: true, flag_reason: "Жалоба на качество; клиент ожидает решения по замене." }, audio_path: "", audio_mime_type: "audio/webm", consent_recorded_at: "2026-11-19T16:34:00+05:00",
  },
  {
    id: "demo-04", created_at: "2026-11-19T14:10:00+05:00", employee: "Алина М.", client_label: "Условия оплаты · Шымкент", duration_seconds: 156,
    transcript: "Клиент: Можно оплатить заказ по безналичному счёту?\nМенеджер: Конечно. Для нового договора пришлите реквизиты, я подготовлю счёт.\nКлиент: Отправлю вечером.",
    summary: { topic: "Оплата по счёту", customer_need: "Клиенту нужен безналичный расчёт и счёт на новый заказ.", agreement: "Клиент пришлёт реквизиты вечером; менеджер подготовит счёт.", follow_up: "Проверить входящие реквизиты и выставить счёт.", highlights: ["Новый договор", "Реквизиты будут вечером"], sentiment: "positive", flag: false, flag_reason: "" }, audio_path: "", audio_mime_type: "audio/webm", consent_recorded_at: "2026-11-19T14:09:00+05:00",
  },
];

const emptySummary: CallSummary = { topic: "Разговор", customer_need: "Не указано", agreement: "Не указано", follow_up: "Проверить расшифровку", highlights: [], sentiment: "neutral", flag: false, flag_reason: "" };

function initials(value: string) {
  return value.split(/[\s·]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function dateTime(value: string) {
  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function durationLabel(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

function relativeDay(value: string) {
  const then = new Date(value);
  const today = new Date();
  if (then.toDateString() === today.toDateString()) return "Сегодня";
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  return then.toDateString() === yesterday.toDateString() ? "Вчера" : dateTime(value).split(",")[0];
}

function summaryOf(call: CallRecord) {
  return call.summary || emptySummary;
}

function callDate(value: string | Date) {
  return new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" }).format(new Date(value));
}

function readAudioDuration(file: File) {
  return new Promise<number>((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const finish = (duration: number) => { URL.revokeObjectURL(url); resolve(Number.isFinite(duration) ? Math.round(duration) : 0); };
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(0);
    audio.src = url;
  });
}

function Wave({ seed = 0, small = false }: { seed?: number; small?: boolean }) {
  const bars = Array.from({ length: small ? 18 : 32 }, (_, i) => 5 + ((i * (seed + 7) * 13 + seed * 11) % (small ? 14 : 28)));
  return <span className={`wave ${small ? "wave--small" : ""}`} aria-hidden="true">{bars.map((height, i) => <i key={i} style={{ "--h": `${height}px`, "--delay": `${(i % 9) * -0.12}s` } as React.CSSProperties} />)}</span>;
}

function BrandMark() {
  return <div className="brand-lockup"><span className="brand-symbol"><i /><i /><i /><i /></span><span className="brand-name">слышно<span>·</span></span></div>;
}

function CallDesk() {
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [accessCode, setAccessCode] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [view, setView] = useState<View>("overview");
  const [calls, setCalls] = useState<CallRecord[]>(demoCalls);
  const [liveCallsLoaded, setLiveCallsLoaded] = useState(false);
  const [selected, setSelected] = useState<CallRecord | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "flagged">("all");
  const [recorderOpen, setRecorderOpen] = useState(false);
  const [setupMessage, setSetupMessage] = useState("");
  const [toast, setToast] = useState("");
  const [now, setNow] = useState<Date | null>(null);
  const loadCalls = useCallback(async () => {
    try {
      const response = await fetch("/api/calls", { cache: "no-store" });
      if (response.status === 401) {
        setSession((current) => current ? { ...current, authorized: false } : current);
        return;
      }
      if (!response.ok) return;
      const data = await response.json();
      if (data.configured) {
        setCalls(Array.isArray(data.calls) ? data.calls : []);
        setLiveCallsLoaded(true);
        if (!data.analysisReady) setSetupMessage("Добавьте OPENROUTER_API_KEY, чтобы обрабатывать новые звонки. Уже сохранённые карточки доступны.");
      } else {
        setSetupMessage("Подключите Supabase и ключи ИИ — тогда реальные карточки будут сохраняться в общем архиве.");
      }
    } catch {
      setSetupMessage("Не удалось связаться с сервером. Демо-архив доступен без подключения.");
    }
  }, []);

  useEffect(() => {
    setNow(new Date());
    setSession({ authorized: true, demoMode: true, needsSetup: true, canSave: false });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const flags = calls.filter((call) => summaryOf(call).flag);
  const todayCalls = now ? calls.filter((call) => new Date(call.created_at).toDateString() === now.toDateString()) : calls.slice(0, 2);
  const filteredCalls = useMemo(() => calls.filter((call) => {
    const text = `${call.client_label} ${call.employee} ${summaryOf(call).topic} ${summaryOf(call).customer_need}`.toLocaleLowerCase("ru");
    return text.includes(query.toLocaleLowerCase("ru")) && (filter === "all" || summaryOf(call).flag);
  }), [calls, filter, query]);

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoginBusy(true); setLoginError("");
    try {
      const response = await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessCode }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось войти.");
      setSession({ authorized: true, demoMode: false, needsSetup: false, canSave: Boolean(data.canSave) }); setAccessCode(""); void loadCalls();
    } catch (error) { setLoginError(error instanceof Error ? error.message : "Не удалось войти."); }
    finally { setLoginBusy(false); }
  }

  async function handleCreated(call: CallRecord) {
    setCalls((previous) => [call, ...previous.filter((item) => item.id !== call.id)]);
    setLiveCallsLoaded(true); setRecorderOpen(false); setView("overview");
    setToast("Звонок расшифрован и добавлен в архив.");
    await openCall(call);
  }

  async function openCall(call: CallRecord) {
    setSelected(call);
    if (!call.id.startsWith("demo-") && !(call as CallRecord & { audioUrl?: string }).audioUrl) {
      try {
        const response = await fetch(`/api/calls/${call.id}/audio`, { cache: "no-store" });
        const data = await response.json();
        if (response.ok) setSelected({ ...call, audioUrl: data.url } as CallRecord & { audioUrl: string });
      } catch { setToast("Не удалось открыть аудиозапись."); }
    }
  }

  async function deleteCall(call: CallRecord) {
    if (!window.confirm("Удалить аудио и карточку звонка без возможности восстановления?")) return;
    const response = await fetch(`/api/calls/${call.id}`, { method: "DELETE" });
    const data = await response.json();
    if (!response.ok) { setToast(data.error || "Не удалось удалить запись."); return; }
    setCalls((previous) => previous.filter((item) => item.id !== call.id));
    setSelected(null); setToast("Аудиозапись и карточка удалены.");
  }

  if (!session) return <div className="boot-screen"><div className="boot-ripple"><span /><span /><span /></div><p>Готовим комнату звонков</p></div>;
  if (!session.authorized) return <main className="gate-page"><div className="gate-ornament"><span className="gate-orbit gate-orbit--one" /><span className="gate-orbit gate-orbit--two" /><div className="gate-stamp">для<br />своих</div></div><section className="gate-card"><BrandMark /><p className="eyebrow">ОБЩЕЕ ПРОСТРАНСТВО КОМАНДЫ</p><h1>Здесь разговоры<br />становятся яснее.</h1><p className="gate-copy">Войдите по коду компании. Аккаунты сотрудников создавать не нужно.</p><form onSubmit={login}><label htmlFor="team-code">Код команды</label><input id="team-code" value={accessCode} onChange={(e) => setAccessCode(e.target.value)} type="password" placeholder="Введите общий код" autoComplete="current-password" required /><button className="button button--dark button--wide" disabled={loginBusy}>{loginBusy ? "Проверяем…" : <>Открыть архив <Icon name="arrow" size={17} /></>}</button>{loginError && <p className="form-error" role="alert">{loginError}</p>}</form><div className="gate-privacy"><Icon name="lock" size={16} /><span>Общий код. Без персональных аккаунтов.<br />Записи видны только команде с доступом.</span></div></section><p className="gate-footer">СЛЫШНО / КОМНАТА КАЧЕСТВА</p></main>;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="sidebar-top"><BrandMark /><div className="workspace-select"><span className="workspace-dot" /><span><b>Север / продажи</b><small>общее пространство</small></span><Icon name="chevron" size={15} /></div></div>
      <div className="nav-caption">РАБОЧЕЕ МЕСТО</div>
      <nav className="main-nav" aria-label="Основная навигация">
        <button className={view === "overview" ? "nav-item is-active" : "nav-item"} onClick={() => setView("overview")}><Icon name="grid" /><span>Обзор</span><span className="nav-key">01</span></button>
        <button className={view === "archive" ? "nav-item is-active" : "nav-item"} onClick={() => setView("archive")}><Icon name="calls" /><span>Все звонки</span><span className="nav-count">{calls.length}</span></button>
        <button className={view === "privacy" ? "nav-item is-active" : "nav-item"} onClick={() => setView("privacy")}><Icon name="shield" /><span>Согласие и приватность</span></button>
      </nav>
      <div className="sidebar-rule" />
      <div className="nav-caption">БЫСТРОЕ ДЕЙСТВИЕ</div>
      <button className="new-call-nav" onClick={() => setRecorderOpen(true)}><span className="new-call-icon"><Icon name="plus" size={17} /></span><span>Записать звонок</span><span className="nav-key">N</span></button>
      <div className="sidebar-bottom">
        <div className="privacy-mini"><div className="privacy-mini-icon"><Icon name="shield" size={18} /></div><div><strong>Запись по согласию</strong><small>Оба подтверждения обязательны</small></div><span className="online-dot" /></div>
        <div className="profile-row"><div className="profile-avatar">РК</div><div><b>Руководитель</b><small>вся команда</small></div><button aria-label="Сбросить демо" title="Сбросить демо" onClick={async () => { setCalls(demoCalls); setSelected(null); setView("overview"); setToast("Демо сброшено."); }}><Icon name="chevron" size={17} /></button></div>
      </div>
    </aside>

    <main className="main-content">
      <header className="topbar"><div className="mobile-brand"><BrandMark /></div><div className="crumb"><span>КОМНАТА КАЧЕСТВА</span><i>/</i><b>{view === "overview" ? "обзор" : view === "archive" ? "архив звонков" : "приватность"}</b></div><div className="topbar-right"><span className="server-status"><i />{liveCallsLoaded ? "СВЯЗЬ С БАЗОЙ ЕСТЬ" : "ДЕМО-АРХИВ"}</span><button className="icon-button mobile-record" aria-label="Записать звонок" onClick={() => setRecorderOpen(true)}><Icon name="plus" /></button><time>{now ? callDate(now) : ""}</time></div></header>

      {setupMessage && <div className="setup-note"><span><Icon name="alert" size={17} /></span><p>{setupMessage}</p><a href="https://github.com/Jarv1s-stack/hackathon_2026#запуск" target="_blank" rel="noreferrer">Как подключить <Icon name="arrow" size={14} /></a><button aria-label="Скрыть" onClick={() => setSetupMessage("")}><Icon name="close" size={16} /></button></div>}

      {view === "privacy" ? <PrivacyView /> : view === "archive" ? <ArchiveView calls={filteredCalls} query={query} setQuery={setQuery} filter={filter} setFilter={setFilter} onOpen={openCall} onRecord={() => setRecorderOpen(true)} /> : <>
        <section className="hero-layout">
          <div className="hero-copy"><div className="eyebrow hero-eyebrow"><span className="tiny-sun">✳</span> {now ? new Intl.DateTimeFormat("ru-RU", { weekday: "long", day: "numeric", month: "long" }).format(now).toLocaleUpperCase("ru") : "КОМНАТА ЗВОНКОВ"} <span className="eyebrow-line" /></div><h1>Слышно то,<br />что <em>важно.</em></h1><p>Каждый разговор — внятный следующий шаг.<br />Каждый риск — на виду у руководителя.</p><button className="button button--dark hero-button" onClick={() => setRecorderOpen(true)}><Icon name="mic" size={19} /> Начать запись <span className="button-arrow"><Icon name="arrow" size={17} /></span></button><div className="hero-footnote"><span className="footnote-bars"><i /><i /><i /><i /><i /></span>Запись с согласия. Расшифровка за минуты.</div></div>
          <div className="hero-art" aria-label="Абстрактная звуковая волна"><div className="art-ring art-ring--outer" /><div className="art-ring art-ring--mid" /><div className="art-ring art-ring--inner" /><div className="art-core"><Wave seed={6} /></div><span className="art-note art-note--left">каждый голос<br />имеет значение</span><span className="art-note art-note--right">SIGNAL / 01</span><span className="art-dot art-dot--one" /><span className="art-dot art-dot--two" /><span className="art-arc" /></div>
          <div className="hero-side-note"><span>СЕГОДНЯ · КОМАНДА</span><strong>{todayCalls.length.toString().padStart(2, "0")}</strong><small>звонка в архиве</small><div className="side-note-rule" /><strong className="side-flag-number">{flags.length.toString().padStart(2, "0")}</strong><small>сигнала руководителю</small><button onClick={() => { setView("archive"); setFilter("flagged"); }}>Посмотреть сигналы <Icon name="arrow" size={14} /></button></div>
        </section>

        <section className="metrics-row" aria-label="Сводка по звонкам">
          <MetricCard label="ЗВОНКОВ СЕГОДНЯ" value={String(todayCalls.length).padStart(2, "0")} note="записи с согласия" variant="dark" />
          <MetricCard label="ЗАПРОСЫ КЛИЕНТОВ" value={String(calls.filter((call) => summaryOf(call).customer_need !== emptySummary.customer_need && summaryOf(call).customer_need !== "Не указано").length).padStart(2, "0")} note="понятны из разговора" variant="cream" />
          <MetricCard label="НУЖНО ВНИМАНИЕ" value={String(flags.length).padStart(2, "0")} note={flags.length ? "есть риск или жалоба" : "всё спокойно"} variant="signal" onClick={() => { setView("archive"); setFilter("flagged"); }} />
          <div className="metric-spark"><div className="spark-heading"><span>РИТМ НЕДЕЛИ</span><span>+18% <i>↗</i></span></div><div className="spark-bars">{[27, 43, 34, 54, 45, 69, 61, 82, 51, 74, 94, 64, 79, 57, 88].map((h, i) => <i key={i} className={i === 10 ? "spark-bar is-current" : "spark-bar"} style={{ "--bar": `${h}%` } as React.CSSProperties} />)}</div><div className="spark-labels"><span>ПН</span><span>ВТ</span><span>СР</span><span>ЧТ</span><span>ПТ</span></div></div>
        </section>

        <section className="dashboard-lower">
          <div className="recent-panel"><div className="section-heading"><div><div className="eyebrow">ЛЕНТА РАЗГОВОРОВ</div><h2>Свежие звонки <span className="heading-count">{calls.length.toString().padStart(2, "0")}</span></h2></div><button className="text-button" onClick={() => setView("archive")}>Весь архив <Icon name="arrow" size={16} /></button></div>
            {calls.length === 0 ? <EmptyCalls onRecord={() => setRecorderOpen(true)} /> : <div className="call-list">{calls.slice(0, 4).map((call, i) => <CallRow key={call.id} call={call} index={i} onOpen={() => openCall(call)} />)}</div>}
          </div>
          <aside className="focus-column">
            <div className="focus-card"><div className="focus-top"><span className="flag-glyph"><Icon name="alert" size={16} /></span><span>ФОКУС РУКОВОДИТЕЛЯ</span><b>{String(flags.length).padStart(2, "0")}</b></div>{flags.length ? <><p className="focus-title">Звонок требует<br />вашего внимания</p><p className="focus-detail">{summaryOf(flags[0]).flag_reason}</p><div className="focus-person"><span className="avatar avatar--small">{initials(flags[0].employee)}</span><span><b>{flags[0].employee}</b><small>{relativeDay(flags[0].created_at)} · {flags[0].client_label}</small></span></div><button className="focus-open" onClick={() => openCall(flags[0])}>Открыть карточку <Icon name="arrow" size={16} /></button></> : <><p className="focus-title">Пока спокойно.</p><p className="focus-detail">Если клиенту нужна помощь или заказ под угрозой — сигнал появится здесь.</p><span className="calm-orbit">✳</span></>}</div>
            <div className="tip-card"><div className="tip-number">ПОДСКАЗКА <span>01 / 03</span></div><div className="tip-title">Слышно обоих,<br />а не только вас.</div><p>Включите громкую связь на телефоне и положите его рядом с микрофоном устройства записи.</p><div className="tip-lines"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div><button aria-label="Перейти к инструкции по записи" onClick={() => setRecorderOpen(true)}>Инструкция по записи <Icon name="arrow" size={15} /></button></div>
          </aside>
        </section>
        <footer className="page-footer"><span>СЛЫШНО / 2026</span><span>НЕ ПОДСЛУШИВАЕМ. СЛУШАЕМ С СОГЛАСИЯ.</span><button onClick={() => setView("privacy")}>Правила приватности <Icon name="arrow" size={13} /></button></footer>
      </>}
    </main>

    <div className="mobile-nav"><button className={view === "overview" ? "is-active" : ""} onClick={() => setView("overview")}><Icon name="grid" size={19} /><span>Обзор</span></button><button className={view === "archive" ? "is-active" : ""} onClick={() => setView("archive")}><Icon name="calls" size={19} /><span>Звонки</span></button><button className="mobile-nav-record" onClick={() => setRecorderOpen(true)}><span><Icon name="plus" size={20} /></span><span>Запись</span></button><button className={view === "privacy" ? "is-active" : ""} onClick={() => setView("privacy")}><Icon name="shield" size={19} /><span>Приватность</span></button></div>

    {selected && <CallDetail call={selected} isDemo={selected.id.startsWith("demo-")} onClose={() => setSelected(null)} onDelete={() => void deleteCall(selected)} />}
    {recorderOpen && <RecorderModal ready={Boolean(session.canSave && liveCallsLoaded)} onClose={() => setRecorderOpen(false)} onCreated={handleCreated} onError={(message) => setToast(message)} />}
    {toast && <div className="toast" role="status"><span className="toast-mark"><Icon name="check" size={17} /></span>{toast}<button onClick={() => setToast("")} aria-label="Закрыть"><Icon name="close" size={16} /></button></div>}
  </div>;
}

function MetricCard({ label, value, note, variant, onClick }: { label: string; value: string; note: string; variant: "dark" | "cream" | "signal"; onClick?: () => void }) {
  return <button className={`metric-card metric-card--${variant}`} onClick={onClick} disabled={!onClick}><span className="metric-label">{label}</span><strong>{value}</strong><span className="metric-note">{note}</span>{variant === "dark" && <span className="metric-mark">↗</span>}{variant === "signal" && <span className="signal-diamond">✳</span>}</button>;
}

function CallRow({ call, index, onOpen }: { call: CallRecord; index: number; onOpen: () => void }) {
  const summary = summaryOf(call);
  return <button className={`call-row ${summary.flag ? "call-row--flagged" : ""}`} onClick={onOpen}>
    <span className={`row-index ${summary.flag ? "row-index--flag" : ""}`}>{String(index + 1).padStart(2, "0")}</span>
    <span className="avatar">{initials(call.employee)}</span>
    <span className="call-row-main"><span className="call-row-title">{call.client_label}<span className="call-row-time">{relativeDay(call.created_at)} · {new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" }).format(new Date(call.created_at))}</span></span><span className="call-row-subtitle">{summary.topic} <i>·</i> {call.employee}</span></span>
    <span className="call-row-wave"><Wave seed={index + 3} small /></span>
    <span className={`row-flag ${summary.flag ? "is-flagged" : ""}`}>{summary.flag ? <><Icon name="alert" size={14} /> Внимание</> : <><Icon name="check" size={14} /> Спокойно</>}</span>
    <span className="row-duration">{durationLabel(call.duration_seconds)}</span><span className="row-chevron"><Icon name="arrow" size={16} /></span>
  </button>;
}

function EmptyCalls({ onRecord }: { onRecord: () => void }) {
  return <div className="empty-calls"><div className="empty-wave"><Wave seed={9} /></div><div><h3>Лента ещё не звучит.</h3><p>Первый разговор можно записать со второго устройства или загрузить готовое аудио.</p><button className="text-button" onClick={onRecord}>Добавить первый звонок <Icon name="arrow" size={15} /></button></div></div>;
}

function ArchiveView({ calls, query, setQuery, filter, setFilter, onOpen, onRecord }: { calls: CallRecord[]; query: string; setQuery: (value: string) => void; filter: "all" | "flagged"; setFilter: (value: "all" | "flagged") => void; onOpen: (call: CallRecord) => void; onRecord: () => void }) {
  return <section className="archive-page"><div className="archive-head"><div><div className="eyebrow">АРХИВ / ВСЕ ЗАПИСИ</div><h1>Разговоры<br /><em>в контексте.</em></h1><p>Ищите звонок по сотруднику, запросу или теме.</p></div><div className="archive-count-stamp"><span>ВСЕГО</span><b>{String(calls.length).padStart(2, "0")}</b><i>звонков</i></div></div><div className="archive-toolbar"><div className="search-box"><Icon name="search" size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Найти звонок, клиента, тему…" aria-label="Поиск по звонкам" /><kbd>⌘ K</kbd></div><div className="filter-group"><button className={filter === "all" ? "filter-chip is-active" : "filter-chip"} onClick={() => setFilter("all")}>Все записи</button><button className={filter === "flagged" ? "filter-chip is-active" : "filter-chip"} onClick={() => setFilter("flagged")}><Icon name="alert" size={14} /> Сигнал руководителю</button></div><button className="button button--dark archive-record" onClick={onRecord}><Icon name="plus" size={17} /> Записать звонок</button></div>{calls.length ? <div className="archive-list">{calls.map((call, i) => <CallRow key={call.id} call={call} index={i} onOpen={() => onOpen(call)} />)}</div> : <div className="archive-empty"><span>∅</span><h3>Здесь пока тихо.</h3><p>Измените поиск или создайте карточку нового звонка.</p></div>}</section>;
}

function PrivacyView() {
  return <section className="privacy-page"><div className="eyebrow">ПРАВИЛА РАБОТЫ / 01</div><h1>Слушаем<br /><em>по согласию.</em></h1><p className="privacy-intro">Этот инструмент записывает обычный звук микрофона. Он не подключается к звонкам WhatsApp и не обходит шифрование.</p><div className="privacy-layout"><div className="privacy-main"><div className="privacy-statement"><span className="statement-mark"><Icon name="shield" size={28} /></span><div><h2>Сначала — разрешение.</h2><p>До начала записи сотрудник должен сообщить собеседнику, что разговор будет записан, аудио сохранится в Supabase, а расшифровка будет проанализирована OpenRouter. Сам Whisper работает локально в браузере.</p><div className="consent-script"><span>МОЖНО СКАЗАТЬ ТАК</span><p>«Чтобы не потерять детали, я включу запись. Аудио сохранится в системе, а текст разговора поможет разобрать ИИ. Вы согласны?»</p></div></div></div><div className="privacy-steps"><div className="privacy-step"><span>01</span><div><h3>Согласуйте до разговора</h3><p>Если собеседник не согласен, не записывайте. В этом случае менеджер может вручную добавить краткую заметку без аудио.</p></div></div><div className="privacy-step"><span>02</span><div><h3>Объясните, куда идут данные</h3><p>Whisper распознаёт речь на устройстве сотрудника. Аудио уходит в закрытое хранилище Supabase; текст расшифровки — в OpenRouter для анализа.</p></div></div><div className="privacy-step"><span>03</span><div><h3>Удаляйте по сроку хранения</h3><p>Удаляйте старые записи, когда они больше не нужны. Кнопка удаления стирает карточку и аудиофайл из хранилища.</p></div></div></div></div><aside className="privacy-side"><div className="privacy-side-label">ВАЖНО ДЛЯ РУКОВОДИТЕЛЯ</div><h3>Общий доступ — общая ответственность.</h3><p>Здесь один код для всей команды. Это удобно без регистрации, но не показывает, кто именно просматривал или удалял звонки. Для чувствительных данных настройте отдельный корпоративный контроль доступа.</p><div className="privacy-side-rule" /><div className="privacy-side-label">СЦЕНАРИЙ ЗАХВАТА</div><div className="device-steps"><span>01 <b>Позвонить в WhatsApp на телефоне A</b></span><span>02 <b>Включить громкую связь после согласия</b></span><span>03 <b>Открыть Слышно на устройстве B</b></span><span>04 <b>Разместить микрофон рядом с телефоном</b></span></div><p className="privacy-footnote">Не используйте наушники во время захвата. Оставьте страницу записи открытой, чтобы браузер не остановил микрофон.</p></aside></div><div className="privacy-bottom"><Icon name="lock" size={17} /><span>Закрытая база · аудиофайлы приватны · API-ключи остаются на сервере</span><span className="privacy-bottom-index">СЛЫШНО / ПРИВАТНОСТЬ</span></div></section>;
}

function CallDetail({ call, isDemo, onClose, onDelete }: { call: CallRecord & { audioUrl?: string }; isDemo: boolean; onClose: () => void; onDelete: () => void }) {
  const summary = summaryOf(call);
  return <div className="detail-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}><aside className="detail-panel" role="dialog" aria-modal="true" aria-labelledby="detail-title"><div className="detail-topline"><span><i /> КАРТОЧКА ЗВОНКА</span><button className="icon-button" onClick={onClose} aria-label="Закрыть"><Icon name="close" /></button></div><div className="detail-identity"><span className="detail-id">{isDemo ? "ДЕМО" : `#${call.id.slice(0, 8).toUpperCase()}`} / {relativeDay(call.created_at)}</span><h2 id="detail-title">{summary.topic}</h2><div className="detail-meta"><span className="avatar">{initials(call.employee)}</span><b>{call.employee}</b><i>·</i><span>{call.client_label}</span><i>·</i><span>{durationLabel(call.duration_seconds)}</span></div></div>
      <div className="detail-audio"><div className="audio-line"><button className="audio-play" aria-label="Воспроизвести" disabled={isDemo || !call.audioUrl} onClick={(e) => { const audio = e.currentTarget.nextElementSibling as HTMLAudioElement | null; if (audio) void audio.play(); }}><Icon name="play" size={16} /></button><audio controls src={isDemo ? undefined : call.audioUrl} aria-label="Аудиозапись звонка" /><span className="audio-duration">{durationLabel(call.duration_seconds)}</span></div>{isDemo && <div className="audio-demo-note"><Icon name="headphones" size={15} /> Пример карточки — аудио в демо не приложено</div>}</div>
      {summary.flag && <div className="detail-flag"><Icon name="alert" size={18} /><div><b>Сигнал руководителю</b><span>{summary.flag_reason || "Проверьте этот разговор."}</span></div></div>}
      <div className="detail-summary"><div className="detail-section-label">КОРОТКО О РАЗГОВОРЕ</div><p className="detail-topic-text">{summary.topic}</p><div className="summary-block"><span>ЗАПРОС КЛИЕНТА</span><p>{summary.customer_need}</p></div><div className="summary-block"><span>О ЧЁМ ДОГОВОРИЛИСЬ</span><p>{summary.agreement}</p></div><div className="summary-block"><span>СЛЕДУЮЩИЙ ШАГ</span><p>{summary.follow_up}</p></div>{summary.highlights?.length > 0 && <div className="detail-highlights"><span>ДЕТАЛИ РАЗГОВОРА</span>{summary.highlights.map((item, i) => <p key={i}><i>{String(i + 1).padStart(2, "0")}</i>{item}</p>)}</div>}</div>
      <details className="transcript-details"><summary><span>ПОЛНАЯ РАСШИФРОВКА</span><Icon name="chevron" size={15} /></summary><p>{call.transcript}</p></details>
      <div className="detail-consent"><Icon name="shield" size={15} /><span>Согласие на запись отмечено<br /><small>{dateTime(call.consent_recorded_at)}</small></span></div>
      {!isDemo && <button className="delete-call" onClick={onDelete}><Icon name="trash" size={16} /> Удалить аудио и карточку</button>}
      <div className="detail-footer"><span>ПРОВЕРЬТЕ ВЫВОД ИИ ПЕРЕД ДЕЙСТВИЕМ</span><span>СЛЫШНО / {call.id.slice(0, 4).toUpperCase()}</span></div>
    </aside></div>;
}

function RecorderModal({ ready, onClose, onCreated, onError }: { ready: boolean; onClose: () => void; onCreated: (call: CallRecord) => void; onError: (message: string) => void }) {
  const [recordingConsent, setRecordingConsent] = useState(false);
  const [aiConsent, setAiConsent] = useState(false);
  const [employee, setEmployee] = useState("");
  const [clientLabel, setClientLabel] = useState("");
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [modelPreparing, setModelPreparing] = useState(false);
  const [modelPrepared, setModelPrepared] = useState(isWhisperPrepared());
  const [elapsed, setElapsed] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState("");
  const [micError, setMicError] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const recordStartRef = useRef(0);
  const durationRef = useRef(0);
  const recordingAllowed = ready && recordingConsent && aiConsent && employee.trim().length > 1;

  async function prepareWhisper() {
    setModelPreparing(true); setMicError(""); setStatus("Загружаем локальную модель Whisper…");
    try {
      await prepareLocalWhisper(setStatus);
      setModelPrepared(true); setStatus("Whisper готов на этом устройстве.");
    } catch (error) {
      setMicError(error instanceof Error ? error.message : "Не удалось подготовить Whisper.");
      setStatus("");
    } finally { setModelPreparing(false); }
  }

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - recordStartRef.current) / 1000)), 250);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    if (!recording || !streamRef.current || !canvasRef.current) return;
    const stream = streamRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    if (!context) return;
    const audioContext = new AudioContext();
    const analyser = audioContext.createAnalyser(); analyser.fftSize = 128;
    audioContext.createMediaStreamSource(stream).connect(analyser);
    const values = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    const paint = () => {
      frame = requestAnimationFrame(paint); analyser.getByteFrequencyData(values);
      const width = canvas.width; const height = canvas.height;
      context.clearRect(0, 0, width, height);
      const bars = 46; const gap = 5; const barWidth = (width - (bars - 1) * gap) / bars;
      for (let i = 0; i < bars; i++) {
        const source = values[Math.floor((i / bars) * values.length)] / 255;
        const idle = 0.15 + ((Math.sin(i * 0.7 + Date.now() / 420) + 1) * 0.11);
        const h = Math.max(5, (source * 0.7 + idle) * height * 0.82);
        context.fillStyle = i > 32 ? "#d64830" : "#273b34";
        context.beginPath(); context.roundRect(i * (barWidth + gap), (height - h) / 2, barWidth, h, barWidth / 2); context.fill();
      }
    };
    paint();
    return () => { cancelAnimationFrame(frame); void audioContext.close(); };
  }, [recording]);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  async function startRecording() {
    setMicError(""); setFile(null);
    if (!recordingAllowed) return;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Микрофон доступен только на localhost или сайте с HTTPS.");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: true } });
      streamRef.current = stream;
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((item) => MediaRecorder.isTypeSupported(item));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const extension = blob.type.includes("mp4") ? ".mp4" : ".webm";
        setFile(new File([blob], `zvonok-${new Date().toISOString().slice(0, 10)}${extension}`, { type: blob.type }));
        stream.getTracks().forEach((track) => track.stop()); streamRef.current = null;
      };
      recorderRef.current = recorder; recordStartRef.current = Date.now(); durationRef.current = 0;
      recorder.start(1000); setRecording(true); setElapsed(0);
    } catch (error) {
      setMicError(error instanceof Error ? error.message : "Не удалось включить микрофон.");
    }
  }

  function stopRecording() {
    if (!recorderRef.current || recorderRef.current.state === "inactive") return;
    durationRef.current = Math.max(1, Math.floor((Date.now() - recordStartRef.current) / 1000));
    recorderRef.current.stop(); setRecording(false);
  }

  async function submitAudio() {
    if (!file || !recordingAllowed) return;
    setBusy(true); setStatus(modelPrepared ? "Whisper готов. Распознаём русскую речь…" : "Готовим локальный Whisper…");
    try {
      const transcript = await transcribeLocally(file, setStatus);
      setStatus("Создаём временный адрес для закрытого аудио…");
      const ticketResponse = await fetch("/api/calls/upload", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fileName: file.name, fileSize: file.size, recordingConsent: true, aiConsent: true }),
      });
      const ticket = await ticketResponse.json();
      if (!ticketResponse.ok) throw new Error(ticket.error || "Не удалось подготовить хранилище.");
      setStatus("Сохраняем аудио в закрытое хранилище…");
      const upload = await fetch(ticket.uploadUrl as string, {
        method: "PUT", headers: { "Content-Type": file.type.split(";")[0] || "application/octet-stream" }, body: file,
      });
      if (!upload.ok) throw new Error("Supabase не принял аудио. Проверьте лимит хранилища и повторите попытку.");
      setStatus("Отправляем только расшифровку в OpenRouter…");
      const response = await fetch("/api/calls", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: ticket.id, audioPath: ticket.path, fileSize: file.size, audioMimeType: file.type || "audio/webm",
          employee: employee.trim(), clientLabel: clientLabel.trim() || "Клиент",
          durationSeconds: durationRef.current || await readAudioDuration(file), transcript,
          recordingConsent: true, aiConsent: true,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не удалось собрать карточку звонка.");
      onCreated(data.call as CallRecord);
    } catch (error) {
      onError(error instanceof Error ? error.message : "Не удалось обработать звонок.");
      setStatus("");
    } finally { setBusy(false); }
  }

  const mmss = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  return <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy && !modelPreparing) onClose(); }}><section className="recorder-modal" role="dialog" aria-modal="true" aria-labelledby="recorder-title"><header className="recorder-header"><BrandMark /><span className="recorder-step">ЗАПИСЬ / 01</span><button className="icon-button" onClick={onClose} disabled={busy || modelPreparing} aria-label="Закрыть"><Icon name="close" /></button></header><div className="recorder-content"><div className="recorder-kicker"><span className={recording ? "live-pulse is-live" : "live-pulse"} />{recording ? "ИДЁТ ЗАПИСЬ" : busy ? "ОБРАБОТКА ЗВОНКА" : "СОЗДАТЬ КАРТОЧКУ"}</div><h2 id="recorder-title">{recording ? "Слушаем." : busy ? "Разбираем разговор." : "Сначала — согласие."}</h2><p className="recorder-intro">{recording ? "Обе стороны должны звучать в микрофон. Проверьте, что громкая связь включена." : busy ? status : "Попросите разрешение до звонка, включите громкую связь и положите телефон рядом с этим устройством."}</p>
      {!busy && <>{!ready && <div className="inline-error setup-inline"><Icon name="alert" size={16} />Подключите Supabase и OpenRouter, чтобы сохранить новый звонок. Инструкция есть в README.</div>}<div className="recorder-device-note"><div className="device-icon"><Icon name="headphones" size={20} /></div><div><b>Два устройства. Один ясный звук.</b><span>WhatsApp звонит на телефоне A · микрофон браузера на устройстве B</span></div><span className="device-step">A → B</span></div><div className={`whisper-preload ${modelPrepared ? "is-ready" : ""}`}><div><b>{modelPrepared ? "Whisper загружен на устройство" : ready ? "Whisper работает без платы за минуту" : "Сначала подключите базу и OpenRouter"}</b><small>{modelPrepared ? "Модель готова к распознаванию на этом браузере." : ready ? "Первый запуск скачает модель в кэш браузера. Подготовьте её перед живым демо." : "Демо-карточки доступны без настройки API."}</small></div><button onClick={() => void prepareWhisper()} disabled={!ready || modelPrepared || modelPreparing || recording}>{modelPrepared ? "ГОТОВ" : modelPreparing ? "ЗАГРУЖАЕМ…" : ready ? "ПОДГОТОВИТЬ" : "НЕ ГОТОВО"}</button></div>{modelPreparing && <div className="model-progress" role="status"><span className="process-spinner" /><span>{status}</span></div>}<div className="recorder-fields"><label>КТО ЗАПИСЫВАЕТ<input value={employee} onChange={(e) => setEmployee(e.target.value)} placeholder="Имя сотрудника" autoComplete="name" disabled={recording || modelPreparing} /></label><label>МЕТКА ДЛЯ АРХИВА <small>не указывайте имя или телефон клиента</small><input value={clientLabel} onChange={(e) => setClientLabel(e.target.value)} placeholder="Например, повторный заказ · Алматы" disabled={recording || modelPreparing} /></label></div><div className="consent-checks"><label className="consent-check"><input type="checkbox" checked={recordingConsent} onChange={(e) => setRecordingConsent(e.target.checked)} disabled={recording || modelPreparing} /><span className="custom-check"><Icon name="check" size={13} /></span><span><b>Я сообщил собеседнику, что разговор записывается.</b><small>Записывайте только после явного согласия на аудиозапись.</small></span></label><label className="consent-check"><input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)} disabled={recording || modelPreparing} /><span className="custom-check"><Icon name="check" size={13} /></span><span><b>Я сообщил о локальной расшифровке и облачном анализе текста.</b><small>Аудио сохраняется в закрытом Supabase; текст уходит в OpenRouter.</small></span></label></div>
      {recording && <div className="recording-stage"><canvas ref={canvasRef} width="500" height="100" aria-label="Индикатор уровня звука" /><div className="recording-clock"><span>ЗАПИСЬ</span><b>{mmss}</b><span>МИКРОФОН ВКЛЮЧЁН</span></div><button className="button button--stop" onClick={stopRecording}><i /> Завершить запись</button></div>}
      {!recording && <div className="recorder-actions">{file ? <><div className="selected-file"><span className="file-check"><Icon name="check" size={15} /></span><span><b>{file.name}</b><small>{(file.size / 1024 / 1024).toFixed(1)} МБ · готово к обработке</small></span><button aria-label="Убрать файл" onClick={() => setFile(null)}><Icon name="close" size={16} /></button></div><button className="button button--dark submit-audio" disabled={!recordingAllowed || busy || modelPreparing} onClick={() => void submitAudio()}>Расшифровать и сохранить <Icon name="arrow" size={17} /></button><button className="redo-record" onClick={() => { setFile(null); durationRef.current = 0; void startRecording(); }} disabled={!recordingAllowed || modelPreparing}>Перезаписать</button></> : <><button className="button button--dark recorder-start" disabled={!recordingAllowed || modelPreparing} onClick={() => void startRecording()}><Icon name="mic" size={18} /> {!ready ? "Настройте сервисы выше" : recordingAllowed ? "Начать запись" : "Подтвердите согласие выше"}</button><label className={`button button--outline upload-existing ${!recordingAllowed ? "is-disabled" : ""}`}><Icon name="upload" size={17} /> Загрузить готовое аудио<input type="file" accept="audio/*,.webm,.m4a,.mp3,.wav,.mp4" disabled={!recordingAllowed || modelPreparing} onChange={(e) => { const selected = e.target.files?.[0]; if (selected) { setFile(selected); durationRef.current = 0; } }} /></label></>}</div>}</>}
      {busy && <div className="processing-state"><span className="process-orbit"><i /><i /><i /></span><div className="processing-steps"><span className="is-done"><Icon name="check" size={13} /> Согласие подтверждено</span><span className="is-current"><i />{status}</span><span><i /> Карточка будет сохранена в общем архиве</span></div></div>}
      {micError && <div className="inline-error" role="alert"><Icon name="alert" size={16} />{micError}</div>}
      <div className="recorder-legal"><Icon name="shield" size={15} /><span>Никакой записи без согласия собеседника. Не записывайте разговор, если он отказал.</span></div>
      <p className="recording-disclaimer">Сайт не читает аудиопоток WhatsApp и не отключает сквозное шифрование. Микрофон телефона на громкой связи записывает звук комнаты.</p>
    </div></section></div>;
}

export default CallDesk;
