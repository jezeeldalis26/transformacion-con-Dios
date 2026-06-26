import { useEffect, useMemo, useState } from "react";
import { DAILY_TIMES, GOALS, PLANS, SPIRITUAL_STATES } from "./data/plans";
import { fetchVerseText } from "./services/bibleApi";

const STORAGE_KEY = "tcd_app_state_v1";

const emptyState = {
  isOnboarded: false,
  profile: {
    name: "",
    goal: "",
    spiritualState: "",
    dailyTime: ""
  },
  activePlanId: null,
  currentDay: 1,
  streak: 0,
  bestStreak: 0,
  lastVisitDate: null,
  journal: {},
  completedTasks: [],
  completedDays: [],
  startedAt: null
};

function getTodayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function isPreviousDay(previousKey, currentKey) {
  if (!previousKey) return false;
  const previous = new Date(`${previousKey}T12:00:00`);
  const current = new Date(`${currentKey}T12:00:00`);
  const diff = current.getTime() - previous.getTime();
  return diff > 0 && diff <= 36 * 60 * 60 * 1000;
}

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return emptyState;
    return { ...emptyState, ...JSON.parse(saved) };
  } catch (error) {
    console.warn("No se pudo leer el estado local de TCD:", error);
    return emptyState;
  }
}

function saveState(nextState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
}

function uniquePush(list, value) {
  return list.includes(value) ? list : [...list, value];
}

function getDayKey(planId, day) {
  return `${planId}_day_${day}`;
}

export default function App() {
  const [state, setState] = useState(loadState);
  const [screen, setScreen] = useState(state.isOnboarded ? "home" : "onboarding");

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    if (!state.isOnboarded) return;

    const today = getTodayKey();
    setState((previous) => {
      if (!previous.isOnboarded || previous.lastVisitDate === today) return previous;

      const nextStreak = isPreviousDay(previous.lastVisitDate, today)
        ? Math.max(1, previous.streak + 1)
        : 1;

      return {
        ...previous,
        lastVisitDate: today,
        streak: nextStreak,
        bestStreak: Math.max(previous.bestStreak || 0, nextStreak)
      };
    });
  }, [state.isOnboarded]);

  const activePlan = useMemo(
    () => PLANS.find((plan) => plan.id === state.activePlanId) || null,
    [state.activePlanId]
  );

  function navigate(nextScreen) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setScreen(nextScreen);
  }

  function completeOnboarding(profile) {
    const today = getTodayKey();
    setState((previous) => ({
      ...previous,
      isOnboarded: true,
      profile,
      streak: 1,
      bestStreak: Math.max(previous.bestStreak || 0, 1),
      lastVisitDate: today,
      startedAt: today
    }));
    navigate("catalog");
  }

  function startPlan(planId) {
    const dayPrefix = `${planId}_day_`;
    setState((previous) => ({
      ...previous,
      activePlanId: planId,
      currentDay: 1,
      completedDays:
        previous.activePlanId === planId
          ? previous.completedDays.filter((key) => !key.startsWith(dayPrefix))
          : previous.completedDays,
      completedTasks:
        previous.activePlanId === planId
          ? previous.completedTasks.filter((key) => !key.startsWith(dayPrefix))
          : previous.completedTasks
    }));
    navigate("home");
  }

  function finishDay({ journalEntries, taskDone }) {
    if (!activePlan) return;
    const dayKey = getDayKey(activePlan.id, state.currentDay);

    setState((previous) => ({
      ...previous,
      journal: { ...previous.journal, ...journalEntries },
      completedTasks: taskDone ? uniquePush(previous.completedTasks, dayKey) : previous.completedTasks,
      completedDays: uniquePush(previous.completedDays, dayKey)
    }));

    navigate("home");
  }

  function advanceDay() {
    if (!activePlan) return;
    setState((previous) => ({
      ...previous,
      currentDay: Math.min(previous.currentDay + 1, activePlan.duration)
    }));
  }

  function updateName(name) {
    setState((previous) => ({
      ...previous,
      profile: { ...previous.profile, name }
    }));
  }

  function resetApp() {
    const ok = window.confirm("¿Seguro que quieres resetear TCD y borrar los datos locales de este navegador?");
    if (!ok) return;
    localStorage.removeItem(STORAGE_KEY);
    setState(emptyState);
    navigate("onboarding");
  }

  if (!state.isOnboarded) {
    return (
      <AppShell compact>
        <OnboardingScreen onComplete={completeOnboarding} />
      </AppShell>
    );
  }

  return (
    <AppShell>
      {screen === "home" && (
        <HomeScreen
          state={state}
          plan={activePlan}
          onNavigate={navigate}
          onAdvanceDay={advanceDay}
        />
      )}
      {screen === "catalog" && <CatalogScreen activePlanId={state.activePlanId} onStartPlan={startPlan} />}
      {screen === "daily" && activePlan && (
        <DailyScreen state={state} plan={activePlan} onBack={() => navigate("home")} onFinish={finishDay} />
      )}
      {screen === "journal" && <JournalScreen state={state} />}
      {screen === "profile" && (
        <ProfileScreen state={state} plan={activePlan} onNameChange={updateName} onReset={resetApp} />
      )}

      {screen !== "daily" && <BottomNav currentScreen={screen} onNavigate={navigate} />}
    </AppShell>
  );
}

