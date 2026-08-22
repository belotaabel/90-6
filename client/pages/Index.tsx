import { ArrowLeft, Home, ShoppingCart, UserRound, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { io } from "socket.io-client";

type TicketCell = number | null;

type TelegramWebApp = { initData: string; ready?: () => void };
declare global {
  interface Window { Telegram?: { WebApp?: TelegramWebApp } }
}

type User = { id: number; telegram_id: string; username: string | null; display_name: string; phone: string | null; balance: number | string; photo_url?: string };

const sessionKey = "neon-90-bingo-session";

type CardCatalog = Record<number, TicketCell[][]>;
let cardCatalog: CardCatalog = {};

function BingoCard({ id, selected, highlighted, onRelease }: { id: number; selected: boolean; highlighted?: Set<number>; onRelease?: () => void }) {
  const rows = cardCatalog[id] ?? [];
  return <div className={`bingo-card ${selected ? "selected" : ""}`} aria-label={`Card ${id}`} role={onRelease ? "button" : undefined} tabIndex={onRelease ? 0 : undefined} onClick={onRelease} onKeyDown={(event) => { if (onRelease && (event.key === "Enter" || event.key === " ")) onRelease(); }}>
    <div className="card-heading"><span>✦ 90 BINGO</span><b>#{id}</b></div>
    <div className="card-grid">{rows.flatMap((row, ri) => row.map((number, ci) => <span key={`${ri}-${ci}`} className={`${number !== null && highlighted?.has(number) ? "marked" : ""} ${number === null ? "blank" : ""}`}>{number ?? ""}</span>))}</div>
    {selected && <div className="check">✓</div>}
    {selected && <small>ይመረጣል!</small>}
  </div>;
}

function GameScreen({ heldCards, prizeAmount, displayName, playerId, onBack, onComplete }: { heldCards: number[]; prizeAmount: number; displayName: string; playerId: number; onBack: () => void; onComplete: () => void }) {
  const numbers = Array.from({ length: 90 }, (_, index) => index + 1);
  const [calledNumbers, setCalledNumbers] = useState<Set<number>>(new Set());
  const [currentBall, setCurrentBall] = useState<number | null>(null);
  const [gameError, setGameError] = useState("በጨዋታ ሰርቨር ላይ እየተገናኘ ነው...");
  useEffect(() => {
    const socket = io({ transports: ["polling", "websocket"], upgrade: false });
    socket.on("connect", () => setGameError(""));
    socket.on("connect_error", () => setGameError("የጨዋታ ሰርቨር አይገናኝም። Render service እየሰራ መሆኑን ያረጋግጡ።"));
    socket.on("game:error", (error: { message?: string }) => setGameError(error.message ?? "ወደ ጨዋታው መግባት አልተቻለም።"));
    socket.on("game:state", (state: { calledNumbers: number[]; currentBall: number | null }) => {
      setGameError("");
      setCalledNumbers(new Set(state.calledNumbers));
      setCurrentBall(state.currentBall);
    });
    socket.emit("game:join", { playerId, cardNumbers: heldCards });
    return () => { socket.emit("game:leave"); socket.disconnect(); };
  }, [heldCards, playerId]);
  const winnerCardId = heldCards.find((id) => (cardCatalog[id] ?? []).filter((row) => row.filter((cell): cell is number => cell !== null).every((cell) => calledNumbers.has(cell))).length >= 2) ?? null;
  const winner = winnerCardId !== null;
  const winningRows = winnerCardId === null ? [] : (cardCatalog[winnerCardId] ?? []).map((row, index) => row.filter((cell): cell is number => cell !== null).every((cell) => calledNumbers.has(cell)) ? index + 1 : null).filter((row): row is number => row !== null);
  useEffect(() => {
    if (!winner) return;
    const timeout = window.setTimeout(onComplete, 10000);
    return () => window.clearTimeout(timeout);
  }, [winner, onComplete]);
  return <main className={`game-shell game-screen ${winner ? "has-winner" : ""}`}>
    {winner && <><div className="confetti" aria-label="Winner celebration">{Array.from({ length: 28 }, (_, index) => <i key={index} style={{ left: `${(index * 37) % 100}%`, animationDelay: `${-(index % 9) / 3}s` }} />)}</div><div className="winner-modal" role="status"><div className="winner-badge">BINGO!</div><h2>አሸናፊ ተገኝቷል</h2><div className="winner-prize">{prizeAmount} ብር</div><p>የአሸናፊው ስም: <b>{displayName}</b></p><p>የካርድ ቁጥር: <b>{winnerCardId}</b></p><p>የተዘጉ መስመሮች: <b>{winningRows.join(", ")}</b></p><div className="winner-card-preview"><BingoCard id={winnerCardId!} selected highlighted={calledNumbers} /></div><small>አዲስ ጨዋታ በቅርቡ ይጀምራል...</small></div></>}
    <header className="game-header"><button onClick={onBack} aria-label="Back"><ArrowLeft /></button><h1 className="game-brand">NEON 90 BINGO</h1><span className="header-spacer" aria-hidden="true" /></header>
    <section className="game-status"><div><span>የተያዙ ካርዶች</span><b>{heldCards.length}/200</b></div><div><span>የፕራይዝ መጠን</span><b>{prizeAmount} ብር</b></div><div><span>የተጠሩ ቁጥሮች</span><b>{calledNumbers.size}/90</b></div></section>
    {gameError && <p role="alert" style={{ margin: "8px 16px", padding: "10px 12px", borderRadius: 10, color: "#ffd7d7", background: "rgba(150, 30, 55, .55)", textAlign: "center", fontSize: 13 }}>{gameError}</p>}
    <div className="current-ball" aria-live="polite"><span>የአሁኑ ቁጥር</span><strong>{currentBall ?? "—"}</strong></div>
    <section className="game-number-grid" aria-label="Game numbers">{numbers.map((number) => <button key={number} className={calledNumbers.has(number) ? "active" : ""}>{number}</button>)}</section>
    <section className="game-card-section"><div className="cards">{heldCards.map((id) => <BingoCard key={id} id={id} selected highlighted={calledNumbers} />)}</div></section>
    <nav className="bottom-nav"><button onClick={onBack}><ArrowLeft /><span>Back</span></button><button><Home /><span>Lobby</span></button></nav>
  </main>;
}

function LandingScreen({ onStart }: { onStart: () => void }) {
  const [showRules, setShowRules] = useState(false);
  return <main className="game-shell landing-shell">
    <div className="landing-orb landing-orb-one" aria-hidden="true" />
    <div className="landing-orb landing-orb-two" aria-hidden="true" />
    <section className="landing-content">
      <span className="landing-kicker">WELCOME TO</span>
      <h1>NEON 90<br /><em>BINGO</em></h1>
      <p className="landing-intro">በአለም አቀፍ እጅግ ተወዳጅ የሆነውን የ90 ቢንጎ ጨዋታ ለመጀመሪያ ጊዜ ወደ ኢትዮጵያ አምጥተን ለእናንተ ስላቀረብን ደስታ ይሰማናል።</p>
      <div className="landing-highlights">
        <span>90 ቁጥሮች</span><i /> <span>እስከ 2 ካርዶች</span><i /> <span>10 ብር የካርድ ዋጋ</span>
      </div>
    </section>
    <button className="landing-start" onClick={onStart}>ጨዋታ ጀምር <span aria-hidden="true">→</span></button>
    <small className="landing-note">ካርድዎን ለመምረጥ ይቀጥሉ</small>
    <button className="rules-tab" onClick={() => setShowRules((visible) => !visible)}>{showRules ? "Rules ዝጋ" : "Rules ይመልከቱ"}</button>
    {showRules && <section className="rules-panel" aria-label="Game rules"><h2>የጨዋታ ማሸነፊያ pattern</h2><p>ከ3ቱ መስመሮች ሁለቱን የዘጋ ተጫዋች አሸናፊ ነው።</p><small>ለተጨማሪ መረጃ Rules tab ይመልከቱ።</small></section>}
  </main>;
}

function ProfilePanel({ onClose, user }: { onClose: () => void; user: User }) {
  return <section className="profile-panel" aria-label="User profile">
    <button className="profile-close" onClick={onClose} aria-label="Close profile"><ArrowLeft /></button>
    <div className="profile-avatar">{user.photo_url ? <img src={user.photo_url} alt="Telegram profile" /> : <UserRound size={42} />}</div>
    <h1>የእኔ ፕሮፋይል</h1>
    <p className="profile-subtitle">{user.username ? `@${user.username}` : user.display_name}</p>
    <div className="profile-details"><div><span>ቀሪ ባላንስ</span><b>{Number(user.balance).toFixed(2)} ብር</b></div><div><span>የጨዋታ ሁኔታ</span><b className="online-status">Online</b></div></div>
  </section>;
}

export default function Index() {
  const [screen, setScreen] = useState<"landing" | "selection" | "game">(() => JSON.parse(localStorage.getItem(sessionKey) ?? "{}").screen ?? "landing");
  const [showProfile, setShowProfile] = useState(false);
  const [showWallet, setShowWallet] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cardsReady, setCardsReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const authenticate = async () => {
      for (let attempt = 0; attempt < 10; attempt += 1) {
        const telegramWebAppData = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("tgWebAppData")
          ?? new URLSearchParams(window.location.search).get("tgWebAppData");
        const initData = window.Telegram?.WebApp?.initData || telegramWebAppData || "";
        if (initData) {
          window.Telegram?.WebApp?.ready?.();
          const response = await fetch("/api/me", { headers: { "x-telegram-init-data": initData } });
          if (response.status === 401) throw new Error("Telegram initData አልተረጋገጠም። Render ላይ TELEGRAM_BOT_TOKEN የዚህ bot token መሆኑን ያረጋግጡ።");
          if (!response.ok) {
            const details = await response.json().catch(() => null) as { error?: string; code?: string | null } | null;
            throw new Error(`Server error (${response.status}): ${details?.error ?? "Unknown server error"}${details?.code ? ` [${details.code}]` : ""}`);
          }
          if (!cancelled) setUser(await response.json() as User);
          return;
        }
        await new Promise((resolve) => window.setTimeout(resolve, 200));
      }
      if (!cancelled) setAuthError("Telegram initData አልተገኘም። ይህን Mini App ከTelegram ውስጥ ባለው Play Bingo button ብቻ ይክፈቱ።");
    };
    void authenticate().catch((error: unknown) => {
      if (!cancelled) setAuthError(error instanceof Error ? error.message : "Telegram authentication አልተሳካም።");
    });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    if (!user) return;
    fetch("/api/game/cards")
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((cards: Array<{ card_number: number; rows: number[][] }>) => {
        cardCatalog = Object.fromEntries(cards.map((card) => [
          card.card_number,
          card.rows.map((row) => row.map((cell) => cell === 0 ? null : cell)),
        ]));
        setCardsReady(Object.keys(cardCatalog).length === 200);
      })
      .catch(() => setCardsReady(false));
  }, [user]);
  const [countdown, setCountdown] = useState(20);
  const [finalizing, setFinalizing] = useState(false);
  const [startCount, setStartCount] = useState(3);
  const [prizeAmount, setPrizeAmount] = useState(0);
  const [markedNumbers, setMarkedNumbers] = useState<Set<number>>(() => new Set(JSON.parse(localStorage.getItem(sessionKey) ?? "{}").markedNumbers ?? []));
  const [heldCards, setHeldCards] = useState<number[]>(() => JSON.parse(localStorage.getItem(sessionKey) ?? "{}").heldCards ?? []);
  useEffect(() => {
    const session = JSON.parse(localStorage.getItem(sessionKey) ?? "{}");
    localStorage.setItem(sessionKey, JSON.stringify({ ...session, screen, heldCards, markedNumbers: [...markedNumbers], prizeAmount }));
  }, [screen, heldCards, markedNumbers, prizeAmount]);
  useEffect(() => {
    if (screen !== "selection") return;
    const timer = window.setInterval(() => setCountdown((current) => {
      if (current <= 1) {
        if (heldCards.length === 0) return 20;
        window.clearInterval(timer);
        setFinalizing(true);
        setStartCount(3);
        setPrizeAmount(heldCards.length * 10 * 0.8);
        return 0;
      }
      return current - 1;
    }), 1000);
    return () => window.clearInterval(timer);
  }, [screen, heldCards.length]);
  useEffect(() => {
    if (!finalizing) return;
    const timer = window.setInterval(() => setStartCount((current) => {
      if (current <= 1) {
        window.clearInterval(timer);
        window.setTimeout(() => setScreen("game"), 800);
        return 0;
      }
      return current - 1;
    }), 900);
    return () => window.clearInterval(timer);
  }, [finalizing]);
  const purchaseCard = (id: number) => setHeldCards((current) => current.includes(id) || current.length >= 2 ? current : [...current, id]);
  const releaseCard = (id: number) => {
    setHeldCards((current) => current.filter((cardId) => cardId !== id));
    setMarkedNumbers((current) => {
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  };
  const toggleNumberMark = (number: number) => {
    const isMarked = markedNumbers.has(number);
    if (!isMarked && heldCards.length >= 2) {
      window.alert("ሁለት ካርዶች ብቻ መምረጥ ይችላሉ።");
      return;
    }
    setMarkedNumbers((current) => {
      const next = new Set(current);
      if (isMarked) next.delete(number); else next.add(number);
      return next;
    });
    if (isMarked) releaseCard(number); else purchaseCard(number);
  };
  const numbers = Array.from({ length: 200 }, (_, index) => index + 1);
  const ownedNumbers = new Set(heldCards.flatMap((id) => (cardCatalog[id] ?? []).flat().filter((number): number is number => number !== null)));
  const completeGame = () => { localStorage.removeItem(sessionKey); setHeldCards([]); setMarkedNumbers(new Set()); setCountdown(20); setStartCount(3); setFinalizing(false); setScreen("selection"); };
  if (authError || !user) return <main className="game-shell"><section className="landing-content"><h1>90 BINGO</h1><p>{authError ?? "Telegram authentication እየተጠበቀ ነው..."}</p></section></main>;
  if (!cardsReady) return <main className="game-shell"><section className="landing-content"><h1>90 BINGO</h1><p>የጨዋታ ዳታ እየተጫነ ነው...</p></section></main>;
  if (screen === "game") return <GameScreen heldCards={heldCards} prizeAmount={prizeAmount} displayName={user.display_name} playerId={user.id} onBack={() => setScreen("selection")} onComplete={completeGame} />;
  if (screen === "landing") return <LandingScreen onStart={() => setScreen("selection")} />;
  if (showProfile) return <main className="game-shell profile-shell"><ProfilePanel user={user} onClose={() => setShowProfile(false)} /><nav className="bottom-nav"><button onClick={() => setShowProfile(false)}><Home /><span>Lobby</span></button><button onClick={() => setShowWallet(true)}><Wallet /><span>Wallet</span></button><button className="active-nav"><UserRound /><span>Profile</span></button></nav></main>;
  if (showWallet) return <main className="game-shell profile-shell"><section className="profile-panel" aria-label="Wallet"><button className="profile-close" onClick={() => setShowWallet(false)} aria-label="Close wallet"><ArrowLeft /></button><div className="profile-avatar"><Wallet size={42} /></div><h1>የእኔ Wallet</h1><p className="profile-subtitle">የባላንስ እና Deposit ሁኔታ</p><div className="profile-details"><div><span>የአሁኑ ባላንስ</span><b>{Number(user.balance).toFixed(2)} ብር</b></div><div><span>Deposit</span><b>በTelegram Bot ውስጥ</b></div><div><span>ካርድ ዋጋ</span><b>10 ብር</b></div></div></section><nav className="bottom-nav"><button onClick={() => setShowWallet(false)}><Home /><span>Lobby</span></button><button className="active-nav"><Wallet /><span>Wallet</span></button><button onClick={() => { setShowWallet(false); setShowProfile(true); }}><UserRound /><span>Profile</span></button></nav></main>;
  return <main className="game-shell">
    <div className="top-fixed">
      <section className="game-info"><div><div className="balance"><Wallet size={20} /> <b>{Number(user.balance).toFixed(2)} ብር</b></div><div className="selection-metric"><span>የእኔ ካርዶች</span><b>{heldCards.length}/2</b></div></div><div className="game-info-right"><div className="cart"><ShoppingCart size={21} /> <b>{heldCards.length}</b></div><div className="selection-metric prize-metric"><span>የፕራይዝ መጠን</span><b>{heldCards.length * 10 * 0.8} ብር</b></div></div></section>
      <div className="countdown" aria-live="polite"><span>ጨዋታ ይጀምራል</span><b>{countdown}</b><small>ሰከንድ</small></div><p className="instruction">የካርድ መለያ ቁጥር ይምረጡ</p>
    </div>
    <section className="number-grid" aria-label="Card identifiers">{numbers.map((number) => <button key={number} className={markedNumbers.has(number) ? "active" : ""} onClick={() => toggleNumberMark(number)}>{number}</button>)}</section>
    {heldCards.length > 0 && <section className="held-section"><h2>የተያዙ ካርዶች</h2><div className="cards">{[...heldCards].sort((a, b) => a - b).map((id) => <BingoCard key={id} id={id} selected highlighted={markedNumbers} onRelease={() => releaseCard(id)} />)}</div></section>}
    {finalizing && <div className="finalizing game-start-overlay" role="status"><strong className={startCount === 0 ? "started-text" : "start-number"}>{startCount === 0 ? "GAME STARTED" : startCount}</strong><span>የጨዋታ መጀመሪያ · {prizeAmount} ብር</span></div>}
    <nav className="bottom-nav"><button onClick={() => setScreen("landing")}><ArrowLeft /><span>Back</span></button><button onClick={() => setShowWallet(true)}><Wallet /><span>Wallet</span></button><button onClick={() => setShowProfile(true)}><UserRound /><span>Profile</span></button></nav>
  </main>;
}
