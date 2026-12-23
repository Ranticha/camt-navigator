import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  PieChart,
  Pie,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ReferenceLine,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import {
  DepartmentSummary,
  INITIAL_CATEGORIES,
  INITIAL_DEPARTMENTS,
  LOGO_IMG,
  ProjectItem,
  deriveProjectEncumbered,
  getProjectRefundInfo,
  getQuarterBudgetStatus,
  isProjectClosed,
} from '../data/mockData';
import {
  CENTRAL_RESERVE_BREAKDOWN,
  VICE_DEAN_PORTFOLIOS,
  computeExecutiveHealth,
  computeUnitStats,
  computeYearEndPolicySummary,
  getCarryOverMeta,
  getProjectExpenseBreakdown,
  getProjectHealthDiagnostic,
} from '../data/module4Data';
import { BudgetRequestItem, WORKFLOW_STAGES } from '../data/roleData';
import { HISTORICAL_YEARS_DATA, MONTHLY_DISBURSEMENT_TREND } from '../data/chartData';
import { formatCount, formatMoney, formatPercent } from '../utils/formatters';

interface PresentationOverlayProps {
  projects: ProjectItem[];
  departments: DepartmentSummary[];
  requests: BudgetRequestItem[];
  centralReserve: number;
  totalAllocated: number;
  onClose: () => void;
  onOpenProjectModal: (prj: ProjectItem) => void;
  onContactBudgetTeam?: (recipientName: string, message: string) => void;
}

type PresentationLayer = 1 | 2 | 3;
type PresentationPurpose = 'in_year' | 'year_end';
type Layer1ChartKind = 'area_scurve' | 'composed_yoy' | 'donut_radar';
type NavDirection = 'forward' | 'backward' | 'enter';
type PortfolioId = (typeof VICE_DEAN_PORTFOLIOS)[number]['id'];

const THEME_PALETTE = ['#e87722', '#366847', '#994700', '#79564b', '#c68a59'];
const PORTFOLIO_ACCENTS = ['#e87722', '#366847', '#994700'];

/* Smooth Animated Count-Up Number */
const AnimatedValue = ({
  value,
  formatter,
  triggerKey,
}: {
  value: number;
  formatter: (v: number) => string;
  triggerKey: string;
}) => {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    let frameId = 0;
    const duration = 280;
    const start = performance.now();
    const from = Math.round(value * 0.78);

    const step = (now: number) => {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplay(from + (value - from) * eased);
      if (elapsed < 1) {
        frameId = requestAnimationFrame(step);
      } else {
        setDisplay(value);
      }
    };

    frameId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frameId);
  }, [value, triggerKey]);

  return <>{formatter(display)}</>;
};

/* Crisp SVG Circular Radial Progress Ring (Luminous warm presentation style) */
const CircularRingGauge = ({
  pct,
  size = 64,
  strokeWidth = 6,
  color = '#e87722',
  trackColor = 'rgba(221, 193, 178, 0.35)',
  textColor = '#181c20',
  label,
  subLabel,
}: {
  pct: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  textColor?: string;
  label?: string;
  subLabel?: string;
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, pct));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center text-center leading-none px-1.5">
        <span
          className={`font-black tabular-nums ${
            size >= 130
              ? 'text-3xl sm:text-4xl'
              : size >= 90
              ? 'text-xl sm:text-2xl'
              : label && label.length > 5
              ? 'text-[10px]'
              : 'text-xs'
          }`}
          style={{ color: textColor }}
        >
          {label ?? `${Math.round(clamped)}%`}
        </span>
        {subLabel && (
          <span className="text-[11px] font-bold opacity-85 mt-1" style={{ color: textColor }}>
            {subLabel}
          </span>
        )}
      </div>
    </div>
  );
};

