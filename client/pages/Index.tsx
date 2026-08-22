import { useState } from "react";
import { ArrowLeft, Bell, Home, MoreVertical, Star, Users, Wallet } from "lucide-react";

const calledNumbers = [6, 23, 39, 71, 76, 77, 82, 90];
const numbers = Array.from({ length: 90 }, (_, index) => index + 1);
const ticketOne = [1, 13, 20, 37, 44, 30, 47, 54, 61, 78, 7, 19, 26, 71, 87];
const ticketTwo = [46, 53, 60, 77, 81, 8, 18, 25, 70, 84, 28, 35, 42, 59, 66];

type TicketCardProps = {
  pink?: boolean;
  title: string;
  values: number[];
  selected: Set<number>;
};

function TicketCard({ pink = false, title, values, selected }: TicketCardProps) {
  return (
    <article className={`ticket-card ${pink ? "pink" : ""}`}>
      <header className="ticket-title">
        <span>✦ 90 BINGO</span>
        <b>#{title}</b>
      </header>
      <div className="ticket-grid">
        {values.map((number, index) => (
          <div key={`${title}-${index}`} className={`ticket-cell ${selected.has(number) ? "marked" : ""}`}>
            {number}
          </div>
        ))}
      </div>
    </article>
  );
}

export default function Index() {
  const [selected, setSelected] = useState<Set<number>>(() => new Set(calledNumbers));
  const [notice, setNotice] = useState("");
  const selectedNumbers = [...selected];
  const currentNumber = selectedNumbers[selectedNumbers.length - 1] ?? 39;

  const toggleNumber = (number: number) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(number)) next.delete(number);
      else next.add(number);
      return next;
    });
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <button className="icon-button" onClick={() => setNotice("ወደ መግቢያ ገጽ ተመልሰዋል።")} aria-label="Back">
          <ArrowLeft />
        </button>
        <h1 className="brand"><span>NEON</span> <strong>90</strong> <em>BINGO</em></h1>
        <div className="top-actions">
          <button onClick={() => setNotice("አዲስ ማሳወቂያ የለም።")} aria-label="Notifications"><Bell /></button>
          <button onClick={() => setNotice("ተጨማሪ አማራጮች በቅርቡ ይመጣሉ።")} aria-label="More options"><MoreVertical /></button>
        </div>
      </header>

      <section className="stats-row" aria-label="Game statistics">
        <div className="stat purple"><Users /><span><small>ተጫዋቾች</small><b>2/200</b></span></div>
        <div className="stat blue"><Wallet /><span><small>የገንዘብ መጠን</small><b>16 ብር</b></span></div>
        <div className="stat gold"><Star /><span><small>የሽልማት ፈንድ</small><b>8/90</b></span></div>
      </section>

      <section className="draw" aria-live="polite">
        <p>የአሁኑ ቁጥር</p>
        <div className="orb">{currentNumber}</div>
      </section>

      <section className="number-board" aria-label="Bingo numbers">
        {numbers.map((number) => (
          <button key={number} onClick={() => toggleNumber(number)} className={selected.has(number) ? "active" : ""} aria-pressed={selected.has(number)}>
            {number}
          </button>
        ))}
      </section>

      <section className="tickets" aria-label="Your bingo cards">
        <TicketCard title="37" values={ticketOne} selected={selected} />
        <TicketCard pink title="39" values={ticketTwo} selected={selected} />
      </section>

      {notice && <div className="notice" role="status">{notice}</div>}

      <nav className="bottom-nav" aria-label="Game navigation">
        <button onClick={() => setNotice("ወደ ቀድሞው ገጽ ተመልሰዋል።")}><ArrowLeft /><span>Back</span></button>
        <button className="home" onClick={() => setNotice("ወደ ዋናው ገጽ ተመልሰዋል።")} aria-label="Home"><Home /></button>
        <button className="lobby" onClick={() => setNotice("Lobby በቅርቡ ይከፈታል።")}><Users /><span>Lobby</span></button>
      </nav>
    </main>
  );
}
