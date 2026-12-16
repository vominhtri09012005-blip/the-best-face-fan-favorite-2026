import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Crown, Sparkles, Vote, RefreshCw, ShieldCheck, Globe2 } from "lucide-react";
import { isSupabaseConfigured, supabase } from "./supabase";

const FALLBACK = [
  {
    id: "nepal-placeholder",
    country: "NEPAL",
    contestant_name: "Kashis Subba",
    photo_url: "https://wfatprnfdzsjgogtsiaj.supabase.co/storage/v1/object/public/contestant-photos/NEPAL.png",
    total_votes: 0
  },
  {
    id: "tanzania-placeholder",
    country: "TANZANIA",
    contestant_name: "Prisca Lyimo",
    photo_url: "https://wfatprnfdzsjgogtsiaj.supabase.co/storage/v1/object/public/contestant-photos/TANZANIA.png",
    total_votes: 0
  }
];

function getDeviceId() {
  const storageKey = "tbf_fan_favorite_device_id";
  try {
    let id = localStorage.getItem(storageKey);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(storageKey, id);
    }
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export default function App() {
  const [contestants, setContestants] = useState(FALLBACK);
  const [loading, setLoading] = useState(true);
  const [votingId, setVotingId] = useState(null);
  const [notice, setNotice] = useState("");
  const [remaining, setRemaining] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const sorted = useMemo(
    () => [...contestants].sort((a, b) => Number(b.total_votes || 0) - Number(a.total_votes || 0)),
    [contestants]
  );

  const loadLeaderboard = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("leaderboard")
      .select("id,country,contestant_name,photo_url,total_votes")
      .order("total_votes", { ascending: false });
    if (error) {
      setNotice(`Không tải được bảng xếp hạng: ${error.message}`);
    } else {
      setContestants(data || []);
      setLastUpdated(new Date());
      setNotice("");
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadLeaderboard(); }, [loadLeaderboard]);

  async function castVote(contestant) {
    if (!isSupabaseConfigured) {
      setNotice("Website chưa được kết nối Supabase. Hãy cấu hình file môi trường trước.");
      return;
    }
    if (!contestant.id || String(contestant.id).includes("placeholder")) {
      setNotice("Chưa tải được mã thí sinh từ Supabase. Vui lòng tải lại trang.");
      return;
    }
    setVotingId(contestant.id);
    setNotice("");
    try {
      const { data, error } = await supabase.rpc("cast_vote", {
        p_contestant_id: contestant.id,
        p_device_id: getDeviceId()
      });
      if (error) throw error;
      const result = typeof data === "string" ? JSON.parse(data) : data;
      setRemaining(Number.isFinite(result?.votes_remaining) ? result.votes_remaining : null);
      setNotice(`Bình chọn thành công! Bạn đã dùng ${result?.votes_used ?? "?"} lượt hôm nay.`);
      await loadLeaderboard();
    } catch (err) {
      const message = String(err?.message || "Đã xảy ra lỗi.");
      setNotice(message.includes("Daily voting limit reached")
        ? "Bạn đã sử dụng hết 5 lượt bình chọn hôm nay. Hạn mức sẽ làm mới lúc 00:00 theo giờ Việt Nam."
        : `Chưa gửi được bình chọn: ${message}`);
    } finally {
      setVotingId(null);
    }
  }

  return (
    <main className="site-shell">
      <div className="stars stars-one" /><div className="stars stars-two" />
      <header className="topbar">
        <a className="brand" href="#top"><span className="brand-mark"><Crown size={19}/></span><span>THE BEST FACE</span></a>
        <span className="edition">FAN FAVORITE · 2026</span>
      </header>

      <section className="hero" id="top">
        <div className="eyebrow"><Sparkles size={14}/> THE GLOBAL FAN VOTE</div>
        <h1>THE BEST FACE</h1>
        <div className="hero-subtitle"><span /> FAN FAVORITE <b>2026</b> <span /></div>
        <p className="intro">Every vote tells a story. Choose the contestant who has captured your heart.</p>
        <div className="hero-orbit"><div className="orbit-core"><Crown size={30}/></div></div>
      </section>

      <section className="contest-section">
        <div className="section-heading">
          <div><span className="section-kicker">MEET THE CONTESTANTS</span><h2>Your favorite. Your vote.</h2></div>
          <button className="refresh-button" onClick={loadLeaderboard} disabled={loading} aria-label="Refresh leaderboard">
            <RefreshCw size={16} className={loading ? "spin" : ""}/> Refresh
          </button>
        </div>

        {!isSupabaseConfigured && (
          <div className="setup-alert"><ShieldCheck size={18}/><span>Chế độ xem trước: cần kết nối Supabase để tải số phiếu thật và gửi bình chọn.</span></div>
        )}

        <div className="contestant-grid">
          {sorted.map((person, index) => (
            <article className="contestant-card" key={person.id || person.country}>
              <div className="card-topline"><span>{String(index + 1).padStart(2, "0")} / CONTESTANT</span><span className="country-tag"><Globe2 size={12}/>{person.country}</span></div>
              <div className="portrait-wrap">
                <div className="portrait-halo"/>
                <img className="portrait" src={person.photo_url} alt={`${person.contestant_name} – ${person.country}`} onError={(e) => { e.currentTarget.style.opacity = "0.12"; }} />
                {index === 0 && Number(person.total_votes || 0) > 0 && <span className="leader-ribbon"><Crown size={12}/> LEADING</span>}
              </div>
              <div className="contestant-info">
                <div className="country-name">{person.country}</div>
                <h3>{person.contestant_name}</h3>
                <div className="vote-count"><strong>{Number(person.total_votes || 0).toLocaleString("en-US")}</strong><span>VOTES</span></div>
                <button className="vote-button" onClick={() => castVote(person)} disabled={votingId !== null || !isSupabaseConfigured}>
                  <Vote size={17}/>{votingId === person.id ? "SUBMITTING..." : "VOTE NOW"}
                </button>
              </div>
            </article>
          ))}
        </div>

        {notice && <div className="notice" role="status">{notice}</div>}
        {remaining !== null && <p className="remaining">Your remaining votes today: <strong>{remaining} / 5</strong></p>}
        <div className="vote-note">Up to 5 votes per device per day · Daily reset at 00:00 Vietnam time (UTC+7)</div>
      </section>

      <section className="leaderboard-section">
        <div className="section-kicker">THE PEOPLE'S CHOICE</div>
        <h2>Fan leaderboard</h2>
        <div className="leaderboard">
          {sorted.map((person, index) => (
            <div className="leader-row" key={person.id || person.country}>
              <span className="rank">{String(index + 1).padStart(2, "0")}</span>
              <span className="leader-country">{person.country}</span>
              <span className="leader-person">{person.contestant_name}</span>
              <strong>{Number(person.total_votes || 0).toLocaleString("en-US")}</strong>
            </div>
          ))}
          {sorted.length === 0 && !loading && <p className="empty-state">Chưa có thí sinh đang hoạt động.</p>}
        </div>
        <div className="updated">{loading ? "Updating results…" : lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : "Preview data"}</div>
      </section>

      <footer className="footer">
        <div className="footer-line"/>
        <div className="footer-brand"><Crown size={16}/> THE BEST FACE · 2026</div>
        <p>Celebrate confidence. Celebrate individuality.</p>
        <small>Fan Favorite voting experience</small>
      </footer>
    </main>
  );
}