/* Interactive 3D Mouse Tilt + Cursor Spotlight Surface */
const TiltInteractiveCard = ({
  children,
  className = '',
  style,
  onClick,
  glowColor = 'rgba(232, 119, 34, 0.14)',
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  glowColor?: string;
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [transformStyle, setTransformStyle] = useState(
    'perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)'
  );
  const [spotPos, setSpotPos] = useState({ x: 50, y: 50, active: false });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const tiltY = (px - 0.5) * 5;
    const tiltX = (0.5 - py) * 4;
    setTransformStyle(
      `perspective(1000px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translateY(-3px)`
    );
    setSpotPos({ x: px * 100, y: py * 100, active: true });
  };

  const handleMouseLeave = () => {
    setTransformStyle('perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)');
    setSpotPos((s) => ({ ...s, active: false }));
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      style={{ ...style, transform: transformStyle }}
      className={`relative overflow-hidden transition-all duration-200 ease-out ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {spotPos.active && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: `radial-gradient(circle 280px at ${spotPos.x}% ${spotPos.y}%, ${glowColor}, transparent 75%)`,
          }}
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
};

export const PresentationOverlay = ({
  projects,
  requests,
  centralReserve,
  totalAllocated,
  onClose,
  onOpenProjectModal,
  onContactBudgetTeam,
}: PresentationOverlayProps) => {
  const [layer, setLayer] = useState<PresentationLayer>(1);
  const [navDirection, setNavDirection] = useState<NavDirection>('enter');
  const [purpose, setPurpose] = useState<PresentationPurpose>('in_year');
  const [l1ChartKind, setL1ChartKind] = useState<Layer1ChartKind>('area_scurve');
  const [selectedPortfolioId, setSelectedPortfolioId] = useState<PortfolioId>('academic_curriculum');
  const [selectedUnitCode, setSelectedUnitCode] = useState<string>('ALL');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [historySpan, setHistorySpan] = useState<3 | 5>(5);
  const [hoveredPieIndex, setHoveredPieIndex] = useState<number | null>(null);
  const [hoveredL3PieIndex, setHoveredL3PieIndex] = useState<number | null>(null);
  const [delegatedDone, setDelegatedDone] = useState<string[]>([]);
  const [scrollProgress, setScrollProgress] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);

  const activeScopeProjects = useMemo(
    () => (purpose === 'in_year' ? projects.filter((p) => p.quarter !== 'q4') : projects),
    [projects, purpose]
  );

  const facultyHealth = useMemo(() => computeExecutiveHealth(activeScopeProjects), [activeScopeProjects]);
  const fullYearHealth = useMemo(() => computeExecutiveHealth(projects), [projects]);
  const facultyBudgetStatus = useMemo(
    () => getQuarterBudgetStatus(activeScopeProjects),
    [activeScopeProjects]
  );
  const yearEndPolicy = useMemo(
    () => computeYearEndPolicySummary(projects, totalAllocated),
    [projects, totalAllocated]
  );

  const currentElapsedYtd = useMemo(() => {
    const elapsed = MONTHLY_DISBURSEMENT_TREND.filter((m) => !m.isFuture);
    const latest = elapsed[elapsed.length - 1] || MONTHLY_DISBURSEMENT_TREND[8];
    const plan = latest.plan;
    const actual = latest.actual ?? 0;
    return {
      month: latest.month,
      plan,
      actual,
      pct: plan > 0 ? (actual / plan) * 100 : 0,
    };
  }, []);

  const futurePlannedRemaining = useMemo(() => {
    const fullYearTarget = MONTHLY_DISBURSEMENT_TREND[MONTHLY_DISBURSEMENT_TREND.length - 1]?.plan || 12000000;
    return Math.max(0, fullYearTarget - currentElapsedYtd.plan);
  }, [currentElapsedYtd]);

  const slaAgingFaculty = useMemo(() => {
    const active = requests.filter((r) => r.currentStage !== 'erp_cleared');
    const over30 = active.filter((r) => r.daysPending > 30);
    const d14to30 = active.filter((r) => r.daysPending >= 14 && r.daysPending <= 30);
    return { over30, d14to30, total: over30.length + d14to30.length };
  }, [requests]);

  const strategicVisualData = useMemo(() => {
    return INITIAL_CATEGORIES.map((cat, idx) => {
      const catPrjs = activeScopeProjects.filter((p) => p.category === cat.id);
      const alloc = catPrjs.reduce((s, p) => s + p.allocated, 0);
      const spent = catPrjs.reduce((s, p) => s + p.spent, 0);
      const pct = alloc > 0 ? Number(((spent / alloc) * 100).toFixed(2)) : 0;
      return {
        id: cat.id,
        code: cat.code,
        name: cat.title,
        value: alloc,
        spent,
        pct,
        targetPct: 80,
        color: THEME_PALETTE[idx % THEME_PALETTE.length],
      };
    });
  }, [activeScopeProjects]);

  const portfolioCards = useMemo(() => {
    return VICE_DEAN_PORTFOLIOS.map((pf, idx) => {
      const pfProjects = activeScopeProjects.filter((p) =>
        pf.unitCodes.some((c) => p.dept.includes(`(${c})`))
      );
      const allocated = pfProjects.reduce((s, p) => s + p.allocated, 0);
      const spent = pfProjects.reduce((s, p) => s + p.spent, 0);
      const pct = allocated > 0 ? (spent / allocated) * 100 : 0;
      const health = computeExecutiveHealth(pfProjects);
      const agingCount = requests.filter(
        (r) =>
          r.currentStage !== 'erp_cleared' &&
          r.daysPending >= 14 &&
          pfProjects.some((p) => p.code === r.projectCode)
      ).length;
      return {
        ...pf,
        indexNum: `0${idx + 1}`,
        accentColor: PORTFOLIO_ACCENTS[idx % PORTFOLIO_ACCENTS.length],
        pfProjects,
        allocated,
        spent,
        pct,
        health,
        agingCount,
      };
    });
  }, [activeScopeProjects, requests]);

  const activePortfolio = useMemo(
    () => portfolioCards.find((p) => p.id === selectedPortfolioId) || portfolioCards[0],
    [portfolioCards, selectedPortfolioId]
  );

  const layer2Projects = useMemo(() => {
    if (selectedUnitCode === 'ALL') return activePortfolio.pfProjects;
    return activePortfolio.pfProjects.filter((p) => p.dept.includes(`(${selectedUnitCode})`));
  }, [activePortfolio, selectedUnitCode]);

  const layer2Summary = useMemo(() => {
    const allocated = layer2Projects.reduce((s, p) => s + p.allocated, 0);
    const spent = layer2Projects.reduce((s, p) => s + p.spent, 0);
    const pct = allocated > 0 ? (spent / allocated) * 100 : 0;
    const aging = requests.filter(
      (r) =>
        r.currentStage !== 'erp_cleared' &&
        r.daysPending >= 14 &&
        layer2Projects.some((p) => p.code === r.projectCode)
    ).length;
    return { allocated, spent, pct, aging };
  }, [layer2Projects, requests]);

  const layer2UnitRankings = useMemo(() => {
    return computeUnitStats(activePortfolio.pfProjects)
      .filter((u) => activePortfolio.unitCodes.includes(u.code) && u.projectCount > 0)
      .sort((a, b) =>
        purpose === 'in_year'
          ? a.utilizationPct - b.utilizationPct
          : b.utilizationPct - a.utilizationPct
      );
  }, [activePortfolio, purpose]);

  const layer2LowestUnit = layer2UnitRankings[0] || null;

  const layer2HorizontalBarData = useMemo(() => {
    return layer2UnitRankings.slice(0, 6).map((u) => ({
      code: u.code,
      name: u.name,
      pct: Number(u.utilizationPct.toFixed(2)),
      spent: u.spent,
      allocated: u.allocated,
    }));
  }, [layer2UnitRankings]);

  const layer2ExpenseDonutData = useMemo(() => {
    const map = new Map<string, { subCategory: string; expenseGroup: string; alloc: number; spent: number }>();
    layer2Projects.forEach((p) => {
      getProjectExpenseBreakdown(p).forEach((item) => {
        const cur = map.get(item.subCategory) || {
          subCategory: item.subCategory,
          expenseGroup: item.expenseGroup,
          alloc: 0,
          spent: 0,
        };
        cur.alloc += item.allocatedAmount;
        cur.spent += item.spentAmount;
        map.set(item.subCategory, cur);
      });
    });
    return Array.from(map.values())
      .sort((a, b) => b.alloc - a.alloc)
      .slice(0, 5)
      .map((item, idx) => ({
        ...item,
        name: item.subCategory,
        value: item.alloc,
        pct: item.alloc > 0 ? (item.spent / item.alloc) * 100 : 0,
        color: THEME_PALETTE[idx % THEME_PALETTE.length],
      }));
  }, [layer2Projects]);

  const layer2CumulativeArea = useMemo(() => {
    const totalAlloc = layer2Projects.reduce((s, p) => s + p.allocated, 0);
    const scale = totalAlloc > 0 ? totalAlloc / 8550000 : 0.05;
    return MONTHLY_DISBURSEMENT_TREND.map((m) => ({
      month: m.month.replace(' 68', '').replace(' 69', ''),
      plan: Math.round(m.plan * scale),
      actual: m.actual !== null ? Math.round(m.actual * scale) : null,
      isFuture: m.isFuture,
    }));
  }, [layer2Projects]);

  const layer2HighlightProjects = useMemo(() => {
    const agingByCode = new Map<string, BudgetRequestItem>();
    requests
      .filter((r) => r.currentStage !== 'erp_cleared' && r.daysPending >= 14)
      .forEach((r) => agingByCode.set(r.projectCode, r));

    return [...layer2Projects]
      .sort((a, b) => {
        const aAged = agingByCode.get(a.code)?.daysPending || 0;
        const bAged = agingByCode.get(b.code)?.daysPending || 0;
        if (aAged !== bAged) return bAged - aAged;
        const aDiag = getProjectHealthDiagnostic(a);
        const bDiag = getProjectHealthDiagnostic(b);
        if (aDiag.isOnCostOnTime !== bDiag.isOnCostOnTime) {
          return purpose === 'in_year'
            ? Number(aDiag.isOnCostOnTime) - Number(bDiag.isOnCostOnTime)
            : Number(bDiag.isOnCostOnTime) - Number(aDiag.isOnCostOnTime);
        }
        return b.allocated - a.allocated;
      })
      .slice(0, 6);
  }, [layer2Projects, requests, purpose]);

  const layer3Project = useMemo(() => {
    return (
      layer2HighlightProjects.find((p) => p.id === selectedProjectId) ||
      projects.find((p) => p.id === selectedProjectId) ||
      layer2HighlightProjects[0] ||
      projects[0]
    );
  }, [layer2HighlightProjects, projects, selectedProjectId]);

  const layer3Details = useMemo(() => {
    if (!layer3Project) return null;
    const diag = getProjectHealthDiagnostic(layer3Project);
    const encumbered = deriveProjectEncumbered(layer3Project);
    const remaining = Math.max(0, layer3Project.allocated - layer3Project.spent);
    const available = Math.max(0, remaining - encumbered);
    const pct = layer3Project.allocated > 0 ? (layer3Project.spent / layer3Project.allocated) * 100 : 0;
    const carry = getCarryOverMeta(layer3Project);
    const refund = getProjectRefundInfo(layer3Project);
    const linkedRequest = requests.find((r) => r.projectCode === layer3Project.code);
    const items = getProjectExpenseBreakdown(layer3Project).map((item, idx) => ({
      ...item,
      name: item.subCategory,
      value: item.allocatedAmount,
      color: THEME_PALETTE[idx % THEME_PALETTE.length],
    }));

    const pScale = layer3Project.allocated / 12000000;
    const projectCurve = MONTHLY_DISBURSEMENT_TREND.map((m) => ({
      month: m.month.replace(' 68', '').replace(' 69', ''),
      plan: Math.round(m.plan * pScale),
      actual:
        m.actual !== null
          ? Math.round((m.actual / 5820000) * layer3Project.spent)
          : null,
    }));

    return {
      diag,
      encumbered,
      remaining,
      available,
      pct,
      carry,
      refund,
      linkedRequest,
      items,
      projectCurve,
    };
  }, [layer3Project, requests]);

  const goToLayer = (nextLayer: PresentationLayer) => {
    if (nextLayer === layer) return;
    const dir: NavDirection = nextLayer > layer ? 'forward' : 'backward';
    setNavDirection(dir);
    setLayer(nextLayer);
    setScrollProgress(0);
    containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        setLayer((prev) => {
          if (prev >= 3) return prev;
          setNavDirection('forward');
          setScrollProgress(0);
          containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          return (prev + 1) as PresentationLayer;
        });
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        setLayer((prev) => {
          if (prev <= 1) return prev;
          setNavDirection('backward');
          setScrollProgress(0);
          containerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          return (prev - 1) as PresentationLayer;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setScrollProgress(0);
      return;
    }
    setScrollProgress(Math.min(100, Math.max(0, (el.scrollTop / maxScroll) * 100)));
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOpenPortfolioLayer2 = (pfId: PortfolioId, unitCode = 'ALL') => {
    setSelectedPortfolioId(pfId);
    setSelectedUnitCode(unitCode);
    goToLayer(2);
  };

  const handleOpenProjectLayer3 = (prj: ProjectItem) => {
    setSelectedProjectId(prj.id);
    goToLayer(3);
  };

  const handleQuickDemoCase = (type: 'bottleneck' | 'rolemodel') => {
    if (type === 'bottleneck') {
      setPurpose('in_year');
      setSelectedPortfolioId('research_inter');
      setSelectedUnitCode('RES-01');
      const nlpLab = projects.find((p) => p.code === 'PRJ-2569-RES01');
      if (nlpLab) {
        setSelectedProjectId(nlpLab.id);
        goToLayer(3);
        return;
      }
      goToLayer(2);
    } else {
      setPurpose('year_end');
      setSelectedPortfolioId('admin_strategy');
      setSelectedUnitCode('ADM-03');
      goToLayer(2);
    }
  };

  const historyData = useMemo(
    () => (historySpan === 3 ? HISTORICAL_YEARS_DATA.slice(-3) : HISTORICAL_YEARS_DATA),
    [historySpan]
  );

  const layer2DonutTotal = useMemo(
    () => layer2ExpenseDonutData.reduce((s, x) => s + x.value, 0),
    [layer2ExpenseDonutData]
  );

  const stageTransitionClass =
    navDirection === 'forward'
      ? 'animate-slide-forward'
      : navDirection === 'backward'
      ? 'animate-slide-backward'
      : 'animate-layer-enter';

  const heroPercent = purpose === 'in_year' ? currentElapsedYtd.pct : fullYearHealth.onCostOnTimePct;
  const leadPortfolio = portfolioCards[0];
  const secondaryPortfolios = portfolioCards.slice(1);
  const featuredProject = layer2HighlightProjects[0];
  const secondaryProjects = layer2HighlightProjects.slice(1);

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="fixed inset-0 z-40 overflow-y-auto bg-[#faf7f4] text-[#181c20] pb-16"
    >
      {/* Luminous Frosted Microsite Header */}
      <header className="sticky top-0 z-40 bg-[#faf7f4]/88 backdrop-blur-xl border-b border-[#ddc1b2]/50">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <img src={LOGO_IMG} alt="CAMT" className="h-8 w-9 object-contain shrink-0" />
            <div className="h-5 w-px bg-[#ddc1b2]/70 hidden sm:block" />

            <nav className="flex items-center gap-1.5 text-xs font-bold flex-wrap">
              <button
                onClick={() => goToLayer(1)}
                className={`px-3.5 py-1.5 rounded-full cursor-pointer transition-all ${
                  layer === 1
                    ? 'bg-[#e87722] text-white shadow-xs'
                    : 'text-[#564337] hover:bg-white'
                }`}
              >
                01 · ภาพรวมคณะ
              </button>
              <span className="text-[#b58d80]">/</span>
              <button
                onClick={() => goToLayer(2)}
                className={`px-3.5 py-1.5 rounded-full cursor-pointer transition-all ${
                  layer === 2
                    ? 'bg-[#e87722] text-white shadow-xs'
                    : 'text-[#564337] hover:bg-white'
                }`}
              >
                02 · {selectedUnitCode === 'ALL' ? activePortfolio.title.replace('รองคณบดี', '') : selectedUnitCode}
              </button>
              <span className="text-[#b58d80]">/</span>
              <button
                onClick={() => goToLayer(3)}
                className={`px-3.5 py-1.5 rounded-full cursor-pointer transition-all ${
                  layer === 3
                    ? 'bg-[#e87722] text-white shadow-xs'
                    : 'text-[#564337] hover:bg-white'
                }`}
              >
                03 · รายโครงการ
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-full bg-white hover:bg-[#fff3e6] border border-[#994700]/45 text-[#994700] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
            >
              <span className="material-symbols-outlined text-[15px]">close</span>
              <span>ออกจากนำเสนอ</span>
            </button>
          </div>
        </div>

        {/* Story Reading Progress Line */}
        <div className="h-[3px] w-full bg-[#ebeef3] overflow-hidden">
          <div
            className="h-full transition-[width] duration-150 ease-out"
            style={{
              width: `${Math.max(8, scrollProgress)}%`,
              background: 'linear-gradient(90deg, #e87722 0%, #c65b0e 45%, #366847 100%)',
            }}
          />
        </div>
      </header>

      <main className="max-w-[1320px] mx-auto px-4 sm:px-8 pt-7 space-y-9">
        {/* =================================================================
         * LAYER 1: EDITORIAL PRESENTATION SHOWCASE (Zero Black + Strict Data Hierarchy)
         * ================================================================= */}
        {layer === 1 && (
          <div key={`L1-${purpose}-${navDirection}`} className={`space-y-8 ${stageTransitionClass}`}>
            {/* ACT 1: ASYMMETRIC LUMINOUS HERO STAGE (Dominated by ONE #1 Metric) */}
            <section
              id="l1-act-hero"
              className="relative rounded-[34px] p-6 sm:p-10 border border-[#ddc1b2]/60 shadow-sm overflow-hidden"
              style={{
                background:
                  purpose === 'in_year'
                    ? 'linear-gradient(135deg, #fff5ea 0%, #ffffff 50%, #f1f8f3 100%)'
                    : 'linear-gradient(135deg, #eef7f1 0%, #ffffff 52%, #fff5ea 100%)',
              }}
            >
              {/* Soft Warm Decorative Mesh Blurs */}
              <div
                className="pointer-events-none absolute -top-28 -right-20 w-96 h-96 rounded-full blur-3xl opacity-55"
                style={{ backgroundColor: purpose === 'in_year' ? '#ffdbc8' : '#ccead6' }}
              />
              <div
                className="pointer-events-none absolute -bottom-24 -left-20 w-80 h-80 rounded-full blur-3xl opacity-45"
                style={{ backgroundColor: purpose === 'in_year' ? '#d4f0dc' : '#ffdbc8' }}
              />

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                {/* LEFT 7 COLS: Tier-1 Giant Display Statement + Tier-2 Inline Context */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[#ddc1b2]/70 text-[11px] font-extrabold tracking-wide text-[#994700] shadow-2xs">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        purpose === 'in_year' ? 'bg-[#e87722]' : 'bg-[#366847]'
                      }`}
                    />
                    <span>EXECUTIVE PRESENTATION</span>
                    <span className="text-[#c69d85]">•</span>
                    <span>วิทยาลัยศิลปะ สื่อ และเทคโนโลยี</span>
                  </div>

                  {/* Clear Hero Typographic Scale: Kicker (xs/sm) << Main Headline Figure (60px) */}
                  <div className="space-y-1.5">
                    <p className="text-xs sm:text-sm font-extrabold tracking-wide uppercase text-[#79564b]">
                      {purpose === 'in_year'
                        ? `ตัวเลขสำคัญระหว่างปี ณ ${currentElapsedYtd.month}`
                        : 'ดัชนีผลสำเร็จหลักประจำปีงบประมาณ 2569'}
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-[#564337] tracking-tight">
                      {purpose === 'in_year' ? 'ยอดเบิกจ่ายจริงสะสม' : 'โครงการปิดตามกรอบแผนและเวลา'}
                    </h1>
                    <div
                      className={`text-5xl sm:text-[62px] font-black tracking-tight leading-none tabular-nums pt-1 ${
                        purpose === 'in_year' ? 'text-[#e87722]' : 'text-[#366847]'
                      }`}
                    >
                      {purpose === 'in_year' ? (
                        <AnimatedValue
                          value={currentElapsedYtd.actual}
                          formatter={(v) => formatMoney(Math.round(v))}
                          triggerKey={`L1-hero-${purpose}`}
                        />
                      ) : (
                        <AnimatedValue
                          value={fullYearHealth.onCostOnTimePct}
                          formatter={(v) => `${formatPercent(v)} On Cost`}
                          triggerKey={`L1-hero-${purpose}`}
                        />
                      )}
                    </div>
                  </div>

                  {/* Tier-2 Subordinate Context Strip (Smaller text, visibly lighter weight) */}
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-[#564337] pt-1">
                    {purpose === 'in_year' ? (
                      <>
                        <span>
                          เป้าหมายสะสม <strong className="text-[#181c20]">{formatMoney(currentElapsedYtd.plan)}</strong>
                        </span>
                        <span className="text-[#ddc1b2]">|</span>
                        <span>
                          ตามแผน <strong className="text-[#1d5031]">{formatCount(facultyHealth.onCostOnTimeCount, 'โครงการ')}</strong>
                        </span>
                        <span className="text-[#ddc1b2]">|</span>
                        <span>
                          ล่าช้า <strong className="text-[#ba1a1a]">{formatCount(facultyHealth.delayedCount, 'โครงการ')}</strong>
                        </span>
                      </>
                    ) : (
                      <>
                        <span>
                          ปิดตามแผน <strong className="text-[#1d5031]">{fullYearHealth.onCostOnTimeCount} / {projects.length} โครงการ</strong>
                        </span>
                        <span className="text-[#ddc1b2]">|</span>
                        <span>
                          ประเมิน EdPEx <strong className="text-[#181c20]">4.65 / 5.00</strong>
                        </span>
                        <span className="text-[#ddc1b2]">|</span>
                        <span>
                          เสนอคง/เพิ่มงบ <strong className="text-[#366847]">{yearEndPolicy.increaseCount + yearEndPolicy.maintainCount} หน่วย</strong>
                        </span>
                      </>
                    )}
                  </div>

                  {/* Primary Action CTA Buttons */}
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      onClick={() => goToLayer(2)}
                      className="px-6 py-3 rounded-full text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 cursor-pointer shadow-md transition-all hover:-translate-y-0.5"
                      style={{
                        background:
                          purpose === 'in_year'
                            ? 'linear-gradient(135deg, #e87722 0%, #c65b0e 100%)'
                            : 'linear-gradient(135deg, #366847 0%, #1d5031 100%)',
                      }}
                    >
                      <span>รองคณบดีแต่ละฝ่าย</span>
                    </button>

                    <button
                      onClick={() => scrollToSection('l1-act-story')}
                      className="px-4 py-2.5 rounded-full bg-white hover:bg-[#fff3e6] border border-[#ddc1b2]/80 text-xs font-extrabold text-[#564337] flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <span>ดูกราฟ &amp; แนวโน้ม</span>
                    </button>
                  </div>
                </div>

                {/* RIGHT 5 COLS: Luminous Terracotta / Forest Focal Feature Card (NO Black!) */}
                <TiltInteractiveCard
                  glowColor="rgba(255, 255, 255, 0.24)"
                  className="lg:col-span-5 rounded-[28px] text-white p-6 sm:p-7 shadow-xl"
                  style={{
                    background:
                      purpose === 'in_year'
                        ? 'linear-gradient(145deg, #eb8334 0%, #cb5c10 55%, #994700 100%)'
                        : 'linear-gradient(145deg, #3d7550 0%, #2a593b 55%, #1d442b 100%)',
                  }}
                >
                  <div className="flex flex-col items-center text-center pb-5 border-b border-white/20">
                    <CircularRingGauge
                      pct={heroPercent}
                      size={156}
                      strokeWidth={12}
                      color="#ffffff"
                      trackColor="rgba(255,255,255,0.22)"
                      textColor="#ffffff"
                      label={formatPercent(heroPercent)}
                      subLabel={purpose === 'in_year' ? 'อัตราเบิกจ่าย YTD' : 'On Cost · On Time'}
                    />
                  </div>

                  {/* Asymmetric 1 Primary + 1 Secondary Metric inside spotlight card */}
                  <div className="pt-5 space-y-3">
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                        {purpose === 'in_year' ? 'เงินคงเหลือพร้อมใช้สุทธิ' : 'ยอดส่งคืนงบกลางสะสมทั้งปี'}
                      </div>
                      <div className="text-2xl sm:text-3xl font-black text-white mt-0.5 tabular-nums">
                        {purpose === 'in_year'
                          ? formatMoney(Math.max(0, facultyBudgetStatus.netBalance))
                          : formatMoney(CENTRAL_RESERVE_BREAKDOWN.returnedToCentral)}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-white/20 flex items-center justify-between text-xs text-white/90 tabular-nums">
                      <span className="opacity-85">
                        {purpose === 'in_year' ? 'หักยอดผูกพัน PO แล้ว' : 'กันเงินเหลื่อมปี 2570'}
                      </span>
                      <strong className="font-extrabold">
                        {purpose === 'in_year'
                          ? formatMoney(facultyBudgetStatus.encumbered)
                          : `${formatMoney(fullYearHealth.carryOverAmount)} (${fullYearHealth.carryOverCount} งาน)`}
                      </strong>
                    </div>
                  </div>
                </TiltInteractiveCard>
              </div>
            </section>

            {/* TIER-2 EXECUTIVE SIGNAL RIBBON (Breaks uniformity & spots the bottleneck fast!) */}
            <section
              onClick={() => handleQuickDemoCase(purpose === 'in_year' ? 'bottleneck' : 'rolemodel')}
              className="rounded-2xl px-5 py-4 bg-gradient-to-r from-[#fff1ed] via-[#fff7f2] to-white border border-[#e87722]/40 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer hover:border-[#e87722] transition-all group"
            >
              <div className="flex items-center gap-3.5">
                <span className="w-10 h-10 rounded-2xl bg-[#ba1a1a]/10 text-[#ba1a1a] flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">
                    {purpose === 'in_year' ? 'notification_important' : 'verified'}
                  </span>
                </span>
                <div>
                  <div className="text-[11px] font-extrabold text-[#ba1a1a] uppercase tracking-wider">
                    {purpose === 'in_year' ? 'SIGNAL PRIORITY · จุดค้างเร่งด่วน' : 'POLICY VERDICT · สรุปข้อเสนอปี 2570'}
                  </div>
                  <div className="text-sm sm:text-base font-black text-[#181c20]">
                    {purpose === 'in_year'
                      ? `มีโครงการค้าง Smart Office รวม ${formatCount(slaAgingFaculty.total, 'รายการ')}`
                      : `แนะนำปรับลดกรอบงบปี 2570 จำนวน ${yearEndPolicy.reduceCount} หน่วย และคง/เพิ่มกรอบสำหรับ ${yearEndPolicy.increaseCount + yearEndPolicy.maintainCount} หน่วยต้นแบบ`}
                  </div>
                </div>
              </div>
              <span className="text-xs font-extrabold text-[#e87722] shrink-0">
                ดูรายละเอียด
              </span>
            </section>

            {/* ACT 2: SPACIOUS BUDGET NARRATIVE CHART STAGE */}
            <section
              id="l1-act-story"
              className="pres-chapter-reveal bg-white rounded-[30px] p-6 sm:p-8 border border-[#ddc1b2]/55 shadow-xs space-y-6"
            >
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#ebeef3] pb-5">
                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-black text-[#181c20]">
                    {purpose === 'year_end'
                      ? l1ChartKind === 'donut_radar'
                        ? 'สมดุลยุทธศาสตร์ EdPEx & สัดส่วนงบทั้งปี'
                        : `กรอบอนุมัติ ใช้จริง และอัตราเบิกจ่ายย้อนหลัง ${historySpan} ปี`
                      : l1ChartKind === 'area_scurve'
                      ? 'แผน vs จ่ายจริง (ต.ค. 68 – ก.ย. 69)'
                      : l1ChartKind === 'composed_yoy'
                      ? 'จ่ายจริงรายเดือนเทียบฐานปีก่อน'
                      : 'สัดส่วน 5 กลุ่มยุทธศาสตร์ & สมดุลเป้าหมาย'}
                  </h2>
                </div>

                {/* Warm Pill Switcher */}
                <div className="inline-flex p-1 bg-[#f7f4f0] border border-[#ddc1b2]/40 rounded-full text-xs font-bold shrink-0">
                  {(
                    [
                      { id: 'area_scurve', label: purpose === 'year_end' ? 'แนวโน้มหลายปี' : 'เส้น' },
                      { id: 'composed_yoy', label: 'แท่ง' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setL1ChartKind(opt.id)}
                      className={`px-4 py-1.5 rounded-full cursor-pointer transition-all ${
                        l1ChartKind === opt.id
                          ? 'bg-[#e87722] text-white shadow-xs'
                          : 'text-[#564337] hover:text-[#994700]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8">
                  {l1ChartKind === 'donut_radar' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center min-h-[300px]">
                      <div className="flex flex-col items-center justify-center">
                        <div className="relative w-full h-[230px]">
                          <ResponsiveContainer width="100%" height={230}>
                            <PieChart>
                              <Pie
                                data={strategicVisualData}
                                dataKey="value"
                                nameKey="name"
                                innerRadius={60}
                                outerRadius={92}
                                paddingAngle={3}
                                isAnimationActive={false}
                                onMouseEnter={(_, i) => setHoveredPieIndex(i)}
                                onMouseLeave={() => setHoveredPieIndex(null)}
                              >
                                {strategicVisualData.map((entry, idx) => (
                                  <Cell
                                    key={entry.id}
                                    fill={entry.color}
                                    opacity={hoveredPieIndex === null || hoveredPieIndex === idx ? 1 : 0.4}
                                  />
                                ))}
                              </Pie>
                              <Tooltip formatter={(v: any, n: any) => [formatMoney(Number(v)), n]} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                            <span className="text-lg font-black text-[#181c20] tabular-nums">
                              {strategicVisualData.length} ด้าน
                            </span>
                            <span className="text-[11px] font-bold text-[#79564b]">ยุทธศาสตร์</span>
                          </div>
                        </div>
                        <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs mt-1">
                          {strategicVisualData.map((s) => (
                            <span key={s.id} className="inline-flex items-center gap-1.5 font-bold text-[#564337]">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                              {s.code}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="h-[290px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <RadarChart data={strategicVisualData} outerRadius="70%">
                            <PolarGrid stroke="#e5e8ee" />
                            <PolarAngleAxis dataKey="code" tick={{ fontSize: 12, fill: '#181c20', fontWeight: 800 }} />
                            <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 9.5, fill: '#79564b' }} />
                            <Radar name="เป้าหมาย (%)" dataKey="targetPct" stroke="#f3b27a" fill="#f3b27a" fillOpacity={0.22} isAnimationActive={false} />
                            <Radar name="เบิกจริง (%)" dataKey="pct" stroke="#366847" fill="#366847" fillOpacity={0.45} isAnimationActive={false} />
                            <Tooltip formatter={(v: any, n: any) => [`${Number(v).toFixed(2)}%`, n]} />
                          </RadarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  ) : purpose === 'year_end' ? (
                    <div className="space-y-3">
                      <div className="flex justify-end">
                        <div className="inline-flex p-0.5 bg-[#f7f4f0] border border-[#ddc1b2]/50 rounded-full text-xs font-bold">
                          {([3, 5] as const).map((span) => (
                            <button
                              key={span}
                              onClick={() => setHistorySpan(span)}
                              className={`px-3 py-1 rounded-full cursor-pointer ${
                                historySpan === span ? 'bg-[#366847] text-white' : 'text-[#564337]'
                              }`}
                            >
                              {span} ปี
                            </button>
                          ))}
                        </div>
                      </div>
                      <ResponsiveContainer width="100%" height={280}>
                        <ComposedChart data={historyData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f4f9" vertical={false} />
                          <XAxis dataKey="fiscalYear" tick={{ fontSize: 12, fill: '#564337', fontWeight: 700 }} axisLine={false} tickLine={false} />
                          <YAxis yAxisId="left" tickFormatter={(v) => `${(v / 1000000).toFixed(0)}M`} tick={{ fontSize: 11, fill: '#79564b' }} axisLine={false} tickLine={false} width={44} />
                          <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11, fill: '#e87722' }} axisLine={false} tickLine={false} width={40} />
                          <Tooltip
                            formatter={(v: any, name: any) =>
                              String(name).includes('%') ? [formatPercent(Number(v)), name] : [formatMoney(Number(v)), name]
                            }
                          />
                          <Bar yAxisId="left" dataKey="approvedPlan" name="กรอบอนุมัติ" fill="#e2d9d3" radius={[8, 8, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                          <Bar yAxisId="left" dataKey="actualSpent" name="ใช้จริง" fill="#366847" radius={[8, 8, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                          <Line yAxisId="right" type="monotone" dataKey="utilizationRate" name="อัตราเบิกจ่าย %" stroke="#e87722" strokeWidth={3} dot={{ r: 4.5, fill: '#e87722' }} isAnimationActive={false} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  ) : l1ChartKind === 'area_scurve' ? (
                    <ResponsiveContainer width="100%" height={305}>
                      <AreaChart data={MONTHLY_DISBURSEMENT_TREND}>
                        <defs>
                          <linearGradient id="presPlanArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#e87722" stopOpacity={0.28} />
                            <stop offset="95%" stopColor="#e87722" stopOpacity={0.02} />
                          </linearGradient>
                          <linearGradient id="presActualArea" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#366847" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#366847" stopOpacity={0.04} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f4f9" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 11.5, fill: '#564337' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`} tick={{ fontSize: 11, fill: '#79564b' }} axisLine={false} tickLine={false} width={44} />
                        <Tooltip
                          formatter={(v: any, name: any) =>
                            v === null || v === undefined ? ['งวดอนาคต (Planned Only)', name] : [formatMoney(Number(v)), name]
                          }
                        />
                        <ReferenceLine x="มิ.ย. 69" stroke="#994700" strokeDasharray="4 4" label={{ value: 'ปัจจุบัน', position: 'top', fontSize: 11, fill: '#994700', fontWeight: 700 }} />
                        <Area type="monotone" dataKey="plan" name="แผนสะสม" stroke="#e87722" strokeWidth={2.5} strokeDasharray="5 3" fill="url(#presPlanArea)" isAnimationActive={false} />
                        <Area type="monotone" dataKey="actual" name="เบิกจ่ายจริงสะสม" stroke="#366847" strokeWidth={3} fill="url(#presActualArea)" dot={{ r: 3.5, fill: '#366847' }} connectNulls={false} isAnimationActive={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  ) : (
                    <ResponsiveContainer width="100%" height={305}>
                      <ComposedChart data={MONTHLY_DISBURSEMENT_TREND} barGap={3}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f4f9" vertical={false} />
                        <XAxis dataKey="month" tick={{ fontSize: 11.5, fill: '#564337' }} axisLine={false} tickLine={false} />
                        <YAxis tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`} tick={{ fontSize: 11, fill: '#79564b' }} axisLine={false} tickLine={false} width={44} />
                        <Tooltip
                          formatter={(v: any, name: any) =>
                            v === null || v === undefined ? ['งวดอนาคต (Planned Only)', name] : [formatMoney(Number(v)), name]
                          }
                        />
                        <Bar dataKey="monthlyPlan" name="แผนเดือนนี้" fill="#f3b27a" radius={[5, 5, 0, 0]} maxBarSize={18} isAnimationActive={false} />
                        <Bar dataKey="monthlyActual" name="จ่ายจริงเดือนนี้" fill="#366847" radius={[5, 5, 0, 0]} maxBarSize={18} isAnimationActive={false} />
                        <Line type="monotone" dataKey="lastYearActual" name="จ่ายจริงปี 2568" stroke="#994700" strokeWidth={2.2} strokeDasharray="4 3" dot={{ r: 2.5 }} isAnimationActive={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  )}
                </div>

                {/* Highlight Narrative Key Finding (Large Headline Figure + Smaller Subordinate Context) */}
                <div className="lg:col-span-4 space-y-4 lg:border-l lg:border-[#ebeef3] lg:pl-6">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fff3e6] text-[#994700] text-[11px] font-extrabold">
                    <span className="material-symbols-outlined text-[14px]">auto_stories</span>
                    ข้อสรุปสำคัญจากกราฟนี้
                  </div>

                  <div>
                    <div className="text-[11px] font-bold text-[#79564b]">
                      {purpose === 'in_year' ? 'งวดอนาคต Q4 (Planned Only)' : 'ยอดส่งคืนงบกลางสะสมทั้งปี'}
                    </div>
                    <div className="text-2xl sm:text-3xl font-black text-[#e87722] mt-0.5 tabular-nums">
                      {purpose === 'in_year'
                        ? formatMoney(futurePlannedRemaining)
                        : formatMoney(CENTRAL_RESERVE_BREAKDOWN.returnedToCentral)}
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-[#564337] leading-relaxed">
                    {purpose === 'in_year'
                      ? l1ChartKind === 'donut_radar'
                        ? 'สัดส่วนงบประมาณกระจายตาม 5 พันธกิจหลักของคณะ โดยด้านวิจัยและนวัตกรรมยังมีช่องว่างให้เร่งเบิกจ่าย'
                        : 'เส้นสีเขียวแสดงผลเบิกจ่ายจริง 9 เดือนแรก ส่วนเส้นประสีส้มตั้งแต่ ก.ค. เป็นต้นไปคือแผนล่วงหน้า ไม่นำไปปะปนกับยอดจ่ายจริง'
                      : 'แนวโน้ม 5 ปีย้อนหลังสะท้อนวินัยการเบิกจ่ายที่สม่ำเสมอ พร้อมข้อมูลรองรับการพิจารณาจัดสรรกรอบงบปี 2570'}
                  </p>

                  <div className="space-y-2 pt-3 border-t border-[#ebeef3] text-xs">
                    {purpose === 'in_year' ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-[#79564b]">อัตราเบิกจ่าย YTD (ต.ค.–มิ.ย.)</span>
                          <strong className="text-[#1d5031] tabular-nums">{formatPercent(currentElapsedYtd.pct)}</strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#79564b]">ค้างเอกสาร Smart Office</span>
                          <strong className="text-[#ba1a1a] tabular-nums">{formatCount(slaAgingFaculty.total, 'เรื่อง')}</strong>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-[#79564b]">สำเร็จ On Cost · On Time</span>
                          <strong className="text-[#1d5031] tabular-nums">
                            {fullYearHealth.onCostOnTimeCount} / {projects.length} โครงการ
                          </strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#79564b]">ข้อเสนอปี 2570</span>
                          <strong className="text-[#564337] tabular-nums">
                            คง/เพิ่ม {yearEndPolicy.increaseCount + yearEndPolicy.maintainCount} • ลด {yearEndPolicy.reduceCount} หน่วย
                          </strong>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* ACT 3: ASYMMETRIC LEADERSHIP SPOTLIGHT */}
            <section
              id="l1-act-portfolios"
              className="pres-chapter-reveal bg-white rounded-[30px] p-6 sm:p-8 border border-[#ddc1b2]/55 shadow-xs space-y-5"
            >
              <div className="border-b border-[#ebeef3] pb-4">
                <h2 className="text-xl sm:text-2xl font-black text-[#181c20]">
                  เลือกดูงานของรองคณบดีแต่ละฝ่าย
                </h2>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                {/* FEATURED PRIMARY PORTFOLIO SPOTLIGHT (6 Cols, Warm Highlight Gradient, Larger Hierarchy!) */}
                <TiltInteractiveCard
                  onClick={() => handleOpenPortfolioLayer2(leadPortfolio.id)}
                  glowColor="rgba(232, 119, 34, 0.16)"
                  className="lg:col-span-6 rounded-[28px] border-2 border-[#e87722]/45 hover:border-[#e87722] shadow-sm group"
                  style={{
                    background: 'linear-gradient(135deg, #fff5eb 0%, #ffffff 70%)',
                  }}
                >
                  <div className="p-6 sm:p-7 flex flex-col justify-between h-full space-y-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e87722] text-white text-[10.5px] font-extrabold">
                          <span>สายงานหลัก · {leadPortfolio.indexNum}</span>
                          <span>• {formatCount(leadPortfolio.unitCodes.length, 'ส่วนงาน')}</span>
                        </span>
                        <h3 className="text-xl sm:text-2xl font-black text-[#181c20] group-hover:text-[#e87722] transition-colors leading-snug">
                          {leadPortfolio.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#79564b] font-semibold">
                          {leadPortfolio.viceDeanName}
                        </p>
                      </div>

                      <CircularRingGauge
                        pct={leadPortfolio.pct}
                        size={92}
                        strokeWidth={8}
                        color="#e87722"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="text-[11px] font-bold text-[#79564b]">เบิกจ่ายสะสมสายงานหลัก</div>
                      <div className="text-3xl font-black text-[#e87722] tabular-nums">
                        {formatMoney(leadPortfolio.spent)}
                      </div>
                      <div className="text-xs text-[#564337] tabular-nums">
                        จากกรอบสายงานทั้งหมด {formatMoney(leadPortfolio.allocated)}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[#ddc1b2]/45 flex items-center justify-start text-xs">
                      <span className="px-3 py-1 rounded-full bg-[#ffdad6] text-[#ba1a1a] font-extrabold">
                        ค้างตรวจรับ {formatCount(leadPortfolio.agingCount, 'เรื่อง')}
                      </span>
                    </div>
                  </div>
                </TiltInteractiveCard>

                {/* SUPPORTING 2 PORTFOLIOS (3 Cols Each — Cleanly Subordinate Visual Weight) */}
                <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {secondaryPortfolios.map((pf) => (
                    <TiltInteractiveCard
                      key={pf.id}
                      onClick={() => handleOpenPortfolioLayer2(pf.id)}
                      glowColor="rgba(54, 104, 71, 0.14)"
                      className="bg-white rounded-[26px] border border-[#ddc1b2]/55 hover:border-[#366847] shadow-xs group flex flex-col justify-between"
                    >
                      <div className="h-1.5 w-full" style={{ backgroundColor: pf.accentColor }} />
                      <div className="p-5 flex flex-col justify-between h-full space-y-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-1">
                            <span className="text-xs font-black text-[#b58d80]">{pf.indexNum}</span>
                            <h3 className="text-base font-black text-[#181c20] group-hover:text-[#366847] transition-colors leading-snug">
                              {pf.title}
                            </h3>
                            <p className="text-[11.5px] text-[#79564b]">
                              {pf.viceDeanName} • {formatCount(pf.unitCodes.length, 'ส่วนงาน')}
                            </p>
                          </div>

                          <CircularRingGauge
                            pct={pf.pct}
                            size={60}
                            strokeWidth={5.5}
                            color={pf.accentColor}
                          />
                        </div>

                        <div className="pt-3 border-t border-[#ebeef3] space-y-2 text-xs">
                          <div className="font-black text-base text-[#181c20] tabular-nums">
                            {formatMoney(pf.spent)}
                          </div>
                          <div className="text-[11px] text-[#79564b] tabular-nums">
                            จากกรอบ {formatMoney(pf.allocated, false)}
                          </div>
                          <div className="flex items-center justify-start pt-1">
                            <span className="px-2 py-0.5 rounded-full bg-[#ffdad6] text-[#ba1a1a] text-[10.5px] font-bold">
                              ค้าง {formatCount(pf.agingCount, 'เรื่อง')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </TiltInteractiveCard>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* =================================================================
         * LAYER 2: PORTFOLIO BRIEFING (Warm Luminous Banner + Clear Metric Priority)
         * ================================================================= */}
        {layer === 2 && (
          <div key={`L2-${activePortfolio.id}-${selectedUnitCode}-${navDirection}`} className={`space-y-7 ${stageTransitionClass}`}>
            {/* Warm Luminous Portfolio Spotlight Header (NO Black!) */}
            <section
              className="rounded-[32px] p-6 sm:p-8 border border-[#ddc1b2]/65 shadow-sm relative overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, #fff5eb 0%, #ffffff 55%, #f1f8f3 100%)',
              }}
            >
              <div className="space-y-5">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2">
                    <button
                      onClick={() => goToLayer(1)}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#e87722] hover:underline cursor-pointer"
                    >
                      กลับบทที่ 1 · ภาพรวมระดับคณะ
                    </button>
                    <h1 className="text-2xl sm:text-3xl font-black text-[#181c20] leading-tight">
                      {selectedUnitCode === 'ALL'
                        ? activePortfolio.title
                        : `${
                            INITIAL_DEPARTMENTS.find((d) => d.code === selectedUnitCode)?.name || selectedUnitCode
                          } (${selectedUnitCode})`}
                    </h1>
                    <p className="text-xs sm:text-sm text-[#79564b]">
                      ผู้รับผิดชอบสายงาน: <strong className="text-[#181c20]">{activePortfolio.viceDeanName}</strong> • ขอบเขต {formatCount(layer2Projects.length, 'โครงการ')}
                    </p>
                  </div>

                  {/* Portfolio Switcher Pills */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {VICE_DEAN_PORTFOLIOS.map((pf) => (
                      <button
                        key={pf.id}
                        onClick={() => handleOpenPortfolioLayer2(pf.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all ${
                          pf.id === selectedPortfolioId
                            ? 'bg-[#e87722] text-white shadow-xs'
                            : 'bg-white border border-[#ddc1b2]/60 text-[#564337] hover:bg-[#fff3e6]'
                        }`}
                      >
                        {pf.title.replace('รองคณบดี', '')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* TIER-1 Dominated Layout vs Subordinate Supporting Figures */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 border-t border-[#ddc1b2]/45 items-center">
                  <div className="lg:col-span-6 flex items-center gap-5">
                    <CircularRingGauge
                      pct={layer2Summary.pct}
                      size={108}
                      strokeWidth={9}
                      color={activePortfolio.accentColor}
                      label={formatPercent(layer2Summary.pct)}
                    />
                    <div>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[#994700]">
                        เบิกจ่ายจริงสะสม
                      </div>
                      <div className="text-3xl sm:text-4xl font-black text-[#e87722] mt-0.5 tabular-nums">
                        {formatMoney(layer2Summary.spent)}
                      </div>
                      <div className="text-xs text-[#564337] mt-1 tabular-nums">
                        จากกรอบงบรวม <strong>{formatMoney(layer2Summary.allocated)}</strong>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-6 grid grid-cols-2 gap-4 lg:border-l lg:border-[#ddc1b2]/45 lg:pl-6">
                    <div className="p-3.5 rounded-2xl bg-white/90 border border-[#ddc1b2]/50">
                      <div className="text-[11px] font-bold text-[#79564b]">หน่วยเบิกจ่ายต่ำสุดในสายงาน</div>
                      <div className="text-base font-black text-[#ba1a1a] mt-0.5 tabular-nums">
                        {layer2LowestUnit ? `${layer2LowestUnit.code} (${formatPercent(layer2LowestUnit.utilizationPct)})` : 'ไม่มี'}
                      </div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-white/90 border border-[#e87722]/40">
                      <div className="text-[11px] font-bold text-[#79564b]">โครงการค้างเอกสาร &ge;14 วัน</div>
                      <div className="text-base font-black text-[#994700] mt-0.5 tabular-nums">
                        {formatCount(layer2Summary.aging, 'เรื่อง')}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Layer 2 Visual Charts Split (Donut + S-Curve Side-by-Side) */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-6 bg-white rounded-[26px] p-6 border border-[#ddc1b2]/45 shadow-xs space-y-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-black text-[#181c20]">
                      สัดส่วนหมวดรายจ่ายมาตรฐาน (Expense Taxonomy Donut)
                    </h2>
                    <span className="text-xs font-extrabold text-[#366847] tabular-nums">
                      รวม {formatMoney(layer2DonutTotal)}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    <div className="sm:col-span-5 relative h-[175px]">
                      <ResponsiveContainer width="100%" height={175}>
                        <PieChart>
                          <Pie
                            data={layer2ExpenseDonutData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={48}
                            outerRadius={76}
                            paddingAngle={3}
                            isAnimationActive={false}
                            onMouseEnter={(_, i) => setHoveredPieIndex(i)}
                            onMouseLeave={() => setHoveredPieIndex(null)}
                          >
                            {layer2ExpenseDonutData.map((entry, idx) => (
                              <Cell
                                key={entry.subCategory}
                                fill={entry.color}
                                opacity={hoveredPieIndex === null || hoveredPieIndex === idx ? 1 : 0.4}
                              />
                            ))}
                          </Pie>
                          <Tooltip formatter={(v: any, n: any) => [formatMoney(Number(v)), n]} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-sm font-black text-[#181c20]">{layer2ExpenseDonutData.length} หมวด</span>
                        <span className="text-[10px] font-bold text-[#79564b]">รายจ่ายหลัก</span>
                      </div>
                    </div>
                    <div className="sm:col-span-7 space-y-1.5">
                      {layer2ExpenseDonutData.map((ex, idx) => (
                        <div
                          key={ex.subCategory}
                          onMouseEnter={() => setHoveredPieIndex(idx)}
                          onMouseLeave={() => setHoveredPieIndex(null)}
                          className={`flex items-center justify-between gap-2 text-xs px-3 py-1.5 rounded-xl transition-colors ${
                            hoveredPieIndex === idx ? 'bg-[#fff3e6]' : 'bg-[#faf7f4]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: ex.color }} />
                            <span className="font-bold text-[#181c20] truncate">{ex.subCategory}</span>
                          </div>
                          <span className="font-extrabold text-[#366847] tabular-nums shrink-0">
                            {formatMoney(ex.alloc, false)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
              </div>

              <div className="lg:col-span-6 bg-white rounded-[26px] p-6 border border-[#ddc1b2]/45 shadow-xs space-y-3 flex flex-col justify-between">
                <h2 className="text-base font-black text-[#181c20]">
                  เส้นสะสมการใช้งบประมาณเทียบแผน (Cumulative S-Curve)
                </h2>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={layer2CumulativeArea}>
                    <defs>
                      <linearGradient id="l2ActualGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#366847" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#366847" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f4f9" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 10.5, fill: '#564337' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} tick={{ fontSize: 10, fill: '#79564b' }} axisLine={false} tickLine={false} width={40} />
                    <Tooltip formatter={(v: any, n: any) => (v === null ? ['Planned Only', n] : [formatMoney(Number(v)), n])} />
                    <Area type="monotone" dataKey="plan" name="แผนสะสม" stroke="#e87722" strokeDasharray="4 3" fill="none" strokeWidth={2} isAnimationActive={false} />
                    <Area type="monotone" dataKey="actual" name="จ่ายจริงสะสม" stroke="#366847" fill="url(#l2ActualGrad)" strokeWidth={2.5} connectNulls={false} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Asymmetric Featured Project Case + Supporting Projects */}
            <section className="space-y-4">
              <div>
                <h2 className="text-lg font-black text-[#181c20]">
                  โครงการที่ผู้บริหารควรโฟกัสเป็นลำดับแรก
                </h2>
              </div>

              {featuredProject && (
                <TiltInteractiveCard
                  onClick={() => handleOpenProjectLayer3(featuredProject)}
                  className="rounded-[26px] p-6 border-2 border-[#e87722]/60 shadow-sm group"
                  style={{ background: 'linear-gradient(120deg, #fff4eb 0%, #ffffff 65%)' }}
                >
                  {(() => {
                    const diag = getProjectHealthDiagnostic(featuredProject);
                    const req = requests.find(
                      (r) => r.projectCode === featuredProject.code && r.currentStage !== 'erp_cleared' && r.daysPending >= 14
                    );
                    const pct = featuredProject.allocated > 0 ? (featuredProject.spent / featuredProject.allocated) * 100 : 0;
                    return (
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                        <div className="space-y-2 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#e87722] text-white text-[10.5px] font-extrabold">
                              เคสเด่นลำดับ 1 • {featuredProject.code}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#ffdad6] text-[#ba1a1a] text-[10.5px] font-extrabold">
                              {req ? `ค้าง Smart Office ${req.daysPending} วัน` : diag.shortStatus}
                            </span>
                          </div>
                          <h3 className="text-base sm:text-lg font-black text-[#181c20] group-hover:text-[#e87722] transition-colors">
                            {featuredProject.title}
                          </h3>
                          <p className="text-xs text-[#564337]">
                            {featuredProject.dept} • ใช้จริงแล้ว <strong className="text-[#181c20]">{formatMoney(featuredProject.spent)}</strong> จาก {formatMoney(featuredProject.allocated)}
                          </p>
                        </div>
                        <div className="flex items-center gap-4 shrink-0">
                          <CircularRingGauge
                            pct={pct}
                            size={74}
                            strokeWidth={7}
                            color={diag.isOnCostOnTime ? '#366847' : '#e87722'}
                          />
                          <span className="px-4 py-2 rounded-full bg-[#e87722] text-white text-xs font-extrabold whitespace-nowrap">
                            ดูรายละเอียด
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </TiltInteractiveCard>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {secondaryProjects.map((prj) => {
                  const diag = getProjectHealthDiagnostic(prj);
                  const req = requests.find(
                    (r) => r.projectCode === prj.code && r.currentStage !== 'erp_cleared' && r.daysPending >= 14
                  );
                  const pct = prj.allocated > 0 ? (prj.spent / prj.allocated) * 100 : 0;
                  return (
                    <TiltInteractiveCard
                      key={prj.id}
                      onClick={() => handleOpenProjectLayer3(prj)}
                      className="bg-white rounded-[22px] p-4 border border-[#ddc1b2]/50 hover:border-[#e87722] shadow-xs group"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                req
                                  ? 'bg-[#ffdad6] text-[#ba1a1a]'
                                  : diag.isOnCostOnTime
                                  ? 'bg-[#eef6f0] text-[#1d5031]'
                                  : 'bg-[#fff3e6] text-[#994700]'
                              }`}
                            >
                              {req ? `ค้าง ${req.daysPending} วัน` : diag.shortStatus}
                            </span>
                          </div>
                          <div className="font-bold text-sm text-[#181c20] group-hover:text-[#e87722] line-clamp-2 transition-colors">
                            {prj.title}
                          </div>
                          <div className="text-[11px] text-[#79564b] truncate">{prj.dept}</div>
                        </div>

                        <CircularRingGauge
                          pct={pct}
                          size={52}
                          strokeWidth={5}
                          color={diag.isOnCostOnTime ? '#366847' : '#e87722'}
                        />
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[#ebeef3] flex items-center justify-between text-xs tabular-nums">
                        <span className="text-[#564337]">
                          ใช้จริง <strong className="text-[#181c20]">{formatMoney(prj.spent)}</strong>
                        </span>
                        <span className="font-bold text-[#e87722]">ดูรายละเอียด</span>
                      </div>
                    </TiltInteractiveCard>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {/* =================================================================
         * LAYER 3: SINGLE PROJECT STORY (Warm Spotlight Card + Clear Metric Hierarchy, ZERO Black!)
         * ================================================================= */}
        {layer === 3 && layer3Project && layer3Details && (
          <div key={`L3-${layer3Project.id}-${navDirection}`} className={`space-y-6 ${stageTransitionClass}`}>
            <section
              className="rounded-[32px] p-6 sm:p-8 border border-[#ddc1b2]/65 border-t-4 border-t-[#e87722] shadow-sm space-y-6 relative overflow-hidden"
              style={{
                background: 'linear-gradient(135deg, #fff6ed 0%, #ffffff 55%, #f2f8f4 100%)',
              }}
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
                <div className="space-y-2.5 max-w-3xl">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#ddc1b2]/60 text-[#564337] text-xs font-bold">
                      ไตรมาส {layer3Project.quarter.slice(1)} ({layer3Project.periodLabel || 'ปี 2569'})
                    </span>
                    <span
                      className={`px-3 py-0.5 rounded-full text-xs font-extrabold ${
                        layer3Details.linkedRequest && layer3Details.linkedRequest.daysPending >= 14
                          ? 'bg-[#ffdad6] text-[#ba1a1a]'
                          : layer3Details.diag.isOnCostOnTime
                          ? 'bg-[#eef6f0] text-[#1d5031]'
                          : 'bg-[#fff3e6] text-[#994700]'
                      }`}
                    >
                      {layer3Details.linkedRequest && layer3Details.linkedRequest.daysPending >= 14
                        ? `ค้าง Smart Office ${layer3Details.linkedRequest.daysPending} วัน`
                        : layer3Details.diag.shortStatus}
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-black text-[#181c20] leading-snug">{layer3Project.title}</h1>
                  <p className="text-xs sm:text-sm text-[#564337]">
                    หน่วยงาน: <strong className="text-[#181c20]">{layer3Project.dept}</strong> • ผู้รับผิดชอบ:{' '}
                    <strong className="text-[#181c20]">{layer3Project.head}</strong>
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onOpenProjectModal(layer3Project)}
                      className="px-4 py-2.5 rounded-full bg-white hover:bg-[#fff3e6] border border-[#994700]/45 text-[#994700] text-xs font-extrabold cursor-pointer flex items-center gap-1.5 shadow-2xs"
                    >
                      <span className="material-symbols-outlined text-[16px]">description</span>
                      ดูแบบฟอร์มทางการ
                    </button>
                  </div>
                </div>
              </div>

              {/* CLEAR TIER-1 vs TIER-2 HIERARCHY: Giant Net Available Focus + Subordinate Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 border-t border-[#ddc1b2]/50 items-center">
                <div className="lg:col-span-5 flex items-center gap-5">
                  <CircularRingGauge
                    pct={layer3Details.pct}
                    size={104}
                    strokeWidth={8.5}
                    color={layer3Details.diag.isOnCostOnTime ? '#366847' : '#e87722'}
                  />
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#1d5031]">
                      คงเหลือสุทธิพร้อมใช้จริง (ตัวเลขสำคัญสุด)
                    </div>
                    <div className="text-3xl sm:text-4xl font-black text-[#1d5031] mt-0.5 tabular-nums">
                      {formatMoney(layer3Details.available)}
                    </div>
                  </div>
                </div>

                {/* Smaller Secondary Financial Breakdown */}
                <div className="lg:col-span-7 grid grid-cols-3 gap-3 lg:border-l lg:border-[#ddc1b2]/45 lg:pl-6 tabular-nums">
                  <div className="p-3 rounded-2xl bg-white/85 border border-[#ddc1b2]/40">
                    <div className="text-[11px] font-bold text-[#79564b]">ได้รับจัดสรร</div>
                    <div className="text-sm sm:text-base font-black text-[#181c20] mt-0.5">
                      {formatMoney(layer3Project.allocated)}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-white/85 border border-[#366847]/30">
                    <div className="text-[11px] font-bold text-[#79564b]">เบิกจ่ายจริง ({formatPercent(layer3Details.pct)})</div>
                    <div className="text-sm sm:text-base font-black text-[#366847] mt-0.5">
                      {formatMoney(layer3Project.spent)}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl bg-white/85 border border-[#e87722]/35">
                    <div className="text-[11px] font-bold text-[#79564b]">ผูกพัน PO</div>
                    <div className="text-sm sm:text-base font-black text-[#e87722] mt-0.5">
                      {formatMoney(layer3Details.encumbered)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="h-3.5 w-full rounded-full bg-[#ebeef3] overflow-hidden flex">
                  <div
                    className="h-full bg-[#366847]"
                    style={{ width: `${Math.min(100, layer3Details.pct)}%` }}
                    title="เบิกจ่ายจริง"
                  />
                  <div
                    className="h-full bg-[#e87722]"
                    style={{
                      width: `${
                        layer3Project.allocated > 0
                          ? Math.min(100 - layer3Details.pct, (layer3Details.encumbered / layer3Project.allocated) * 100)
                          : 0
                      }%`,
                    }}
                    title="ผูกพัน PO"
                  />
                </div>
                <div className="flex items-center gap-4 text-[11px] text-[#564337]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#366847]" /> เบิกจ่ายจริง
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#e87722]" /> ผูกพัน PO
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#e2d9d3]" /> คงเหลือ
                  </span>
                </div>
              </div>
            </section>

            {/* Layer 3 Item Donut + Cumulative S-Curve & Highlighted Bottleneck Stepper */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 bg-white rounded-[26px] p-6 border border-[#ddc1b2]/45 shadow-xs space-y-4">
                <div>
                  <h2 className="text-base font-black text-[#181c20]">
                    สัดส่วนค่าใช้จ่ายในโครงการ
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                  <div className="sm:col-span-5 relative h-[220px]">
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie
                          data={layer3Details.items}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={54}
                          outerRadius={84}
                          paddingAngle={3}
                          isAnimationActive={false}
                          onMouseEnter={(_, i) => setHoveredL3PieIndex(i)}
                          onMouseLeave={() => setHoveredL3PieIndex(null)}
                        >
                          {layer3Details.items.map((item, idx) => (
                            <Cell
                              key={item.subCategory}
                              fill={item.color}
                              opacity={hoveredL3PieIndex === null || hoveredL3PieIndex === idx ? 1 : 0.4}
                            />
                          ))}
                        </Pie>
                        <Tooltip formatter={(v: any, n: any) => [formatMoney(Number(v)), n]} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-sm font-black text-[#181c20]">{layer3Details.items.length} รายการ</span>
                      <span className="text-[10px] font-bold text-[#79564b]">งบย่อย</span>
                    </div>
                  </div>

                  <div className="sm:col-span-7 space-y-2">
                    {layer3Details.items.map((item, idx) => (
                      <div
                        key={item.subCategory}
                        onMouseEnter={() => setHoveredL3PieIndex(idx)}
                        onMouseLeave={() => setHoveredL3PieIndex(null)}
                        className={`p-3 rounded-xl border transition-colors text-xs ${
                          hoveredL3PieIndex === idx ? 'bg-[#fff3e6] border-[#e87722]' : 'bg-[#faf7f4] border-[#e5e8ee]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                            <span className="font-bold text-[#181c20] truncate">{item.subCategory}</span>
                          </div>
                          <span className="font-extrabold text-[#366847] tabular-nums shrink-0">
                            {formatMoney(item.spentAmount, false)}
                          </span>
                        </div>
                        <div className="text-[10.5px] text-[#79564b] mt-0.5 tabular-nums pl-4">
                          กรอบงบประมาณ {formatMoney(item.allocatedAmount)} ({Math.round(item.ratio * 100)}%)
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 bg-white rounded-[26px] p-6 border border-[#ddc1b2]/45 shadow-xs space-y-4">
                <div>
                  <h2 className="text-base font-black text-[#181c20]">
                    อัตราการใช้เงินสะสมของโครงการ &amp; สถานะเอกสาร
                  </h2>
                  <p className="text-xs text-[#79564b]">เทียบความคืบหน้าโครงการกับแผนเบิกจ่ายประจำปี</p>
                </div>

                <ResponsiveContainer width="100%" height={135}>
                  <AreaChart data={layer3Details.projectCurve}>
                    <defs>
                      <linearGradient id="l3ActualGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#e87722" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#e87722" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f4f9" vertical={false} />
                    <XAxis dataKey="month" tick={{ fontSize: 10, fill: '#564337' }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} tick={{ fontSize: 9.5, fill: '#79564b' }} axisLine={false} tickLine={false} width={38} />
                    <Tooltip formatter={(v: any, n: any) => (v === null ? ['งวดอนาคต', n] : [formatMoney(Number(v)), n])} />
                    <Area type="monotone" dataKey="plan" name="แผนสะสม" stroke="#366847" strokeDasharray="4 3" fill="none" strokeWidth={2} isAnimationActive={false} />
                    <Area type="monotone" dataKey="actual" name="ใช้จริงสะสม" stroke="#e87722" fill="url(#l3ActualGrad)" strokeWidth={2.5} connectNulls={false} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>

                {layer3Details.linkedRequest ? (
                  <div className="p-4 rounded-2xl bg-[#faf7f4] border border-[#e5e8ee] space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-[#181c20]">{layer3Details.linkedRequest.requestType}</span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#e87722] text-white font-bold text-[11px]">
                        {layer3Details.linkedRequest.statusBadge}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 text-center">
                      {WORKFLOW_STAGES.map((st) => {
                        const activeIdx =
                          WORKFLOW_STAGES.find((x) => x.id === layer3Details.linkedRequest?.currentStage)?.step || 1;
                        const done = st.step < activeIdx || layer3Details.linkedRequest?.currentStage === 'erp_cleared';
                        const cur = st.step === activeIdx && layer3Details.linkedRequest?.currentStage !== 'erp_cleared';
                        return (
                          <div key={st.id} className="space-y-1">
                            <div className={`h-2.5 rounded-full ${done ? 'bg-[#366847]' : cur ? 'bg-[#e87722] ring-2 ring-[#ffdbc8]' : 'bg-[#e2e8f0]'}`} />
                            <div className={`text-[10.5px] leading-tight ${cur ? 'font-black text-[#e87722]' : done ? 'font-bold text-[#1d5031]' : 'font-semibold text-[#79564b]'}`}>
                              {st.shortLabel}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="text-[11.5px] text-[#564337]">
                      หมายเหตุ: {(layer3Details.linkedRequest.officerNote || layer3Details.linkedRequest.reason).replace(/\s*3\s*มิติ/g, '')}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-2xl bg-[#f4fbf6] border border-[#366847]/30 text-xs text-[#1d5031]">
                    <strong>สถานะปัจจุบัน:</strong>{' '}
                    {isProjectClosed(layer3Project) ? 'ปิดโครงการเรียบร้อยแล้วใน CMU ERP' : layer3Details.diag.reasonDetail}
                  </div>
                )}

                {layer3Details.carry && (
                  <div className="p-3.5 rounded-2xl bg-[#fff3e6] border border-[#e87722]/40 text-xs">
                    <strong className="text-[#994700]">ขอเหลื่อมปี: {formatMoney(layer3Details.carry.carryOverAmount)}</strong>{' '}
                    <span className="text-[#564337]">({layer3Details.carry.reason})</span>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Luminous Warm Bottom Story Capsule (Zero arrows) */}
      <div className="max-w-[1320px] mx-auto px-4 sm:px-8 pt-6 flex justify-center">
        <div className="bg-white border border-[#ddc1b2]/70 shadow-sm rounded-full p-1.5 flex items-center gap-1.5">
          {([
            { num: 1 as PresentationLayer, label: 'L1 · ภาพรวม' },
            { num: 2 as PresentationLayer, label: 'L2 · สายงาน' },
            { num: 3 as PresentationLayer, label: 'L3 · โครงการ' },
          ]).map((item) => (
            <button
              key={item.num}
              onClick={() => goToLayer(item.num)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all ${
                layer === item.num
                  ? 'bg-[#e87722] text-white shadow-xs'
                  : 'bg-[#faf7f4] text-[#564337] hover:bg-[#ffdbc8]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
