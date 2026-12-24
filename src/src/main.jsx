

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  BookOpen, CalendarDays, Heart, House, Plus,
  Save, Users, ChevronDown, RefreshCw
} from "lucide-react";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const supabase =
  SUPABASE_URL && SUPABASE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_KEY)
    : null;

const members = [
  { id: "dad", name: "아빠", symbol: "01" },
  { id: "mom", name: "엄마", symbol: "02" },
  { id: "gyeol", name: "고결", symbol: "03" },
  { id: "eun", name: "고은", symbol: "04" }
];

const emptyMember = {
  goals: "",
  plans: "",
  promise: ""
};

const emptyData = () => ({
  members: {
    dad: { ...emptyMember },
    mom: { ...emptyMember },
    gyeol: { ...emptyMember },
    eun: { ...emptyMember }
  },
  family: {
    rules: "",
    wishes: "",
    avoid: "",
    together: ""
  },
  review: {
    good: "",
    regret: "",
    next: ""
  }
});

function App() {
  const [year, setYear] = useState(2027);
  const [years, setYears] = useState([2027]);
  const [data, setData] = useState(emptyData);
  const [page, setPage] = useState("home");
  const [member, setMember] = useState("dad");
  const [status, setStatus] = useState("불러오는 중...");
  const [loaded, setLoaded] = useState(false);
  const [addingYear, setAddingYear] = useState(false);
  const saveTimer = useRef(null);
  const lastLocalEdit = useRef(0);

  const loadYear = useCallback(async (selectedYear) => {
    setLoaded(false);
    setStatus("기록을 불러오는 중...");

    if (!supabase) {
      try {
        const stored = localStorage.getItem(`family-${selectedYear}`);
        setData(stored ? JSON.parse(stored) : emptyData());
      } catch {
        setData(emptyData());
      }
      setStatus("이 기기에 저장 중");
      setLoaded(true);
      return;
    }

    const { data: result, error } = await supabase
      .from("family_years")
      .select("data")
      .eq("year", selectedYear)
      .maybeSingle();

    if (error) {
      setStatus("불러오기 실패");
      setData(emptyData());
    } else {
      setData(result?.data || emptyData());
      setStatus("저장됨");
    }

    setLoaded(true);
  }, []);

  useEffect(() => {
    loadYear(year);
  }, [year, loadYear]);

  useEffect(() => {
    if (!supabase) return;

    let active = true;

    const loadYears = async () => {
      const { data: rows } = await supabase
        .from("family_years")
        .select("year")
        .order("year", { ascending: true });

      if (active && rows?.length) {
        setYears([...new Set([2027, ...rows.map((r) => r.year)])].sort());
      }
    };

    loadYears();

    return () => {
      active = false;
    };
  }, []);

  const saveData = useCallback(async (newData) => {
    localStorage.setItem(`family-${year}`, JSON.stringify(newData));

    if (!supabase) {
      setStatus("이 기기에 저장됨");
      return;
    }

    setStatus("저장 중...");

    const { error } = await supabase
      .from("family_years")
      .upsert(
        {
          year,
          data: newData,
          updated_at: new Date().toISOString()
        },
        { onConflict: "year" }
      );

    setStatus(error ? "저장 실패" : "저장됨");
  }, [year]);

  const updateData = (section, key, value) => {
    const next = {
      ...data,
      [section]: {
        ...data[section],
        [key]: value
      }
    };

    lastLocalEdit.current = Date.now();
    setData(next);

    if (saveTimer.current) clearTimeout(saveTimer.current);

    saveTimer.current = setTimeout(() => {
      saveData(next);
    }, 700);
  };

  useEffect(() => {
    if (!supabase || !loaded) return;

    const interval = setInterval(async () => {
      if (Date.now() - lastLocalEdit.current < 5000) return;

      const { data: result, error } = await supabase
        .from("family_years")
        .select("data")
        .eq("year", year)
        .maybeSingle();

      if (!error && result?.data) {
        setData(result.data);
        setStatus("최신 기록 확인됨");
      }
    }, 12000);

    return () => clearInterval(interval);
  }, [year, loaded]);

  const addYear = async () => {
    const nextYear = Math.max(...years) + 1;

    if (!window.confirm(`${nextYear}년 가족 기록을 새로 만들까요?`)) {
      return;
    }

    const newData = emptyData();

    if (supabase) {
      const { error } = await supabase
        .from("family_years")
        .upsert(
          {
            year: nextYear,
            data: newData,
            updated_at: new Date().toISOString()
          },
          { onConflict: "year" }
        );

      if (error) {
        alert("연도를 추가하지 못했어요. 연결 상태를 확인해 주세요.");
        return;
      }
    }

    localStorage.setItem(`family-${nextYear}`, JSON.stringify(newData));
    setYears((prev) => [...prev, nextYear].sort());
    setYear(nextYear);
    setPage("home");
    setAddingYear(false);
  };

  const currentMember =
    members.find((item) => item.id === member) || members[0];

  const Field = ({ label, description, value, onChange, placeholder }) => (
    <div className="field">
      <label>{label}</label>
      {description && <p className="field-description">{description}</p>}
      <textarea
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder || "여기에 자유롭게 기록해 보세요."}
        rows={5}
      />
    </div>
  );

  return (
    <div className="app">
      <header className="topbar">
        <a className="brand" href="#" onClick={() => setPage("home")}>
          <span className="brand-icon"><BookOpen size={19} /></span>
          <span>OUR FAMILY ARCHIVE</span>
        </a>
        <div className="year-select">
          <CalendarDays size={16} />
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}년</option>
            ))}
          </select>
          <ChevronDown size={14} />
        </div>
      </header>

      <main>
        <section className="hero">
          <p className="eyebrow">A PLACE TO GROW TOGETHER</p>
          <h1>OUR FAMILY<br /><em>ARCHIVE.</em></h1>
          <p className="hero-subtitle">Together, We Grow.</p>
          <div className="hero-bottom">
            <span>{year} FAMILY RECORD</span>
            <span className="save-status">
              <span className="status-dot" />
              {status}
            </span>
          </div>
        </section>

        <nav className="navigation">
          <button
            className={page === "home" ? "active" : ""}
            onClick={() => setPage("home")}
          >
            <House size={17} /> 홈
          </button>
          <button
            className={page === "personal" ? "active" : ""}
            onClick={() => setPage("personal")}
          >
            <BookOpen size={17} /> 개인 기록
          </button>
          <button
            className={page === "family" ? "active" : ""}
            onClick={() => setPage("family")}
          >
            <Users size={17} /> 가족 약속
          </button>
          <button
            className={page === "review" ? "active" : ""}
            onClick={() => setPage("review")}
          >
            <Heart size={17} /> 연말 결산
          </button>
        </nav>

        {!loaded ? (
          <div className="loading">
            <RefreshCw className="spin" size={23} />
            <p>가족의 기록을 불러오고 있어요.</p>
          </div>
        ) : (
          <>
            {page === "home" && (
              <section className="content">
                <div className="section-heading">
                  <p className="eyebrow">WELCOME HOME</p>
                  <h2>우리 가족의<br />새로운 한 해</h2>
                  <p>작은 목표와 약속들이 모여<br />우리 가족만의 이야기가 됩니다.</p>
                </div>

                <div className="member-grid">
                  {members.map((person) => (
                    <button
                      className="member-card"
                      key={person.id}
                      onClick={() => {
                        setMember(person.id);
                        setPage("personal");
                      }}
                    >
                      <span className="member-number">{person.symbol}</span>
                      <span className="member-name">{person.name}</span>
                      <span className="member-arrow">↗</span>
                      <span className="member-caption">MY RECORD</span>
                    </button>
                  ))}
                </div>

                <button className="wide-card" onClick={() => setPage("family")}>
                  <div>
                    <span className="eyebrow">OUR PROMISE</span>
                    <h3>가족 공동 약속</h3>
                    <p>함께 지키고 싶은 것들을 기록해요.</p>
                  </div>
                  <Heart size={25} />
                </button>

                <button className="wide-card review-card" onClick={() => setPage("review")}>
                  <div>
                    <span className="eyebrow">LOOKING BACK</span>
                    <h3>연말 결산</h3>
                    <p>한 해를 돌아보고 다음 해를 준비해요.</p>
                  </div>
                  <CalendarDays size={25} />
                </button>

                <div className="quote">
                  <span>“</span>
                  <p>함께하는 시간이<br />우리의 가장 소중한 기록입니다.</p>
                  <small>OUR FAMILY, OUR STORY</small>
                </div>
              </section>
            )}

            {page === "personal" && (
              <section className="content">
                <p className="eyebrow">PERSONAL ARCHIVE / {year}</p>
                <h2 className="page-title">나의 한 해</h2>
                <p className="page-description">
                  나만의 목표와 다짐을 솔직하게 적어보세요.
                </p>

                <div className="member-tabs">
                  {members.map((person) => (
                    <button
                      key={person.id}
                      className={member === person.id ? "selected" : ""}
                      onClick={() => setMember(person.id)}
                    >
                      {person.name}
                    </button>
                  ))}
                </div>

                <div className="editor-heading">
                  <span>{currentMember.symbol} / PERSONAL</span>
                  <h3>{currentMember.name}의 기록</h3>
                </div>

                <Field
                  label="01. 올해의 목표"
                  description="올해 꼭 이루고 싶은 목표는 무엇인가요?"
                  value={data.members[member]?.goals}
                  onChange={(v) => {
                    const next = {
                      ...data,
                      members: {
                        ...data.members,
                        [member]: {
                          ...emptyMember,
                          ...data.members[member],
                          goals: v
                        }
                      }
                    };
                    setData(next);
                    lastLocalEdit.current = Date.now();
                    if (saveTimer.current) clearTimeout(saveTimer.current);
                    saveTimer.current = setTimeout(() => saveData(next), 700);
                  }}
                  placeholder="나의 목표를 적어보세요."
                />

                <Field
                  label="02. 실천 계획"
                  description="목표를 이루기 위해 어떤 일을 실천할까요?"
                  value={data.members[member]?.plans}
                  onChange={(v) => {
                    const next = {
                      ...data,
                      members: {
                        ...data.members,
                        [member]: {
                          ...emptyMember,
                          ...data.members[member],
                          plans: v
                        }
                      }
                    };
                    setData(next);
                    lastLocalEdit.current = Date.now();
                    if (saveTimer.current) clearTimeout(saveTimer.current);
                    saveTimer.current = setTimeout(() => saveData(next), 700);
                  }}
                  placeholder="작은 실천부터 적어보세요."
                />

                <Field
                  label="03. 나의 다짐"
                  description="올해의 나에게 하고 싶은 약속."
                  value={data.members[member]?.promise}
                  onChange={(v) => {
                    const next = {
                      ...data,
                      members: {
                        ...data.members,
                        [member]: {
                          ...emptyMember,
                          ...data.members[member],
                          promise: v
                        }
                      }
                    };
                    setData(next);
                    lastLocalEdit.current = Date.now();
                    if (saveTimer.current) clearTimeout(saveTimer.current);
                    saveTimer.current = setTimeout(() => saveData(next), 700);
                  }}
                  placeholder="나 자신에게 하고 싶은 말을 적어보세요."
                />
              </section>
            )}

            {page === "family" && (
              <section className="content">
                <p className="eyebrow">OUR FAMILY / {year}</p>
                <h2 className="page-title">우리의 약속</h2>
                <p className="page-description">
                  서로를 존중하고 함께 성장하기 위한 약속입니다.
                </p>

                <Field
                  label="01. 가족 공통 규칙"
                  description="우리 가족이 함께 지키기로 한 규칙"
                  value={data.family.rules}
                  onChange={(v) => updateData("family", "rules", v)}
                />
                <Field
                  label="02. 서로에게 바라는 점"
                  description="가족에게 바라는 점과 고마운 마음"
                  value={data.family.wishes}
                  onChange={(v) => updateData("family", "wishes", v)}
                />
                <Field
                  label="03. 하지 않았으면 하는 행동"
                  description="서로를 위해 함께 노력할 부분"
                  value={data.family.avoid}
                  onChange={(v) => updateData("family", "avoid", v)}
                />
                <Field
                  label="04. 함께할 일과 시간"
                  description="가족이 함께하고 싶은 활동과 시간"
                  value={data.family.together}
                  onChange={(v) => updateData("family", "together", v)}
                />
              </section>
            )}

            {page === "review" && (
              <section className="content">
                <p className="eyebrow">YEAR END / {year}</p>
                <h2 className="page-title">한 해의 기록</h2>
                <p className="page-description">
                  지나온 시간을 돌아보고 새로운 시작을 준비해요.
                </p>

                <Field
                  label="01. 잘한 일과 잘 지킨 약속"
                  description="올해 우리가 잘해낸 일은 무엇인가요?"
                  value={data.review.good}
                  onChange={(v) => updateData("review", "good", v)}
                />
                <Field
                  label="02. 아쉬웠던 점"
                  description="다음에는 더 잘하고 싶은 부분"
                  value={data.review.regret}
                  onChange={(v) => updateData("review", "regret", v)}
                />
                <Field
                  label="03. 내년으로 이어갈 약속"
                  description="새로운 해에도 계속 지켜가고 싶은 것"
                  value={data.review.next}
                  onChange={(v) => updateData("review", "next", v)}
                />
              </section>
            )}
          </>
        )}

        <section className="year-section">
          <div>
            <span className="eyebrow">OUR TIMELINE</span>
            <h3>가족의 시간</h3>
            <p>해마다 새로운 기록을 쌓아가요.</p>
          </div>
          <div className="year-list">
            {years.map((y) => (
              <button
                key={y}
                className={year === y ? "current-year" : ""}
                onClick={() => {
                  setYear(y);
                  setPage("home");
                }}
              >
                {y}
              </button>
            ))}
            <button className="add-year" onClick={addYear}>
              <Plus size={16} /> 연도 추가
            </button>
          </div>
        </section>
      </main>

      <footer>
        <div className="footer-logo">OUR FAMILY ARCHIVE.</div>
        <p>Together, We Grow.</p>
        <small>MADE WITH LOVE · {year}</small>
      </footer>

      <div className="bottom-status">
        <span className="status-dot" />
        {status}
        <span className="bottom-year">{year} ARCHIVE</span>
      </div>
    </div>
  );
}

export default App;
