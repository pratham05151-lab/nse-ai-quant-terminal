import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Brain,
  Cpu,
  Database,
  Gauge,
  Globe2,
  Layers3,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wifi,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { FACTOR_CATALOG, FACTOR_STATUS, answerQuestion, buildFullAnalysis, enrichMarketData, summarizeSectors, topFeatureWeights } from "./factors.js";
import { SECTORS, loadExternalSignals, loadMarketBundle, loadMlSummary, loadResearchSummary, logResearchSnapshot, runMlTraining } from "./marketData.js";

const TABS = [
  { id: "dashboard", label: "Dashboard", icon: Activity },
  { id: "factors", label: "Factor Lab", icon: SlidersHorizontal },
  { id: "analysis", label: "Analyst", icon: Brain },
  { id: "charts", label: "Charts", icon: BarChart3 },
  { id: "readiness", label: "Readiness", icon: ShieldCheck },
  { id: "paper", label: "Paper", icon: TrendingUp },
  { id: "model", label: "Model", icon: Cpu },
];

const STATUS_COLORS = {
  live: "#34d399",
  derived: "#38bdf8",
  proxy: "#fbbf24",
  external: "#94a3b8",
};

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

function fmt(value, digits = 2) {
  if (!Number.isFinite(value)) return "--";
  return value.toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtPrice(value) {
  if (!Number.isFinite(value)) return "INR --";
  if (Math.abs(value) >= 100000) return "INR " + (value / 100000).toFixed(2) + "L";
  if (Math.abs(value) >= 1000) return "INR " + (value / 1000).toFixed(2) + "K";
  return "INR " + fmt(value, 2);
}

function fmtChange(value) {
  if (!Number.isFinite(value)) return "--";
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

function fmtVolume(value) {
  if (!Number.isFinite(value)) return "--";
  if (value >= 10_000_000) return `${(value / 10_000_000).toFixed(2)}Cr`;
  if (value >= 100_000) return `${(value / 100_000).toFixed(2)}L`;
  return value.toLocaleString("en-IN");
}

function formatMacro(market) {
  if (market.key === "usdInr") return fmt(market.current, 2);
  if (["crude", "brent", "gold"].includes(market.key)) return `$${fmt(market.current, 2)}`;
  if (market.current >= 1000) return `${(market.current / 1000).toFixed(1)}K`;
  return fmt(market.current, 2);
}

function miniChartData(stock) {
  return stock.history.slice(-45).map((row) => ({
    date: row.date,
    price: row.close,
  }));
}

function scoreClass(score) {
  if (score >= 70) return "good";
  if (score >= 55) return "watch";
  if (score >= 45) return "neutral";
  return "bad";
}

function fmtMaybePct(value, digits = 1) {
  if (!Number.isFinite(value)) return "n/a";
  return `${(value * 100).toFixed(digits)}%`;
}

function fmtPlainPct(value, digits = 2) {
  if (!Number.isFinite(value)) return "n/a";
  return `${value >= 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="chart-tooltip">
      <div className="tooltip-label">{label || payload[0]?.payload?.date}</div>
      {payload.map((item) => (
        <div key={item.dataKey} className="tooltip-row">
          <span style={{ color: item.color }}>{item.name || item.dataKey}</span>
          <strong>
            {item.dataKey === "volume" ? `${item.value}M` : Number(item.value).toFixed(2)}
          </strong>
        </div>
      ))}
    </div>
  );
}

function TabButton({ tab, active, onClick }) {
  const Icon = tab.icon;

  return (
    <button className={cx("tab-button", active && "active")} onClick={onClick}>
      <Icon size={16} />
      <span>{tab.label}</span>
    </button>
  );
}

function Header({ loading, loadedAt, range, onRangeChange, onRefresh, sourceState }) {
  return (
    <header className="app-header">
      <div className="brand-block">
        <div className="brand-mark">NSE</div>
        <div>
          <h1>NSE AI Quant Terminal</h1>
          <p>Daily data, news impact, walk-forward model, and deploy checks</p>
        </div>
      </div>

      <div className="header-actions">
        <div className={cx("source-pill", sourceState === "live" ? "live" : "mixed")}>
          {sourceState === "live" ? <Wifi size={14} /> : <AlertTriangle size={14} />}
          <span>{sourceState === "live" ? "Yahoo live" : "Fallback active"}</span>
        </div>
        <div className="timestamp">
          Updated {loadedAt ? new Date(loadedAt).toLocaleTimeString("en-IN") : "--"}
        </div>
        <select value={range} onChange={(event) => onRangeChange(event.target.value)} aria-label="History range">
          <option value="3mo">3M</option>
          <option value="6mo">6M</option>
          <option value="1y">1Y</option>
          <option value="2y">2Y</option>
          <option value="5y">5Y</option>
          <option value="max">Max</option>
        </select>
        <button className="icon-button primary" onClick={onRefresh} disabled={loading} title="Refresh Yahoo data">
          <RefreshCw size={16} className={loading ? "spin" : ""} />
        </button>
      </div>
    </header>
  );
}

function MacroStrip({ markets }) {
  return (
    <div className="macro-strip">
      {markets.map((market) => (
        <div className="macro-item" key={market.key}>
          <span>{market.label}</span>
          <strong>{formatMacro(market)}</strong>
          <em className={market.changePct >= 0 ? "positive" : "negative"}>{fmtChange(market.changePct)}</em>
        </div>
      ))}
    </div>
  );
}

function MarketPulse({ stocks, markets }) {
  const bullish = stocks.filter((stock) => stock.recommendation === "Buy" || stock.recommendation === "Strong Buy").length;
  const avoid = stocks.filter((stock) => stock.recommendation === "Avoid" || stock.recommendation === "Reduce").length;
  const avgScore = stocks.reduce((total, stock) => total + stock.compositeScore, 0) / stocks.length;
  const yahooCount = [...stocks, ...markets].filter((item) => item.dataSource === "Yahoo Finance").length;
  const totalCount = stocks.length + markets.length;
  const validatedStocks = stocks.filter((stock) => stock.nextDay.accuracy !== null);
  const modelAccuracy =
    validatedStocks.reduce((total, stock) => total + stock.nextDay.accuracy, 0) / Math.max(1, validatedStocks.length);

  return (
    <section className="pulse-grid">
      <MetricCard icon={TrendingUp} label="Bullish setups" value={bullish} sub={`${avoid} risk-off`} tone="good" />
      <MetricCard icon={Gauge} label="Average factor score" value={avgScore.toFixed(1)} sub="0-100 composite" tone={scoreClass(avgScore)} />
      <MetricCard icon={Activity} label="N+1 direction accuracy" value={validatedStocks.length ? `${(modelAccuracy * 100).toFixed(0)}%` : "n/a"} sub="oldest-to-now validation" tone={modelAccuracy >= 0.54 ? "good" : "watch"} />
      <MetricCard icon={Database} label="Yahoo coverage" value={`${yahooCount}/${totalCount}`} sub="daily chart endpoint" tone={yahooCount === totalCount ? "good" : "watch"} />
    </section>
  );
}

function MetricCard({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className={cx("metric-card", tone)}>
      <Icon size={18} />
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        <em>{sub}</em>
      </div>
    </div>
  );
}

function StockCard({ stock, selected, onSelect }) {
  const sector = SECTORS[stock.sector];
  const changeTone = stock.changePct >= 0 ? "positive" : "negative";
  const gradientId = `spark-${stock.short.replace(/[^a-z0-9]/gi, "")}`;

  return (
    <button className={cx("stock-card", selected && "selected")} style={{ "--sector": sector.color }} onClick={() => onSelect(stock.ticker)}>
      <div className="stock-card-top">
        <div>
          <span className="stock-symbol" style={{ color: sector.color }}>
            {stock.short}
          </span>
          <strong>{stock.name}</strong>
        </div>
        <div className="price-block">
          <span>{fmtPrice(stock.current)}</span>
          <em className={changeTone}>{fmtChange(stock.changePct)}</em>
        </div>
      </div>

      <div className="sparkline">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={miniChartData(stock)} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={sector.color} stopOpacity={0.28} />
                <stop offset="95%" stopColor={sector.color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <Area type="monotone" dataKey="price" stroke={sector.color} strokeWidth={1.5} fill={`url(#${gradientId})`} dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="stock-card-bottom">
        <span className={cx("score-pill", scoreClass(stock.compositeScore))}>{stock.compositeScore.toFixed(0)}</span>
        <span>{stock.recommendation}</span>
        <em>{stock.predictedReturn >= 0 ? "+" : ""}{stock.predictedReturn.toFixed(2)}%</em>
      </div>
    </button>
  );
}

function StockGrid({ stocks, selectedTicker, onSelect }) {
  return (
    <section>
      <div className="section-title">
        <span>NSE Stocks</span>
        <em>{stocks.length} tracked</em>
      </div>
      <div className="stock-grid">
        {stocks.map((stock) => (
          <StockCard key={stock.ticker} stock={stock} selected={stock.ticker === selectedTicker} onSelect={onSelect} />
        ))}
      </div>
    </section>
  );
}

function DetailPanel({ stock }) {
  const sector = SECTORS[stock.sector];
  const historySlice = stock.history.slice(-120);
  const chartData = historySlice.map((row, i) => {
    // Compute rolling 20-period MA from actual history
    const maWindow = historySlice.slice(Math.max(0, i - 19), i + 1);
    const ma20 = maWindow.length >= 20
      ? maWindow.reduce((sum, r) => sum + r.close, 0) / maWindow.length
      : null;
    return {
      date: row.date,
      close: row.close,
      ma20,
    };
  });
  const stats = [
    ["Open", fmtPrice(stock.technical.open)],
    ["High", fmtPrice(stock.technical.high)],
    ["Low", fmtPrice(stock.technical.low)],
    ["Adj close", fmtPrice(stock.technical.adjClose)],
    ["RSI", stock.technical.rsi.toFixed(1)],
    ["MACD", stock.technical.macd.histogram.toFixed(2)],
    ["N+1 target", fmtPrice(stock.predictedClose)],
    ["MAE", stock.nextDay.regressionMaePct === null ? "n/a" : `${stock.nextDay.regressionMaePct.toFixed(2)}%`],
  ];

  return (
    <section className="panel detail-panel">
      <div className="panel-heading">
        <div>
          <span style={{ color: sector.color }}>{stock.short} / {stock.exchangeName}</span>
          <h2>{stock.name}</h2>
        </div>
        <div className="detail-price">
          <strong>{fmtPrice(stock.current)}</strong>
          <em className={stock.changePct >= 0 ? "positive" : "negative"}>{fmtChange(stock.changePct)}</em>
        </div>
      </div>

      <div className="main-chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} axisLine={false} minTickGap={28} />
            <YAxis domain={["dataMin", "dataMax"]} tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} axisLine={false} width={58} tickFormatter={(value) => (value >= 1000 ? `${(value / 1000).toFixed(1)}K` : value.toFixed(0))} />
            <Tooltip content={<CustomTooltip />} />
            <Line type="monotone" dataKey="close" name="Close" stroke={sector.color} strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="ma20" name="MA 20" stroke="#94a3b8" strokeWidth={1} strokeDasharray="4 3" dot={false} connectNulls={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="stat-grid">
        {stats.map(([label, value]) => (
          <div className="stat-tile" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <div className="signal-list">
        {stock.signals.slice(0, 4).map((signal) => (
          <div key={signal}>
            <ShieldCheck size={14} />
            <span>{signal}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function VolumeChart({ stocks }) {
  const data = stocks
    .map((stock) => ({
      name: stock.short,
      volume: Number((stock.volume / 1_000_000).toFixed(2)),
      change: stock.changePct,
    }))
    .sort((a, b) => b.volume - a.volume);

  return (
    <section className="panel compact-panel">
      <div className="panel-title">Volume</div>
      <div className="bar-chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 6, right: 0, left: -22, bottom: 0 }}>
            <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 10, fill: "#64748b" }} tickLine={false} axisLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="volume" name="Volume" radius={[4, 4, 0, 0]}>
              {data.map((item) => (
                <Cell key={item.name} fill={item.change >= 0 ? "#34d399" : "#f87171"} opacity={0.82} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function TopPicks({ stocks }) {
  const picks = stocks.slice().sort((a, b) => b.compositeScore - a.compositeScore).slice(0, 3);

  return (
    <section className="panel compact-panel">
      <div className="panel-title">
        <Sparkles size={15} />
        <span>ML Top Picks</span>
      </div>
      <div className="pick-list">
        {picks.map((stock, index) => {
          const sector = SECTORS[stock.sector];
          return (
            <div className="pick-row" key={stock.ticker}>
              <span className="rank">{index + 1}</span>
              <div>
                <strong style={{ color: sector.color }}>{stock.short}</strong>
                <em>{stock.recommendation} / {stock.confidence.toFixed(0)}% confidence</em>
              </div>
              <span className={stock.predictedReturn >= 0 ? "positive" : "negative"}>
                {stock.predictedReturn >= 0 ? "+" : ""}{stock.predictedReturn.toFixed(2)}%
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function SectorPanel({ stocks }) {
  const sectors = summarizeSectors(stocks);

  return (
    <section className="panel compact-panel">
      <div className="panel-title">
        <Layers3 size={15} />
        <span>Sector Scores</span>
      </div>
      <div className="sector-list">
        {sectors.map((sector) => {
          const meta = SECTORS[sector.sector];
          return (
            <div className="sector-row" key={sector.sector}>
              <div>
                <strong style={{ color: meta.color }}>{meta.label}</strong>
                <span>{sector.leaders.map((stock) => stock.short).join(", ")}</span>
              </div>
              <div>
                <em className={sector.avgChange >= 0 ? "positive" : "negative"}>{fmtChange(sector.avgChange)}</em>
                <span>{sector.avgScore.toFixed(0)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function FeatureImportance({ stock }) {
  const features = topFeatureWeights(stock);

  return (
    <section className="panel compact-panel">
      <div className="panel-title">
        <Brain size={15} />
        <span>Factor Weights</span>
      </div>
      <div className="feature-list">
        {features.map((feature) => (
          <div className="feature-row" key={feature.name}>
            <div>
              <span>{feature.name}</span>
              <em>{(feature.value * 100).toFixed(0)}% weight / score {feature.score.toFixed(0)}</em>
            </div>
            <div className="feature-bar">
              <span style={{ width: `${feature.value * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function FactorScoreRows({ stock }) {
  return (
    <div className="factor-score-list">
      {stock.categoryRows.map((category) => (
        <div className="factor-score-row" key={category.id}>
          <div>
            <strong>{category.name}</strong>
            <span>
              {category.counts.live} live / {category.counts.derived} derived / {category.counts.proxy} proxy / {category.counts.external} external
            </span>
          </div>
          <div className="score-track">
            <span className={scoreClass(category.score)} style={{ width: `${category.score}%` }} />
          </div>
          <em>{category.score.toFixed(0)}</em>
        </div>
      ))}
    </div>
  );
}

function Dashboard({ stocks, markets, selectedTicker, selectedStock, onSelect }) {
  return (
    <main className="page-grid">
      <div className="main-column">
        <MarketPulse stocks={stocks} markets={markets} />
        <StockGrid stocks={stocks} selectedTicker={selectedTicker} onSelect={onSelect} />
        <div className="detail-grid">
          <DetailPanel stock={selectedStock} />
          <VolumeChart stocks={stocks} />
        </div>
      </div>
      <aside className="side-column">
        <TopPicks stocks={stocks} />
        <SectorPanel stocks={stocks} />
        <FeatureImportance stock={selectedStock} />
      </aside>
    </main>
  );
}

function FactorLab({ stock }) {
  return (
    <main className="factor-layout">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>{stock.short} factor scorecard</span>
            <h2>{stock.name}</h2>
          </div>
          <div className="score-badge">
            <strong>{stock.compositeScore.toFixed(1)}</strong>
            <span>{stock.recommendation}</span>
          </div>
        </div>
        <FactorScoreRows stock={stock} />
      </section>

      <section className="factor-catalog">
        {FACTOR_CATALOG.map((category) => (
          <article className="catalog-group" key={category.id}>
            <div className="catalog-head">
              <strong>{category.name}</strong>
              <span>{(category.weight * 100).toFixed(0)}% model weight</span>
            </div>
            <div className="factor-chip-list">
              {category.factors.map(([factor, status]) => (
                <span className="factor-chip" style={{ "--chip": STATUS_COLORS[status] }} key={`${category.id}-${factor}`}>
                  {factor}
                  <em>{FACTOR_STATUS[status]}</em>
                </span>
              ))}
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}

function AnalystPanel({ stocks, markets }) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState(() => [
    {
      role: "assistant",
      content:
        "Quant analyst ready. I am using Yahoo daily OHLCV, derived technicals, live macro symbols, and explicit placeholders for feeds like FinBERT news, FII/DII, options, fundamentals, and alternative data.",
    },
  ]);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const submit = useCallback(
    (override) => {
      const text = (override || input).trim();
      if (!text) return;

      const reply = answerQuestion(text, stocks, markets);
      setMessages((prev) => [...prev, { role: "user", content: text }, { role: "assistant", content: reply }]);
      setInput("");
    },
    [input, markets, stocks],
  );

  const prompts = [
    "Run full analysis",
    "Which bank stock has the best risk/reward?",
    "Compare TCS vs Infosys momentum",
    "Is Reliance bullish or bearish?",
  ];

  return (
    <main className="analysis-layout">
      <section className="panel chat-panel">
        <div className="panel-heading">
          <div>
            <span>Local Quant Analyst</span>
            <h2>Factor-aware stock assistant</h2>
          </div>
          <button className="text-button" onClick={() => submit("Run full analysis")}>
            <Sparkles size={15} />
            Full Analysis
          </button>
        </div>

        <div className="chat-body">
          {messages.map((message, index) => (
            <div className={cx("message-row", message.role)} key={`${message.role}-${index}`}>
              <div className="avatar">{message.role === "assistant" ? <Brain size={15} /> : <Search size={15} />}</div>
              <div className="message-bubble">{message.content}</div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>

        <div className="quick-prompts">
          {prompts.map((prompt) => (
            <button key={prompt} onClick={() => submit(prompt)}>
              {prompt}
            </button>
          ))}
        </div>

        <div className="chat-input">
          <textarea
            rows={2}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            placeholder="Ask about stocks, sectors, signals, risk, or the factor model..."
          />
          <button className="icon-button primary" onClick={() => submit()} disabled={!input.trim()} title="Send">
            <Send size={16} />
          </button>
        </div>
      </section>

      <aside className="side-column">
        <TopPicks stocks={stocks} />
        <section className="panel compact-panel">
          <div className="panel-title">
            <Globe2 size={15} />
            <span>Macro Notes</span>
          </div>
          <div className="analysis-text">{buildFullAnalysis(stocks, markets).split("\n").slice(0, 6).join("\n")}</div>
        </section>
      </aside>
    </main>
  );
}

function ChartsView({ stocks }) {
  return (
    <main>
      <div className="section-title wide">
        <span>Daily Price History</span>
        <em>Yahoo Finance chart endpoint / 1D candles</em>
      </div>
      <div className="chart-grid">
        {stocks.map((stock) => {
          const sector = SECTORS[stock.sector];
          const data = stock.history.slice(-90).map((row) => ({
            date: row.date,
            close: row.close,
            volume: Number((row.volume / 1_000_000).toFixed(2)),
          }));

          return (
            <section className="panel chart-card" key={stock.ticker}>
              <div className="chart-card-head">
                <div>
                  <span style={{ color: sector.color }}>{stock.short}</span>
                  <strong>{stock.name}</strong>
                </div>
                <div>
                  <strong>{fmtPrice(stock.current)}</strong>
                  <em className={stock.changePct >= 0 ? "positive" : "negative"}>{fmtChange(stock.changePct)}</em>
                </div>
              </div>
              <div className="small-chart">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id={`area-${stock.short.replace(/[^a-z0-9]/gi, "")}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={sector.color} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={sector.color} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="date" tick={{ fontSize: 9, fill: "#64748b" }} tickLine={false} axisLine={false} minTickGap={22} />
                    <YAxis domain={["dataMin", "dataMax"]} tick={{ fontSize: 9, fill: "#64748b" }} tickLine={false} axisLine={false} width={46} tickFormatter={(value) => (value >= 1000 ? `${(value / 1000).toFixed(1)}K` : value.toFixed(0))} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area type="monotone" dataKey="close" name="Close" stroke={sector.color} strokeWidth={1.7} fill={`url(#area-${stock.short.replace(/[^a-z0-9]/gi, "")})`} dot={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}

function ReadinessView({ stocks, markets, externalSignals }) {
  const providers = externalSignals?.providers || {};
  const providerRows = [
    ["Yahoo prices", "Public chart endpoint", markets.every((item) => item.dataSource === "Yahoo Finance") ? "live" : "fallback"],
    ["News", providers.news?.name || "No provider", providers.news?.status || "missing_api_key"],
    ["Sentiment", providers.sentiment?.name || "No provider", providers.sentiment?.status || "fallback"],
    ["Fundamentals", providers.fundamentals?.name || "No provider", providers.fundamentals?.status || "missing_api_key"],
    ["Institutional / options", providers.institutional?.name || "No provider", providers.institutional?.status || "missing_api_key"],
    ["Option chain", providers.options?.name || "No provider", providers.options?.status || "missing_api_key"],
  ];
  const latestFlow = externalSignals?.institutional?.latest;
  const options = externalSignals?.options;
  const validationRows = stocks.map((stock) => ({
    ticker: stock.short,
    direction: stock.nextDay.direction,
    probabilityUp: stock.nextDay.probabilityUp,
    accuracy: stock.nextDay.accuracy,
    precision: stock.nextDay.precision,
    recall: stock.nextDay.recall,
    samples: stock.nextDay.sampleSize,
    target: stock.predictedClose,
    predictedReturn: stock.predictedReturn,
    mae: stock.nextDay.regressionMaePct,
    rmse: stock.nextDay.regressionRmsePct,
    regAccuracy: stock.nextDay.regressionDirectionalAccuracy,
    startDate: stock.nextDay.trainingStartDate,
    testDate: stock.nextDay.firstTestDate,
    endDate: stock.nextDay.trainingEndDate,
  }));
  const checklist = [
    ["Backend API", "Added Node production server with health, Yahoo proxy, signals route, cache, security headers, and rate limits."],
    ["API keys", "Add NEWS_API_KEY, FINBERT_ENDPOINT, ALPHA_VANTAGE_API_KEY, and FINNHUB_API_KEY in production for real external feeds."],
    ["Backtesting", "Added N-day to N+1 close regression plus direction validation; do not trust predictions until error and accuracy are stable out-of-sample."],
    ["News impact", "Sector impact is live if news/FinBERT providers are configured; otherwise it uses demo news plus lexical fallback."],
    ["Risk control", "Predictions are probability signals, not trade instructions. Position sizing and stop rules still need broker integration."],
  ];

  return (
    <main className="readiness-layout">
      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>Deployment Readiness</span>
            <h2>Provider and security status</h2>
          </div>
        </div>
        <div className="provider-grid">
          {providerRows.map(([name, provider, status]) => (
            <div className="provider-card" key={name}>
              <strong>{name}</strong>
              <span>{provider}</span>
              <em className={status === "live" ? "positive" : status === "fallback" ? "warning" : "negative"}>{status}</em>
            </div>
          ))}
        </div>
        <div className="live-snapshot-grid">
          <div className="provider-card">
            <strong>FII net</strong>
            <span>{latestFlow?.date || "No live row"}</span>
            <em className={(latestFlow?.fiiNet || 0) >= 0 ? "positive" : "negative"}>
              {Number.isFinite(latestFlow?.fiiNet) ? `${latestFlow.fiiNet.toFixed(0)} Cr` : "n/a"}
            </em>
          </div>
          <div className="provider-card">
            <strong>DII net</strong>
            <span>{latestFlow?.source || "No live row"}</span>
            <em className={(latestFlow?.diiNet || 0) >= 0 ? "positive" : "negative"}>
              {Number.isFinite(latestFlow?.diiNet) ? `${latestFlow.diiNet.toFixed(0)} Cr` : "n/a"}
            </em>
          </div>
          <div className="provider-card">
            <strong>NIFTY PCR</strong>
            <span>{options?.strikes ? `${options.strikes} strikes / ATM ${options.atmStrike || "n/a"}` : "No live option chain"}</span>
            <em className={Number.isFinite(options?.pcr) && options.pcr >= 1 ? "positive" : "warning"}>
              {Number.isFinite(options?.pcr) ? options.pcr.toFixed(2) : "n/a"}
            </em>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>Oldest-to-now Validation</span>
            <h2>N to N+1 price model</h2>
          </div>
        </div>
        <div className="validation-table">
          <div className="validation-head">
            <span>Stock</span>
            <span>Signal</span>
            <span>N+1 target</span>
            <span>Move</span>
            <span>MAE</span>
            <span>Dir acc</span>
            <span>Tests</span>
            <span>History</span>
          </div>
          {validationRows.map((row) => (
            <div className="validation-row" key={row.ticker}>
              <strong>{row.ticker}</strong>
              <span>{row.direction}</span>
              <span>{fmtPrice(row.target)}</span>
              <span>{row.predictedReturn >= 0 ? "+" : ""}{row.predictedReturn.toFixed(2)}%</span>
              <span>{row.mae === null ? "n/a" : `${row.mae.toFixed(2)}%`}</span>
              <span>{row.regAccuracy === null ? "n/a" : `${(row.regAccuracy * 100).toFixed(0)}%`}</span>
              <span>{row.samples}</span>
              <span>{row.startDate || "n/a"} to {row.endDate || "n/a"}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>Sector News Impact</span>
            <h2>Sentiment feed</h2>
          </div>
        </div>
        <div className="news-impact-grid">
          {(externalSignals?.sectorImpact || []).map((row) => (
            <div className="news-impact-card" key={row.sector}>
              <strong>{row.sector.toUpperCase()}</strong>
              <span>{row.count} item{row.count === 1 ? "" : "s"}</span>
              <em className={row.score >= 0.15 ? "positive" : row.score <= -0.15 ? "negative" : "warning"}>
                {(row.score * 100).toFixed(0)}
              </em>
            </div>
          ))}
        </div>
        <div className="news-list">
          {(externalSignals?.news || []).slice(0, 6).map((item) => (
            <article key={`${item.title}-${item.publishedAt}`}>
              <strong>{item.title}</strong>
              <span>{item.source} / {item.sector} / {item.sentiment.label}</span>
            </article>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>Production Checklist</span>
            <h2>What is now added</h2>
          </div>
        </div>
        <div className="checklist">
          {checklist.map(([title, body]) => (
            <div key={title}>
              <ShieldCheck size={15} />
              <span>
                <strong>{title}</strong>
                {body}
              </span>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function PaperTradingView({ researchSummary }) {
  const summary = researchSummary || {};
  const overall = summary.overall || {};
  const storage = summary.storage || {};
  const bySymbol = summary.bySymbol || [];
  const imports = summary.imports || [];
  const recentEvaluations = summary.recentEvaluations || [];

  return (
    <main className="paper-layout">
      <section className="pulse-grid">
        <MetricCard icon={Database} label="Logged predictions" value={storage.predictions || 0} sub={`${storage.evaluations || 0} evaluated`} tone="neutral" />
        <MetricCard icon={Activity} label="Live hit rate" value={fmtMaybePct(overall.hitRate, 0)} sub="logged N+1 outcomes" tone={(overall.hitRate || 0) >= 0.54 ? "good" : "watch"} />
        <MetricCard icon={Gauge} label="Avg error" value={overall.mae === null || overall.mae === undefined ? "n/a" : `${overall.mae.toFixed(2)}%`} sub="return MAE" tone="watch" />
        <MetricCard icon={TrendingUp} label="Paper P&L" value={fmtPlainPct(overall.paperPnlPct || 0, 2)} sub={`DD ${Number.isFinite(overall.maxDrawdownPct) ? overall.maxDrawdownPct.toFixed(2) : "0.00"}%`} tone={(overall.paperPnlPct || 0) >= 0 ? "good" : "bad"} />
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>Paper Trading</span>
            <h2>Per-stock live tracking</h2>
          </div>
        </div>
        <div className="paper-table">
          <div className="paper-head">
            <span>Stock</span>
            <span>Pred</span>
            <span>Eval</span>
            <span>Hit</span>
            <span>MAE</span>
            <span>P&L</span>
            <span>Win</span>
            <span>Tgt/SL</span>
            <span>DD</span>
          </div>
          {bySymbol.length ? (
            bySymbol.map((row) => (
              <div className="paper-row" key={row.symbol}>
                <strong>{row.short}</strong>
                <span>{row.predictions}</span>
                <span>{row.evaluated}</span>
                <span>{fmtMaybePct(row.hitRate, 0)}</span>
                <span>{row.mae === null ? "n/a" : `${row.mae.toFixed(2)}%`}</span>
                <span className={(row.paperPnlPct || 0) >= 0 ? "positive" : "negative"}>{fmtPlainPct(row.paperPnlPct || 0, 2)}</span>
                <span>{fmtMaybePct(row.winRate, 0)}</span>
                <span>{row.targetHits}/{row.stopHits}</span>
                <span>{row.maxDrawdownPct.toFixed(2)}%</span>
              </div>
            ))
          ) : (
            <div className="empty-note">Refresh the dashboard once per trading day to start building live paper-trading accuracy.</div>
          )}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>Historical Imports</span>
            <h2>Optional accuracy boosters</h2>
          </div>
        </div>
        <div className="provider-grid">
          {imports.map((item) => (
            <div className="provider-card" key={item.file}>
              <strong>{item.file}</strong>
              <span>{item.exists ? item.headers : "Place CSV in data/imports"}</span>
              <em className={item.exists && item.rows ? "positive" : "warning"}>{item.exists ? `${item.rows} rows` : "missing"}</em>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>Recent Outcomes</span>
            <h2>Prediction vs actual</h2>
          </div>
        </div>
        <div className="paper-table">
          <div className="paper-head outcome-head">
            <span>Stock</span>
            <span>Pred date</span>
            <span>Actual date</span>
            <span>Signal</span>
            <span>Actual</span>
            <span>Error</span>
            <span>Trade</span>
          </div>
          {recentEvaluations.length ? (
            recentEvaluations.map((row) => (
              <div className="paper-row outcome-row" key={row.id}>
                <strong>{row.short}</strong>
                <span>{row.predictionDate}</span>
                <span>{row.actualDate}</span>
                <span className={row.hit ? "positive" : "negative"}>{row.predictedDirection}</span>
                <span>{fmtPlainPct(row.actualReturnPct, 2)}</span>
                <span>{row.returnErrorPct.toFixed(2)}%</span>
                <span>{row.paperTrade ? `${row.paperTrade.result} ${fmtPlainPct(row.paperTrade.pnlPct, 2)}` : "n/a"}</span>
              </div>
            ))
          ) : (
            <div className="empty-note">Outcomes appear after a later refresh has a newer market date than a saved prediction.</div>
          )}
        </div>
      </section>
    </main>
  );
}

function ModelPerformanceView({ mlSummary, onTrain, training, error }) {
  const report = mlSummary?.report;
  const validation = report?.validation || {};
  const paper = validation.paper || {};
  const latest = mlSummary?.latestPredictions?.length ? mlSummary.latestPredictions : report?.latestPredictions || [];
  const files = mlSummary?.files || [];
  const bySymbol = validation.bySymbol || [];
  const trained = Boolean(report?.ok);

  return (
    <main className="model-layout">
      <section className="panel model-hero">
        <div className="panel-heading">
          <div>
            <span>Backend ML Pipeline</span>
            <h2>{trained ? `${report.backend} / ${report.modelVersion}` : "No trained backend model yet"}</h2>
          </div>
          <button className="text-button" onClick={onTrain} disabled={training} title="Build features and train backend model">
            <RefreshCw size={15} className={training ? "spin" : ""} />
            <span>{training ? "Training" : "Run Training"}</span>
          </button>
        </div>
        <div className="analysis-text">
          {trained
            ? `Dataset ${report.rows} rows across ${report.symbols} symbols from ${report.dateRange?.start} to ${report.dateRange?.end}. Validation is time-ordered walk-forward, so it does not use random future-leaking splits.`
            : `Run backend training to create data/ml/features.csv, model_report.json, latest_predictions.json, and a model card. Install requirements-ml.txt when you want XGBoost or LightGBM instead of the built-in baseline.`}
        </div>
        {error && (
          <div className="model-error">
            <AlertTriangle size={15} />
            <span>{error}</span>
          </div>
        )}
      </section>

      <section className="pulse-grid">
        <MetricCard icon={Database} label="Feature rows" value={trained ? report.rows : "n/a"} sub={`${report?.dateRange?.tradingDates || 0} trading dates`} tone="neutral" />
        <MetricCard icon={Activity} label="Walk-forward hit" value={fmtMaybePct(validation.hitRate, 0)} sub={`${validation.samples || 0} scored rows`} tone={(validation.hitRate || 0) >= 0.54 ? "good" : "watch"} />
        <MetricCard icon={Gauge} label="Return MAE" value={Number.isFinite(validation.maePct) ? `${validation.maePct.toFixed(2)}%` : "n/a"} sub="next-day return error" tone="watch" />
        <MetricCard icon={TrendingUp} label="Expectancy" value={fmtPlainPct(paper.expectancyPct || 0, 2)} sub={`Sharpe ${Number.isFinite(paper.sharpeApprox) ? paper.sharpeApprox.toFixed(2) : "0.00"}`} tone={(paper.expectancyPct || 0) >= 0 ? "good" : "bad"} />
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>Profitability Validation</span>
            <h2>Accuracy plus trade quality</h2>
          </div>
        </div>
        <div className="model-grid">
          {[
            ["Paper P&L", fmtPlainPct(paper.paperPnlPct || 0, 2)],
            ["Win rate", fmtMaybePct(paper.winRate, 0)],
            ["Average win", fmtPlainPct(paper.averageWinPct || 0, 2)],
            ["Average loss", fmtPlainPct(paper.averageLossPct || 0, 2)],
            ["Max drawdown", `${Number.isFinite(paper.maxDrawdownPct) ? paper.maxDrawdownPct.toFixed(2) : "0.00"}%`],
            ["Target hit", fmtMaybePct(paper.targetHitRate, 0)],
            ["Stop hit", fmtMaybePct(paper.stopHitRate, 0)],
            ["Exposure", fmtMaybePct(paper.exposure, 0)],
          ].map(([label, value]) => (
            <div className="provider-card" key={label}>
              <strong>{label}</strong>
              <span>walk-forward paper simulation</span>
              <em>{value}</em>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>Latest Backend Predictions</span>
            <h2>N+1 direction and return</h2>
          </div>
        </div>
        <div className="model-table">
          <div className="model-head latest-head">
            <span>Stock</span>
            <span>Date</span>
            <span>Direction</span>
            <span>Prob Up</span>
            <span>Pred Return</span>
            <span>Target</span>
            <span>Backend</span>
          </div>
          {latest.length ? (
            latest.map((row) => (
              <div className="model-row latest-row" key={row.symbol}>
                <strong>{row.short || row.symbol}</strong>
                <span>{row.date}</span>
                <span className={row.direction === "Up" ? "positive" : row.direction === "Down" ? "negative" : "warning"}>{row.direction}</span>
                <span>{fmtMaybePct(row.probabilityUp, 0)}</span>
                <span className={(row.predictedReturnPct || 0) >= 0 ? "positive" : "negative"}>{fmtPlainPct(row.predictedReturnPct || 0, 2)}</span>
                <span>{fmtPrice(row.predictedClose)}</span>
                <span>{row.backend}</span>
              </div>
            ))
          ) : (
            <div className="empty-note">No backend predictions yet. Use Run Training or run npm run ml:train.</div>
          )}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>Per-stock Validation</span>
            <h2>Where the model is helping or hurting</h2>
          </div>
        </div>
        <div className="model-table">
          <div className="model-head symbol-head">
            <span>Stock</span>
            <span>Samples</span>
            <span>Hit</span>
            <span>MAE</span>
            <span>Trades</span>
            <span>P&L</span>
            <span>Expectancy</span>
          </div>
          {bySymbol.length ? (
            bySymbol.map((row) => (
              <div className="model-row symbol-row" key={row.symbol}>
                <strong>{row.short || row.symbol}</strong>
                <span>{row.samples}</span>
                <span>{fmtMaybePct(row.hitRate, 0)}</span>
                <span>{Number.isFinite(row.maePct) ? `${row.maePct.toFixed(2)}%` : "n/a"}</span>
                <span>{row.trades}</span>
                <span className={(row.paperPnlPct || 0) >= 0 ? "positive" : "negative"}>{fmtPlainPct(row.paperPnlPct || 0, 2)}</span>
                <span>{fmtPlainPct(row.expectancyPct || 0, 2)}</span>
              </div>
            ))
          ) : (
            <div className="empty-note">Per-stock validation appears after backend training completes.</div>
          )}
        </div>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <span>Artifacts</span>
            <h2>Dataset, backtest, model card</h2>
          </div>
        </div>
        <div className="provider-grid">
          {files.map((item) => (
            <div className="provider-card" key={item.file}>
              <strong>{item.file}</strong>
              <span>{item.exists ? item.updatedAt : "created after training"}</span>
              <em className={item.exists ? "positive" : "warning"}>{item.exists ? `${Math.round(item.bytes / 1024)} KB` : "missing"}</em>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

function compactScoreMap(scores = {}) {
  return Object.fromEntries(
    Object.entries(scores).map(([key, value]) => [
      key,
      {
        score: Number.isFinite(value?.score) ? value.score : null,
      },
    ]),
  );
}

function compactResearchStocks(stocks) {
  return stocks.map((stock) => ({
    ticker: stock.ticker,
    short: stock.short,
    name: stock.name,
    sector: stock.sector,
    lastDate: stock.lastDate,
    current: stock.current,
    volume: stock.volume,
    predictedClose: stock.predictedClose,
    predictedReturn: stock.predictedReturn,
    confidence: stock.confidence,
    compositeScore: stock.compositeScore,
    recommendation: stock.recommendation,
    technical: {
      open: stock.technical?.open,
      high: stock.technical?.high,
      low: stock.technical?.low,
    },
    nextDay: {
      provider: stock.nextDay?.provider,
      direction: stock.nextDay?.direction,
      probabilityUp: stock.nextDay?.probabilityUp,
      regressionMaePct: stock.nextDay?.regressionMaePct,
      regressionRmsePct: stock.nextDay?.regressionRmsePct,
      regressionDirectionalAccuracy: stock.nextDay?.regressionDirectionalAccuracy,
      testSize: stock.nextDay?.testSize,
      trainingStartDate: stock.nextDay?.trainingStartDate,
      trainingEndDate: stock.nextDay?.trainingEndDate,
    },
    scores: compactScoreMap(stock.scores),
  }));
}

function compactResearchMarkets(markets) {
  return markets.map((market) => ({
    key: market.key,
    label: market.label,
    ticker: market.ticker,
    current: market.current,
    changePct: market.changePct,
    dataSource: market.dataSource,
    lastDate: market.lastDate,
  }));
}

function compactExternalSignals(externalSignals) {
  if (!externalSignals) return null;

  return {
    loadedAt: externalSignals.loadedAt,
    providers: externalSignals.providers || {},
    institutional: externalSignals.institutional || null,
    options: externalSignals.options || null,
    sectorImpact: externalSignals.sectorImpact || [],
    news: (externalSignals.news || []).slice(0, 30).map((item) => ({
      title: item.title,
      summary: item.description || item.summary || "",
      source: item.source,
      publishedAt: item.publishedAt,
      sector: item.sector,
      sentiment: item.sentiment,
    })),
  };
}

function LoadingState() {
  return (
    <div className="loading-state">
      <RefreshCw size={22} className="spin" />
      <strong>Loading Yahoo daily data</strong>
      <span>Fetching NSE stocks, Indian macro symbols, global indexes, commodities, and risk indicators.</span>
    </div>
  );
}

export default function App() {
  const [range, setRange] = useState("5y");
  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [externalSignals, setExternalSignals] = useState(null);
  const [researchSummaryData, setResearchSummaryData] = useState(null);
  const [mlSummaryData, setMlSummaryData] = useState(null);
  const [mlTraining, setMlTraining] = useState(false);
  const [mlError, setMlError] = useState("");
  const [tab, setTab] = useState("dashboard");
  const [selectedTicker, setSelectedTicker] = useState("");
  const loggedSnapshotRef = useRef("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError("");

    try {
      const data = await loadMarketBundle(range);
      let signals = null;
      try {
        signals = await loadExternalSignals(data.stocks.map((stock) => stock.ticker));
      } catch (signalError) {
        signals = {
          loadedAt: new Date().toISOString(),
          providers: {
            news: { name: "Unavailable", configured: false, status: "error" },
            sentiment: { name: "Price-action proxy", configured: false, status: "fallback" },
            fundamentals: { name: "Unavailable", configured: false, status: "missing_api_key" },
            institutional: { name: "Unavailable", configured: false, status: "missing_api_key" },
          },
          news: [],
          sectorImpact: [],
          error: signalError.message,
        };
      }
      setBundle(data);
      setExternalSignals(signals);
      setSelectedTicker((current) => current || data.stocks[0]?.ticker || "");
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const refreshMlSummary = useCallback(async () => {
    try {
      const summary = await loadMlSummary();
      setMlSummaryData(summary);
      setMlError("");
    } catch (error) {
      setMlError(error.message);
    }
  }, []);

  const trainBackendModel = useCallback(async () => {
    setMlTraining(true);
    setMlError("");
    try {
      const result = await runMlTraining({ range, backend: "auto" });
      setMlSummaryData(result.summary);
    } catch (error) {
      setMlError(error.message);
    } finally {
      setMlTraining(false);
    }
  }, [range]);

  useEffect(() => {
    let active = true;

    loadResearchSummary()
      .then((summary) => {
        if (active) setResearchSummaryData(summary);
      })
      .catch(() => {
        if (active) setResearchSummaryData(null);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    refreshMlSummary();
  }, [refreshMlSummary]);

  const stocks = useMemo(
    () => (bundle ? enrichMarketData(bundle.stocks, bundle.markets, externalSignals) : []),
    [bundle, externalSignals],
  );
  const markets = bundle?.markets || [];
  const selectedStock = stocks.find((stock) => stock.ticker === selectedTicker) || stocks[0];
  const sourceState = [...stocks, ...markets].every((item) => item.dataSource === "Yahoo Finance") ? "live" : "mixed";

  useEffect(() => {
    if (!bundle || !externalSignals || !stocks.length) return undefined;

    const predictionKey = stocks
      .map((stock) => `${stock.ticker}:${stock.lastDate}:${Number(stock.predictedClose || 0).toFixed(2)}`)
      .join("|");
    const snapshotKey = `${bundle.loadedAt || ""}:${externalSignals.loadedAt || ""}:${range}:${predictionKey}`;
    if (loggedSnapshotRef.current === snapshotKey) return undefined;

    loggedSnapshotRef.current = snapshotKey;
    let active = true;
    const snapshot = {
      loadedAt: bundle.loadedAt,
      range,
      stocks: compactResearchStocks(stocks),
      markets: compactResearchMarkets(markets),
      externalSignals: compactExternalSignals(externalSignals),
    };

    logResearchSnapshot(snapshot)
      .then((result) => {
        if (active && result?.summary) setResearchSummaryData(result.summary);
      })
      .catch(() => {
        loadResearchSummary()
          .then((summary) => {
            if (active) setResearchSummaryData(summary);
          })
          .catch(() => {});
      });

    return () => {
      active = false;
    };
  }, [bundle, externalSignals, markets, range, stocks]);

  if (!bundle && loading) {
    return <LoadingState />;
  }

  return (
    <div className="app-shell">
      <Header
        loading={loading}
        loadedAt={bundle?.loadedAt}
        range={range}
        onRangeChange={setRange}
        onRefresh={refresh}
        sourceState={sourceState}
      />
      <MacroStrip markets={markets} />

      <nav className="tabs">
        {TABS.map((item) => (
          <TabButton key={item.id} tab={item} active={tab === item.id} onClick={() => setTab(item.id)} />
        ))}
      </nav>

      {loadError && (
        <div className="error-banner">
          <AlertTriangle size={16} />
          <span>{loadError}</span>
        </div>
      )}

      <div className="content-shell">
        {selectedStock && tab === "dashboard" && (
          <Dashboard stocks={stocks} markets={markets} selectedTicker={selectedTicker} selectedStock={selectedStock} onSelect={setSelectedTicker} />
        )}
        {selectedStock && tab === "factors" && <FactorLab stock={selectedStock} />}
        {tab === "analysis" && <AnalystPanel stocks={stocks} markets={markets} />}
        {tab === "charts" && <ChartsView stocks={stocks} />}
        {tab === "readiness" && <ReadinessView stocks={stocks} markets={markets} externalSignals={externalSignals} />}
        {tab === "paper" && <PaperTradingView researchSummary={researchSummaryData} />}
        {tab === "model" && <ModelPerformanceView mlSummary={mlSummaryData} onTrain={trainBackendModel} training={mlTraining} error={mlError} />}
      </div>

      <footer className="app-footer">
        <span>Educational quant research app. Predictions are saved locally and evaluated after the next market candle.</span>
        <span>Use provider keys, monitoring, and broker-side risk controls before real deployment.</span>
      </footer>
    </div>
  );
}