function AppShell({ children, compact = false }) {
  return (
    <main className="page-bg">
      <section className={`phone-shell ${compact ? "phone-shell--compact" : ""}`}>{children}</section>
    </main>
  );
}

function OnboardingScreen({ onComplete }) {
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState(emptyState.profile);

  const totalSteps = 4;
  const progress = ((step + 1) / totalSteps) * 100;

  function selectValue(key, value) {
    const nextProfile = { ...profile, [key]: value };
    setProfile(nextProfile);

    if (step < totalSteps - 1) {
      setStep((previous) => previous + 1);
      return;
    }

    onComplete(nextProfile);
  }

  function nextFromName(event) {
    event.preventDefault();
    if (!profile.name.trim()) return;
    setStep(1);
  }

  return (
    <div className="onboarding-screen">
      <div className="blue-orb blue-orb--one" />
      <div className="blue-orb blue-orb--two" />

      <div className="brand-mark">TCD</div>
      <p className="eyebrow">Transformación Con Dios</p>
      <h1>Camina con Dios, un día a la vez.</h1>
      <p className="intro-copy">
        Una guía sencilla para leer, reflexionar y guardar lo que Dios va trabajando en tu corazón.
      </p>

      <div className="progress-track progress-track--onboarding">
        <span style={{ width: `${progress}%` }} />
      </div>

      <section className="glass-card onboarding-card">
        {step === 0 && (
          <form onSubmit={nextFromName}>
            <p className="step-label">Paso 1 de 4</p>
            <h2>¿Cómo quieres que te llame?</h2>
            <p className="muted">La app usará tu nombre para acompañarte de forma más cercana.</p>
            <input
              className="name-input"
              autoFocus
              value={profile.name}
              placeholder="Ej: Jezeel"
              onChange={(event) => setProfile((previous) => ({ ...previous, name: event.target.value }))}
            />
            <button className="primary-button" disabled={!profile.name.trim()}>
              Continuar
            </button>
          </form>
        )}

        {step === 1 && (
          <QuestionStep
            label="Paso 2 de 4"
            title={`Mucho gusto, ${profile.name || "pa"}. ¿Qué necesitas trabajar ahora?`}
            options={GOALS}
            onSelect={(value) => selectValue("goal", value)}
          />
        )}

        {step === 2 && (
          <QuestionStep
            label="Paso 3 de 4"
            title="¿Cómo describirías tu estado espiritual actual?"
            options={SPIRITUAL_STATES}
            onSelect={(value) => selectValue("spiritualState", value)}
          />
        )}

        {step === 3 && (
          <QuestionStep
            label="Paso 4 de 4"
            title="¿Cuánto tiempo quieres dedicar al día?"
            options={DAILY_TIMES}
            onSelect={(value) => selectValue("dailyTime", value)}
          />
        )}
      </section>
    </div>
  );
}

