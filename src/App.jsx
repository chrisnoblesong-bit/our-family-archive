
import React, { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { Heart, Users, BookOpen, CalendarDays, Plus, ArrowRight } from "lucide-react";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url, key) : null;

const MEMBERS = ["아빠", "엄마", "고결", "고은"];

const emptyData = () => ({
  people: Object.fromEntries(MEMBERS.map(name => [name, {
    goals: "", plan: "", promise: ""
  }])),
  family: { rules: "", wishes: "", avoid: "", together: "" },
  review: { proud: "", regret: "", next: "" }
});

function normalize(data) {
  const base = emptyData();
  if (!data) return base;
  MEMBERS.forEach(name => {
    base.people[name] = { ...base.people[name], ...(data.people?.[name] || {}) };
  });
  base.family = { ...base.family, ...(data.family || {}) };
  base.review = { ...base.review, ...(data.review || {}) };
  return base;
}

export default function App() {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [years, setYears] = useState([currentYear]);
  const [data, setData] = useState(emptyData);
  const [page, setPage] = useState("home");
  const [member, setMember] = useState("아빠");
  const [status, setStatus] = useState("연결 중");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!db) {
      setError("Vercel 환경 변수 설정을 확인해 주세요.");
      setLoading(false);
      return;
    }

    let active = true;

    async function load() {
      const { data: row, error } = await db
        .from("family_years")
        .select("data")
        .eq("year", year)
        .maybeSingle();

      if (!active) return;

      if (error) {
        setError(error.message);
        setStatus("불러오기 실패");
      } else {
        setData(normalize(row?.data));
        setError("");
        setStatus("불러오기 완료");
      }
      setLoading(false);
    }

    setLoading(true);
    load();

    return () => { active = false; };
  }, [year]);

  useEffect(() => {
    if (!db || loading || error) return;

    setStatus("저장 중");

    const timer = setTimeout(async () => {
      const { error: saveError } = await db
        .from("family_years")
        .upsert({
          year,
          data,
          updated_at: new Date().toISOString()
        }, { onConflict: "year" });

      if (saveError) {
        setError(saveError.message);
        setStatus("저장 실패");
      } else {
        setStatus("모든 변경사항 저장됨");
        setYears(old => [...new Set([...old, year])].sort());
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [data, year, loading, error]);

  useEffect(() => {
    if (!db) return;
    let active = true;

    async function loadYears() {
      const { data: rows } = await db
        .from("family_years")
        .select("year")
        .order("year");

      if (active && rows) {
        setYears([...new Set([...rows.map(row => row.year), currentYear])].sort());
      }
    }

    loadYears();
    const timer = setInterval(loadYears, 15000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [currentYear]);

  function updatePerson(field, value) {
    setData(old => ({
      ...old,
      people: {
        ...old.people,
        [member]: {
          ...old.people[member],
          [field]: value
        }
      }
    }));
  }

  function updateGroup(group, field, value) {
    setData(old => ({
      ...old,
      [group]: { ...old[group], [field]: value }
    }));
  }

  function Field({ title, description, value, onChange }) {
    return (
      <section className="field">
        <label>{title}</label>
        <p className="field-description">{description}</p>
        <textarea
          value={value || ""}
          onChange={e => onChange(e.target.value)}
          placeholder="이곳에 자유롭게 기록해 보세요."
        />
      </section>
    );
  }

  function addYear() {
    const next = Math.max(currentYear, ...years) + 1;
    setYears(old => [...new Set([...old, next])].sort());
    setYear(next);
    setPage("home");
  }

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#" onClick={e => {
          e.preventDefault();
          setPage("home");
        }}>
          <span className="brand-icon"><Heart size={16} /></span>
          OUR FAMILY ARCHIVE
        </a>

        <div className="year-select">
          <CalendarDays size={15} />
          <select value={year} onChange={e => setYear(Number(e.target.value))}>
            {years.map(y => <option key={y} value={y}>{y}년</option>)}
          </select>
        </div>
      </header>

      <main>
        <section className="hero">
          <p className="eyebrow">A LITTLE RECORD OF US · {year}</p>
          <h1>OUR FAMILY<br /><em>ARCHIVE.</em></h1>
          <p className="hero-subtitle">우리의 오늘을 기록하고, 함께 성장하는 시간</p>
          <div className="hero-bottom">
            <span>FAMILY · MEMORIES · PROMISES</span>
            <span className="save-status"><i className="status-dot" />{status}</span>
          </div>
        </section>

        <nav className="navigation">
          <button className={page === "home" ? "active" : ""} onClick={() => setPage("home")}>
            <BookOpen size={15} /> 처음으로
          </button>
          <button className={page === "personal" ? "active" : ""} onClick={() => setPage("personal")}>
            <Heart size={15} /> 개인 기록
          </button>
          <button className={page === "family" ? "active" : ""} onClick={() => setPage("family")}>
            <Users size={15} /> 가족 약속
          </button>
          <button className={page === "review" ? "active" : ""} onClick={() => setPage("review")}>
            <CalendarDays size={15} /> 연말 결산
          </button>
        </nav>

        {loading ? (
          <div className="loading">가족 기록을 불러오고 있어요.</div>
        ) : (
          <div className="content">
            {page === "home" && <>
              <div className="section-heading">
                <p className="eyebrow">OUR FOUR STORIES</p>
                <h2>{year}년, 우리 각자의 이야기</h2>
                <p>각자의 목표와 다짐을 기록하고 서로 응원해요.</p>
              </div>

              <div className="member-grid">
                {MEMBERS.map((name, i) => (
                  <button className="member-card" key={name} onClick={() => {
                    setMember(name);
                    setPage("personal");
                  }}>
                    <span className="member-number">0{i + 1} / MEMBER</span>
                    <span className="member-arrow">↗</span>
                    <span className="member-name">{name}</span>
                    <span className="member-caption">PERSONAL ARCHIVE</span>
                  </button>
                ))}
              </div>

              <button className="wide-card" onClick={() => setPage("family")}>
                <div>
                  <span className="eyebrow">OUR FAMILY, OUR PROMISE</span>
                  <h3>가족 공동 약속</h3>
                  <p>함께 지키고 싶은 규칙과 서로에게 바라는 점</p>
                </div>
                <ArrowRight />
              </button>

              <button className="wide-card review-card" onClick={() => setPage("review")}>
                <div>
                  <span className="eyebrow">LOOKING BACK</span>
                  <h3>연말 결산</h3>
                  <p>우리의 한 해를 돌아보고 다음 해를 준비해요.</p>
                </div>
                <ArrowRight />
              </button>

              <div className="quote">
                <span>“</span>
                <p>함께하는 시간 속에서<br />우리는 조금씩 자랍니다.</p>
                <small>TOGETHER, WE GROW.</small>
              </div>
            </>}

            {page === "personal" && <>
              <p className="eyebrow">PERSONAL ARCHIVE · {year}</p>
              <h2 className="page-title">나의 한 해 기록</h2>
              <p className="page-description">나만의 목표와 실천 계획, 다짐을 기록해요.</p>

              <div className="member-tabs">
                {MEMBERS.map(name => (
                  <button key={name} className={member === name ? "selected" : ""}
                    onClick={() => setMember(name)}>{name}</button>
                ))}
              </div>

              <div className="editor-heading">
                <span>THIS IS MY YEAR</span>
                <h3>{member}의 {year}년</h3>
              </div>

              <Field title="01. 올해의 목표" description="올해 꼭 이루고 싶은 일은 무엇인가요?"
                value={data.people[member].goals} onChange={v => updatePerson("goals", v)} />
              <Field title="02. 실천 계획" description="목표를 이루기 위해 어떤 일을 실천할까요?"
                value={data.people[member].plan} onChange={v => updatePerson("plan", v)} />
              <Field title="03. 나 자신과의 다짐" description="올해의 나에게 해주고 싶은 약속"
                value={data.people[member].promise} onChange={v => updatePerson("promise", v)} />
            </>}

            {page === "family" && <>
              <p className="eyebrow">OUR FAMILY · {year}</p>
              <h2 className="page-title">가족 공동 약속</h2>
              <p className="page-description">서로를 존중하고 더 좋은 가족이 되기 위해 함께 정해요.</p>

              <Field title="01. 우리 가족의 공통 규칙" description="가족 모두가 함께 지키기로 한 약속"
                value={data.family.rules} onChange={v => updateGroup("family", "rules", v)} />
              <Field title="02. 서로에게 바라는 점" description="가족에게 부탁하고 싶은 점이나 고마운 점"
                value={data.family.wishes} onChange={v => updateGroup("family", "wishes", v)} />
              <Field title="03. 하지 않았으면 하는 행동" description="서로를 위해 줄이거나 피하고 싶은 행동"
                value={data.family.avoid} onChange={v => updateGroup("family", "avoid", v)} />
              <Field title="04. 함께하고 싶은 일과 시간" description="가족이 함께 경험하고 싶은 것"
                value={data.family.together} onChange={v => updateGroup("family", "together", v)} />
            </>}

            {page === "review" && <>
              <p className="eyebrow">YEAR-END REVIEW · {year}</p>
              <h2 className="page-title">우리의 한 해 돌아보기</h2>
              <p className="page-description">잘한 일도 아쉬운 일도 기록하고, 다음 해로 이어가요.</p>

              <Field title="01. 잘한 일과 잘 지킨 약속" description="올해 우리가 자랑스러웠던 순간"
                value={data.review.proud} onChange={v => updateGroup("review", "proud", v)} />
              <Field title="02. 아쉬웠던 점" description="다음에는 조금 다르게 해보고 싶은 점"
                value={data.review.regret} onChange={v => updateGroup("review", "regret", v)} />
              <Field title="03. 내년으로 이어갈 약속" description="계속 지키고 싶은 것, 새롭게 시작할 것"
                value={data.review.next} onChange={v => updateGroup("review", "next", v)} />
            </>}
          </div>
        )}

        <section className="year-section">
          <div>
            <span className="eyebrow">OUR YEARS</span>
            <h3>시간이 쌓이는 가족 기록</h3>
            <p>연도를 선택해 지난 기록을 다시 볼 수 있어요.</p>
          </div>
          <div className="year-list">
            {years.map(y => (
              <button key={y} className={y === year ? "current-year" : ""}
                onClick={() => { setYear(y); setPage("home"); }}>{y}</button>
            ))}
            <button className="add-year" onClick={addYear}><Plus size={13} /> 새 연도</button>
          </div>
        </section>

        {error && <p className="page-description">연결 안내: {error}</p>}
      </main>

      <footer>
        <div className="footer-logo">OUR FAMILY ARCHIVE</div>
        <p>Together, We Grow.</p>
        <small>MADE WITH LOVE · {year}</small>
      </footer>

      <div className="bottom-status">
        <i className="status-dot" />{status}
        <span className="bottom-year">{year} FAMILY RECORD</span>
      </div>
    </div>
  );
}
