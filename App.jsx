import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Crown, Sparkles, Vote, RefreshCw, ShieldCheck, Globe2
} from "lucide-react";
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

const TIME_ZONE = "Asia/Ho_Chi_Minh";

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

function formatDate(date) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(date);
}

function getCountdown(milliseconds) {
  const total = Math.max(0, Math.floor(milliseconds / 1000));

  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;

  return { days, hours, minutes, seconds };
}

export default function App() {
  const [contestants, setContestants] = useState(FALLBACK);
  const [loading, setLoading] = useState(true);
  const [votingId, setVotingId] = useState(null);
  const [notice, setNotice] = useState("");
  const [remaining, setRemaining] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  // Voting schedule
  const [schedule, setSchedule] = useState(null);
  const [scheduleError, setScheduleError] = useState("");
  const [now, setNow] = useState(Date.now());

  const sorted = useMemo(
    () => [...contestants].sort(
      (a, b) => Number(b.total_votes || 0) - Number(a.total_votes || 0)
    ),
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
    }

    setLoading(false);
  }, []);

  const loadVotingSchedule = useCallback(async () => {
    if (!isSupabaseConfigured) return;
const { data, error } = await supabase
      .from("voting_settings")
      .select("start_at,end_at")
      .eq("id", true)
      .maybeSingle();

    if (error) {
      setScheduleError(error.message);
      setSchedule(null);
      return;
    }

    if (!data || !data.start_at || !data.end_at) {
      setScheduleError("Chưa tìm thấy lịch bình chọn.");
      setSchedule(null);
      return;
    }

    const start = new Date(data.start_at);
    const end = new Date(data.end_at);

    if (
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      end <= start
    ) {
      setScheduleError("Lịch bình chọn không hợp lệ.");
      setSchedule(null);
      return;
    }

    setSchedule({
      startAt: start,
      endAt: end
    });
    setScheduleError("");
  }, []);

  useEffect(() => {
    loadLeaderboard();
    loadVotingSchedule();

    const clock = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    // Refresh schedule periodically
    const scheduleRefresh = setInterval(() => {
      loadVotingSchedule();
    }, 60000);

    return () => {
      clearInterval(clock);
      clearInterval(scheduleRefresh);
    };
  }, [loadLeaderboard, loadVotingSchedule]);

  const votingStatus = useMemo(() => {
    if (!schedule) return "loading";

    if (now < schedule.startAt.getTime()) return "upcoming";

    if (now >= schedule.endAt.getTime()) return "ended";

    return "active";
  }, [schedule, now]);

  const countdownTarget = useMemo(() => {
    if (!schedule) return null;

    if (votingStatus === "upcoming") return schedule.startAt;

    if (votingStatus === "active") return schedule.endAt;

    return null;
  }, [schedule, votingStatus]);

  const countdown = countdownTarget
    ? getCountdown(countdownTarget.getTime() - now)
    : null;

  async function castVote(contestant) {
    if (!isSupabaseConfigured) {
      setNotice("Website chưa được kết nối Supabase.");
      return;
    }

    if (votingStatus !== "active") {
      setNotice("Hiện tại chưa thể bình chọn.");
      return;
    }

    if (!contestant.id || String(contestant.id).includes("placeholder")) {
      setNotice("Chưa tải được mã thí sinh. Vui lòng tải lại trang.");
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

      setRemaining(
        Number.isFinite(result?.votes_remaining)
          ? result.votes_remaining
          : null
      );

      setNotice(
        `Bình chọn thành công! Bạn đã dùng ${result?.votes_used ?? "?"} lượt hôm nay.`
      );

      await loadLeaderboard();
    } catch (err) {
      const message = String(err?.message || "Đã xảy ra lỗi.");
if (message.includes("Daily voting limit reached")) {
        setNotice("Bạn đã sử dụng hết 5 lượt bình chọn hôm nay. Hạn mức làm mới lúc 00:00 giờ Việt Nam.");
      } else if (message.includes("Voting has not started yet")) {
        setNotice("Bình chọn chưa bắt đầu.");
        await loadVotingSchedule();
      } else if (message.includes("Voting has ended")) {
        setNotice("Cuộc bình chọn đã kết thúc.");
        await loadVotingSchedule();
      } else {
        setNotice(`Chưa gửi được bình chọn: ${message}`);
      }
    } finally {
      setVotingId(null);
    }
  }

  const refreshAll = () => {
    loadLeaderboard();
    loadVotingSchedule();
  };

  return (
    <main className="site-shell">
      <div className="stars stars-one" />
      <div className="stars stars-two" />

      <header className="topbar">
        <a className="brand" href="#top">
          <span className="brand-mark"><Crown size={19} /></span>
          <span>THE BEST FACE</span>
        </a>
        <span className="edition">FAN FAVORITE · 2026</span>
      </header>

      <section className="hero" id="top">
        <div className="eyebrow">
          <Sparkles size={14} /> THE GLOBAL FAN VOTE
        </div>

        <h1>THE BEST FACE</h1>

        <div className="hero-subtitle">
          <span /> FAN FAVORITE <b>2026</b> <span />
        </div>

        <p className="intro">
          Every vote tells a story. Choose the contestant who has captured your heart.
        </p>

        <div className="hero-orbit">
          <div className="orbit-core"><Crown size={30} /></div>
        </div>
      </section>

      {/* VOTING COUNTDOWN */}
      <section className="contest-section">
        <div className="section-heading">
          <div>
            <span className="section-kicker">VOTING SCHEDULE</span>
            <h2>Voting countdown</h2>
          </div>

          <button
            className="refresh-button"
            onClick={refreshAll}
            disabled={loading}
          >
            <RefreshCw size={16} className={loading ? "spin" : ""} />
            Refresh
          </button>
        </div>

        <div className="notice">
          {votingStatus === "loading" && "Đang tải lịch bình chọn..."}

          {votingStatus === "upcoming" &&
            "Bình chọn chưa bắt đầu. Hãy quay lại đúng thời gian nhé!"}

          {votingStatus === "active" &&
            "BÌNH CHỌN ĐANG DIỄN RA! Hãy bình chọn cho thí sinh yêu thích của bạn."}

          {votingStatus === "ended" &&
            "CUỘC BÌNH CHỌN ĐÃ KẾT THÚC. Cảm ơn mọi người đã tham gia!"}
        </div>

        {scheduleError && (
          <div className="setup-alert">
            Không đọc được lịch bình chọn: {scheduleError}
          </div>
        )}

        {schedule && (
          <>
            <div className="vote-note">
BẮT ĐẦU: {formatDate(schedule.startAt)} (GMT+7)
            </div>

            <div className="vote-note">
              KẾT THÚC: {formatDate(schedule.endAt)} (GMT+7)
            </div>
          </>
        )}

        {countdown && (
          <>
            <h2>
              {votingStatus === "upcoming"
                ? "Voting starts in"
                : "Voting ends in"}
            </h2>

            <div className="countdown-grid">
              {[
                ["days", "DAYS"],
                ["hours", "HOURS"],
                ["minutes", "MINUTES"],
                ["seconds", "SECONDS"]
              ].map(([key, label]) => (
                <div className="countdown-item" key={key}>
                  <strong>
                    {String(countdown[key]).padStart(2, "0")}
                  </strong>
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </>
        )}

        {votingStatus === "ended" && (
          <h2>THANK YOU FOR VOTING!</h2>
        )}
      </section>

      <section className="contest-section">
        <div className="section-heading">
          <div>
            <span className="section-kicker">MEET THE CONTESTANTS</span>
            <h2
