import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Moon, Sun } from 'lucide-react';
import { AppRoute, useWorkspace } from '../context/WorkspaceContext';

export const LandingPage: React.FC = () => {
  const { setRoute, isDark, toggleTheme } = useWorkspace();
  const [contactForm, setContactForm] = useState({ name: '', email: '', organization: '', message: '' });
  const [contactState, setContactState] = useState<'idle' | 'error' | 'submitted'>('idle');
  const [contactError, setContactError] = useState('');

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactForm.email)) {
      setContactState('error');
      setContactError('Please enter your name and a valid engineering email address.');
      return;
    }
    if (contactForm.message.trim().length < 10) {
      setContactState('error');
      setContactError('Please include a brief description of your process inquiry (at least 10 characters).');
      return;
    }
    setContactState('submitted');
    setContactError('');
  };

  const departments: Array<{
    num: string;
    title: string;
    route: AppRoute;
    summary: string;
    methods: string;
    image?: string;
    imageAlt?: string;
    spanTwo?: boolean;
  }> = [
    {
      num: '01.',
      title: 'Separation Equipment Design',
      route: 'separation',
      summary:
        'Design binary and multicomponent distillation columns, packed absorbers, liquid-liquid extractors, and fixed-bed adsorbers with full tray hydraulics and stage-by-stage equilibrium curves.',
      methods: 'McCabe-Thiele · Fenske-Underwood-Gilliland · Fair Flooding · Kremser · Thomas Breakthrough',
      image: '/src/assets/images/module_separation_visual_1797445907658.jpg',
      imageAlt: 'Isometric cutaway diagram of industrial tray distillation column',
      spanTwo: true,
    },
    {
      num: '02.',
      title: 'Heat Transfer Equipment Design',
      route: 'heat_transfer',
      summary:
        'Perform thermal sizing for TEMA shell-and-tube exchangers, double-pipe units, condensers, and reboilers with LMTD correction factors and fouling resistance accounting.',
      methods: 'LMTD & Ft Correction · Dittus-Boelter · Kern Shell-Side · Pressure Drop',
      image: '/src/assets/images/module_heat_exchanger_visual_1797445906924.jpg',
      imageAlt: 'Isometric cutaway diagram of TEMA shell-and-tube heat exchanger',
    },
    {
      num: '03.',
      title: 'Chemical Reactor Design',
      route: 'reactor',
      summary:
        'Size Batch, CSTR, multi-CSTR cascades, and isothermal or jacketed non-isothermal Plug Flow Reactors using explicit Arrhenius kinetics and RK4 numerical integration.',
      methods: 'Arrhenius Kinetics · RK4 ODE Solver · Adiabatic Temperature Rise · Conversion Profiles',
    },
    {
      num: '04.',
      title: 'Fluid Flow & Hydraulic Design',
      route: 'fluid_flow',
      summary:
        'Evaluate incompressible pipeline pressure drops, minor fitting losses, pump shaft power, NPSH available margin, and system-vs-pump operating intersections.',
      methods: 'Colebrook-White · Darcy-Weisbach · Crane TP-410 K-Factors · Cavitation Check',
    },
    {
      num: '05.',
      title: 'Process Simulation & Flowsheets',
      route: 'simulation',
      summary:
        'Construct interconnected process flow diagrams, validate stream topology, and execute steady-state sequential modular balances with Rachford-Rice isothermal flash separation.',
      methods: 'Sequential Modular · Rachford-Rice Flash · Peng-Robinson EOS · Mass & Energy Closure',
    },
    {
      num: '06.',
      title: 'Industrial Process Safety',
      route: 'safety',
      summary:
        'Conduct structured guideword HAZOP studies, check operating envelope limits against NFPA/flash-point data, and perform preliminary relief orifice and dispersion screening.',
      methods: '5×5 Risk Matrix · HAZOP Worksheet · API 520 Screening · Pasquill-Gifford Plume',
    },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* 1. Sticky Top Navigation (Strict 3-zone contract) */}
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 font-display"
          >
            CHEMDESIGN X
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#challenges" className="hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
              Methodology
            </a>
            <a href="#departments" className="hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
              Departments
            </a>
            <a href="#workflow" className="hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#references" className="hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
              References
            </a>
            <a href="#contact" className="hover:text-cyan-700 dark:hover:text-cyan-400 transition-colors whitespace-nowrap shrink-0">
              Contact
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setRoute('dashboard')}
              className="px-4 py-2 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Workspace
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        {/* 2. Hero Section */}
        <section className="max-w-[1200px] mx-auto px-6 pt-16 pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Integrated Chemical Plant Design Environment · SI & Plant Units
                </p>
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label="Toggle color theme"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer"
                >
                  {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-bold tracking-tight leading-[1.08] text-slate-900 dark:text-white [text-wrap:balance]">
                Design. Simulate. Engineer.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                An integrated engineering environment for chemical process design, equipment calculations, process simulation and industrial safety.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setRoute('dashboard')}
                  className="px-6 py-3 text-sm font-semibold text-white bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 rounded-lg transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Launch Engineering Workspace
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#departments"
                  className="px-5 py-3 text-sm font-semibold text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-900 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Engineering Modules
                </a>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span>6 Specialized Engineering Departments</span>
                <span aria-hidden="true">·</span>
                <span>SI-Normalized Calculation Core</span>
                <span aria-hidden="true">·</span>
                <span>Traceable Equations & Assumptions</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-900">
                <img
                  src="/src/assets/images/hero_process_plant_1797445907064.jpg"
                  alt="Isometric technical CAD illustration of an integrated chemical process plant"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 3. Introduction, Engineering Challenges & Platform Solution */}
        <section id="challenges" className="border-y border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-xs font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400 mb-2">
                Engineering Accuracy First
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white [text-wrap:balance]">
                Built to eliminate silent assumptions and disconnected spreadsheets
              </h2>
              <p className="text-slate-600 dark:text-slate-300 mt-3 text-base">
                Preliminary plant design requires mathematical transparency across unit conversions, phase equilibria, equipment sizing, and hazard reviews. CHEMDESIGN X separates verified computation engines from presentation so every number can be audited back to its governing equation.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 space-y-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Common Process Design Pitfalls
                </h3>
                <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-slate-400 mt-0.5">01</span>
                    <span>Silent unit-conversion errors mixing absolute temperatures (°C/°F) with temperature differences (Δ°C/Δ°F) in LMTD and Cp balances.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-slate-400 mt-0.5">02</span>
                    <span>Opaque black-box solvers that hide non-convergence, ignore Antoine calibration bounds, or apply NRTL without binary interaction parameters.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-slate-400 mt-0.5">03</span>
                    <span>Disconnected calculation sheets where equipment duties, stream balances, and HAZOP safety limits drift out of sync.</span>
                  </li>
                </ul>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-7 space-y-4">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  The CHEMDESIGN X Architecture
                </h3>
                <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-cyan-700 dark:text-cyan-400 shrink-0 mt-0.5" />
                    <span>Strict dimensional analysis and internal SI normalization across 23 physical quantities with explicit rejection of incompatible conversions.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-cyan-700 dark:text-cyan-400 shrink-0 mt-0.5" />
                    <span>Full intermediate calculation traces displaying equations, variable substitutions, assumptions, scope limitations, and convergence residuals.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-cyan-700 dark:text-cyan-400 shrink-0 mt-0.5" />
                    <span>Unified project container with JSON import/export, HTML calculation reports, CSV data tables, and interactive SVG diagrams.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Engineering Departments */}
        <section id="departments" className="max-w-[1200px] mx-auto px-6 py-20">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
            <div className="max-w-2xl">
              <p className="text-xs font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400 mb-2">
                Six Engineering Departments
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Independently validated unit-operation engines
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setRoute('references')}
              className="text-sm font-medium text-cyan-700 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              Inspect Equation Registry & Validation Benchmarks
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {departments.map((dept) => (
              <div
                key={dept.num}
                className={`border border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-900 overflow-hidden flex flex-col justify-between ${
                  dept.spanTwo ? 'md:col-span-2' : ''
                }`}
              >
                {dept.image && (
                  <div className="h-52 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden">
                    <img
                      src={dept.image}
                      alt={dept.imageAlt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                      {dept.num} {dept.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {dept.summary}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      {dept.methods}
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      onClick={() => setRoute(dept.route)}
                      className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      Open Module <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 5. How the Platform Works (7-Step Standard Workflow) */}
        <section id="workflow" className="border-y border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 py-20">
          <div className="max-w-[1200px] mx-auto px-6">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400 mb-2">
                Standardized Engineering Workflow
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Seven transparent steps from equipment selection to calculation report
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { step: '01. Equipment Selection', desc: 'Select unit operation type and view operating boundaries.' },
                { step: '02. Process Inputs', desc: 'Enter parameters in preferred units with automatic SI normalization.' },
                { step: '03. Method & Thermo', desc: 'Choose thermodynamic model only when parameters are verified.' },
                { step: '04. Backend Execution', desc: 'Run server-validated numerical solvers with convergence checks.' },
                { step: '05. Traceable Results', desc: 'Inspect intermediate equations, substitutions, warnings, and errors.' },
                { step: '06. Scientific Plots', desc: 'Explore interactive McCabe-Thiele, LMTD, reactor, and pump curves.' },
                { step: '07. Report Export', desc: 'Download documented HTML calculation sheets, CSVs, and project JSON.' },
              ].map((item) => (
                <div
                  key={item.step}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1.5"
                >
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{item.step}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. Engineering References & Scope Disclaimer */}
        <section id="references" className="max-w-[1200px] mx-auto px-6 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-mono uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                Verified Technical Basis
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                Grounded in authoritative chemical engineering literature
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Every correlation implemented in CHEMDESIGN X carries an explicit reference record detailing assumptions, applicable operating bounds, and automated benchmark verification tests.
              </p>
              <button
                type="button"
                onClick={() => setRoute('dashboard')}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 dark:bg-cyan-600 rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
              >
                Open Workspace & Benchmarks
              </button>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { title: "Perry's Chemical Engineers' Handbook", detail: 'Component physical properties, Antoine constants, Souders-Brown flooding, Darcy-Weisbach hydraulics.' },
                { title: 'McCabe, Smith & Harriott (7th Ed.)', detail: 'Binary distillation CMO assumptions, q-line feed thermal quality, McCabe-Thiele stage construction.' },
                { title: 'D.Q. Kern & TEMA Standards', detail: 'Shell-and-tube LMTD Ft correction factors, Kern shell-side coefficients, fouling resistance networks.' },
                { title: 'Fogler & Crowl-Louvar', detail: 'Ideal CSTR/PFR/Batch mole & energy balances, Arrhenius kinetics, API 520 & Pasquill-Gifford screening.' },
              ].map((ref) => (
                <div key={ref.title} className="border border-slate-200 dark:border-slate-800 rounded-xl p-5 bg-white dark:bg-slate-900">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{ref.title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{ref.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. About & Contact */}
        <section id="contact" className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 py-20">
          <div className="max-w-[1200px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                About CHEMDESIGN X
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Designed for chemical engineering students, researchers, and process design engineers who need transparent preliminary sizing, verifiable material and energy balances, and structured safety documentation.
              </p>
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                <strong className="text-slate-900 dark:text-slate-200 block mb-1">
                  Engineering Scope Notice
                </strong>
                CHEMDESIGN X provides preliminary and conceptual engineering calculations. Outputs do not replace licensed professional engineering review, ASME/TEMA mechanical certification, or statutory HAZOP approval.
              </div>
            </div>

            <div className="lg:col-span-7">
              <form
                onSubmit={handleContactSubmit}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
              >
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Engineering Inquiry & Feedback
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={contactForm.name}
                      onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                      placeholder="Dr. Elena Vance"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Work or Academic Email
                    </label>
                    <input
                      type="email"
                      value={contactForm.email}
                      onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                      placeholder="engineer@organization.edu"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Organization / Department (Optional)
                  </label>
                  <input
                    type="text"
                    value={contactForm.organization}
                    onChange={(e) => setContactForm({ ...contactForm, organization: e.target.value })}
                    placeholder="Department of Chemical Engineering"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Message
                  </label>
                  <textarea
                    rows={3}
                    value={contactForm.message}
                    onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    placeholder="Share your component property request or engineering feedback..."
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                </div>

                {contactState === 'error' && (
                  <p className="text-xs text-rose-700 dark:text-rose-400 font-medium">{contactError}</p>
                )}
                {contactState === 'submitted' && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                    Inquiry recorded locally for {contactForm.email}. Thank you for your engineering feedback.
                  </p>
                )}

                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-semibold text-white bg-cyan-700 hover:bg-cyan-800 dark:bg-cyan-600 dark:hover:bg-cyan-500 rounded-lg transition-colors cursor-pointer"
                >
                  Submit Inquiry
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-8 bg-white dark:bg-slate-950">
        <div className="max-w-[1200px] mx-auto px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-900 dark:text-slate-200">
            CHEMDESIGN X — Integrated Chemical Plant Design Environment
          </span>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => setRoute('dashboard')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              Workspace
            </button>
            <button type="button" onClick={() => setRoute('references')} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
              References
            </button>
            <span>Preliminary Engineering Software</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