function QuestionStep({ label, title, options, onSelect }) {
  return (
    <div>
      <p className="step-label">{label}</p>
      <h2>{title}</h2>
      <div className="option-list">
        {options.map((option) => (
          <button key={option} className="option-button" onClick={() => onSelect(option)}>
            <span>{option}</span>
            <span className="option-arrow">→</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function HomeScreen({ state, plan, onNavigate, onAdvanceDay }) {
  const name = state.profile.name || "amigo";

  if (!plan) {
    return (
      <div className="screen with-nav">
        <Header state={state} title={`Hola, ${name}`} subtitle="Hoy también puedes empezar pequeño." />
        <section className="empty-plan-card">
          <span className="soft-icon">📖</span>
          <h2>Elige tu primer recorrido</h2>
          <p>
            No necesitas resolver toda la vida hoy. Elige un plan y avanza con Dios un día a la vez.
          </p>
          <button className="primary-button" onClick={() => onNavigate("catalog")}>
            Explorar planes
          </button>
        </section>
        <RecommendedPlans onNavigate={onNavigate} />
      </div>
    );
  }

  const currentDayData = plan.days.find((day) => day.day === state.currentDay) || plan.days[0];
  const dayKey = getDayKey(plan.id, state.currentDay);
  const isCompleted = state.completedDays.includes(dayKey);
  const completedCount = plan.days.filter((day) => state.completedDays.includes(getDayKey(plan.id, day.day))).length;
  const progress = Math.round((completedCount / plan.duration) * 100);

  return (
    <div className="screen with-nav">
      <Header state={state} title={`Hola, ${name}`} subtitle="Tu espacio diario con Dios está listo." />

      <section className="current-plan-card">
        <div className="card-topline">
          <span className="category-pill">{plan.category}</span>
          <span className="days-pill">Día {state.currentDay} de {plan.duration}</span>
        </div>
        <h2>{plan.title}</h2>
        <p>{plan.description}</p>

        <div className="progress-row">
          <span>Progreso</span>
          <strong>{progress}%</strong>
        </div>
        <div className="progress-track">
          <span style={{ width: `${progress}%` }} />
        </div>
      </section>

      <section className="daily-card">
        <div className="daily-card__icon">{isCompleted ? "✅" : "🌤️"}</div>
        <div>
          <p className="eyebrow blue">Para hoy</p>
          <h3>Día {state.currentDay}: {currentDayData.title}</h3>
          <p>{currentDayData.idea}</p>
        </div>

        {!isCompleted ? (
          <button className="primary-button" onClick={() => onNavigate("daily")}>
            Comenzar devocional
          </button>
        ) : (
          <div className="done-box">
            <strong>Completado por hoy.</strong>
            <p>Bien ahí, {name}. Constancia espiritual sin show, pero con fruto.</p>
            {state.currentDay < plan.duration ? (
              <button className="secondary-button" onClick={onAdvanceDay}>
                Avanzar al día {state.currentDay + 1} para probar
              </button>
            ) : (
              <button className="secondary-button" onClick={() => onNavigate("catalog")}>
                Elegir otro plan
              </button>
            )}
          </div>
        )}
      </section>

      <section className="quote-card">
        <span>💙</span>
        <p>“No subestimes un día pequeño hecho con fe.”</p>
      </section>
    </div>
  );
}

function Header({ state, title, subtitle }) {
  return (
    <header className="hero-header">
      <div className="hero-header__content">
        <p className="eyebrow">Transformación Con Dios</p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <StreakWidget streak={state.streak} bestStreak={state.bestStreak} />
    </header>
  );
}

function StreakWidget({ streak, bestStreak }) {
  return (
    <div className="streak-widget" title="Días de racha guardados localmente">
      <span className="streak-flame">🔥</span>
      <div>
        <strong>{streak}</strong>
        <small>{streak === 1 ? "día" : "días"} de racha</small>
        <em>Mejor: {bestStreak || streak}</em>
      </div>
    </div>
  );
}

function RecommendedPlans({ onNavigate }) {
  return (
    <section className="mini-section">
      <div className="section-heading">
        <h3>Recomendados</h3>
        <button onClick={() => onNavigate("catalog")}>Ver todos</button>
      </div>
      <div className="mini-plans">
        {PLANS.slice(0, 2).map((plan) => (
          <article key={plan.id}>
            <span>{plan.category}</span>
            <strong>{plan.title}</strong>
          </article>
        ))}
      </div>
    </section>
  );
}

function CatalogScreen({ activePlanId, onStartPlan }) {
  return (
    <div className="screen with-nav">
      <div className="simple-header">
        <p className="eyebrow blue">Catálogo</p>
        <h1>Elige el camino que necesitas hoy.</h1>
        <p>Planes cortos, prácticos y guardados localmente para probar la experiencia sin cuentas ni pagos.</p>
      </div>

      <div className="plans-grid">
        {PLANS.map((plan) => (
          <article key={plan.id} className="plan-card">
            <div className="card-topline">
              <span className="category-pill">{plan.category}</span>
              <span className="days-pill">{plan.duration} días</span>
            </div>
            <h2>{plan.title}</h2>
            <p>{plan.description}</p>
            <div className="plan-days-preview">
              {plan.days.slice(0, 3).map((day) => (
                <span key={day.day}>{day.day}</span>
              ))}
              <small>+{plan.duration - 3}</small>
            </div>
            <button
              className={activePlanId === plan.id ? "secondary-button" : "primary-button"}
              onClick={() => onStartPlan(plan.id)}
            >
              {activePlanId === plan.id ? "Reiniciar este plan" : "Iniciar plan"}
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

function DailyScreen({ state, plan, onBack, onFinish }) {
  const dayData = plan.days.find((day) => day.day === state.currentDay) || plan.days[0];
  const dayKey = getDayKey(plan.id, state.currentDay);
  const [taskDone, setTaskDone] = useState(state.completedTasks.includes(dayKey));
  const [journalEntries, setJournalEntries] = useState(() => {
    const initial = {};
    dayData.questions.forEach((_, index) => {
      const key = `${dayKey}_q_${index}`;
      initial[key] = state.journal[key] || "";
    });
    return initial;
  });
  const [verse, setVerse] = useState({ loading: true, text: "", source: "" });

  useEffect(() => {
    let isMounted = true;
    setVerse({ loading: true, text: "", source: "" });

    fetchVerseText(dayData.bible).then((result) => {
      if (!isMounted) return;
      setVerse({
        loading: false,
        text: result.ok ? result.text : dayData.idea,
        source: result.ok ? "Reina-Valera 1960 vía API" : "Idea guía local"
      });
    });

    return () => {
      isMounted = false;
    };
  }, [dayData]);

  function updateJournal(index, value) {
    setJournalEntries((previous) => ({ ...previous, [`${dayKey}_q_${index}`]: value }));
  }

  return (
    <div className="screen devotional-screen">
      <header className="devotional-topbar">
        <button className="icon-button" onClick={onBack} aria-label="Volver">←</button>
        <div>
          <p>{plan.title}</p>
          <h1>Día {state.currentDay}: {dayData.title}</h1>
        </div>
      </header>

      <section className="scripture-card">
        <div className="card-topline">
          <span className="category-pill">La Palabra</span>
          <span className="days-pill">{dayData.bible.ref}</span>
        </div>
        {verse.loading ? (
          <div className="loading-line"><span /> Cargando texto bíblico...</div>
        ) : (
          <>
            <p className="scripture-text">{verse.text}</p>
            <small>{verse.source}</small>
          </>
        )}
      </section>

      <section className="reflection-card">
        <p className="eyebrow blue">Reflexión</p>
        <h2>Trabaja esto con calma</h2>
        <p>{dayData.idea}</p>
      </section>

      <section className="journal-area">
        <p className="eyebrow blue">Diario personal</p>
        {dayData.questions.map((question, index) => (
          <label key={question} className="journal-question">
            <span>{question}</span>
            <textarea
              value={journalEntries[`${dayKey}_q_${index}`] || ""}
              onChange={(event) => updateJournal(index, event.target.value)}
              placeholder="Escribe aquí. Este espacio queda guardado solo en tu navegador."
            />
          </label>
        ))}
      </section>

      <button className={`task-card ${taskDone ? "task-card--done" : ""}`} onClick={() => setTaskDone(!taskDone)}>
        <span>{taskDone ? "☑" : "☐"}</span>
        <div>
          <strong>Acción práctica</strong>
          <p>{dayData.task}</p>
        </div>
      </button>

      <button className="primary-button sticky-finish" onClick={() => onFinish({ journalEntries, taskDone })}>
        Guardar y terminar el día
      </button>
    </div>
  );
}

function JournalScreen({ state }) {
  const entries = Object.entries(state.journal).filter(([, value]) => value.trim());

  return (
    <div className="screen with-nav">
      <div className="simple-header">
        <p className="eyebrow blue">Tu diario</p>
        <h1>Lo que has ido escribiendo.</h1>
        <p>Todo esto queda guardado en localStorage en este navegador/dispositivo.</p>
      </div>

      {entries.length === 0 ? (
        <section className="empty-plan-card small">
          <span className="soft-icon">✍️</span>
          <h2>Aún no hay reflexiones</h2>
          <p>Cuando completes preguntas del devocional, aparecerán aquí.</p>
        </section>
      ) : (
        <div className="journal-list">
          {entries.map(([key, value]) => {
            const plan = PLANS.find((item) => key.startsWith(item.id));
            const dayMatch = key.match(/day_(\d+)/);
            return (
              <article key={key} className="journal-entry">
                <span>{plan?.title || "Plan"} · Día {dayMatch?.[1] || ""}</span>
                <p>{value}</p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ProfileScreen({ state, plan, onNameChange, onReset }) {
  const [draftName, setDraftName] = useState(state.profile.name || "");

  return (
    <div className="screen with-nav">
      <div className="simple-header">
        <p className="eyebrow blue">Perfil local</p>
        <h1>Hola, {state.profile.name || "amigo"}.</h1>
        <p>Estos datos viven en tu navegador. No hay login, servidor ni pago.</p>
      </div>

      <section className="profile-card">
        <label>
          <span>Tu nombre</span>
          <input value={draftName} onChange={(event) => setDraftName(event.target.value)} />
        </label>
        <button className="secondary-button" onClick={() => onNameChange(draftName.trim() || "amigo")}>Guardar nombre</button>
      </section>

      <section className="stats-grid">
        <article>
          <strong>{state.streak}</strong>
          <span>Días de racha</span>
        </article>
        <article>
          <strong>{state.bestStreak}</strong>
          <span>Mejor racha</span>
        </article>
        <article>
          <strong>{state.completedDays.length}</strong>
          <span>Días completados</span>
        </article>
        <article>
          <strong>{plan ? plan.duration : 0}</strong>
          <span>Días del plan activo</span>
        </article>
      </section>

      <section className="profile-card subtle">
        <h2>Tu enfoque actual</h2>
        <p><strong>Meta:</strong> {state.profile.goal}</p>
        <p><strong>Estado:</strong> {state.profile.spiritualState}</p>
        <p><strong>Tiempo diario:</strong> {state.profile.dailyTime}</p>
        <p><strong>Plan activo:</strong> {plan?.title || "Ninguno"}</p>
      </section>

      <button className="danger-button" onClick={onReset}>Resetear app local</button>
    </div>
  );
}

function BottomNav({ currentScreen, onNavigate }) {
  const items = [
    { id: "home", label: "Inicio", icon: "🏠" },
    { id: "catalog", label: "Planes", icon: "📚" },
    { id: "journal", label: "Diario", icon: "✍️" },
    { id: "profile", label: "Perfil", icon: "👤" }
  ];

  return (
    <nav className="bottom-nav" aria-label="Navegación principal">
      {items.map((item) => (
        <button
          key={item.id}
          className={currentScreen === item.id ? "active" : ""}
          onClick={() => onNavigate(item.id)}
        >
          <span>{item.icon}</span>
          <small>{item.label}</small>
        </button>
      ))}
    </nav>
  );
}
