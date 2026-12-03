import React from 'react';
import { Check } from 'lucide-react';

interface ProgressStepperProps {
  activeTab: string;
  diagnosisData: any;
  draftsCount: number;
  hasWebScan: boolean;
  hasConfirmedRopa: boolean;
}

export default function ProgressStepper({
  activeTab,
  diagnosisData,
  draftsCount,
  hasWebScan,
  hasConfirmedRopa
}: ProgressStepperProps) {
  const findings = diagnosisData?.findings || [];
  const hasRopaFinding = findings.some((finding: any) =>
    finding?.id === 'FIND_ROPA_MISSING' || finding?.id === 'FIND_ROPA_DRAFTS_PENDING'
  );
  const hasDiagnosis = typeof diagnosisData?.globalScore === 'number';
  const inventoryAndDiagnosisReady = hasConfirmedRopa && draftsCount === 0 && !hasRopaFinding && hasDiagnosis;

  let currentStep = 0;
  if (activeTab === 'scanner') currentStep = 1;
  else if (['diagnosis', 'ropa'].includes(activeTab)) currentStep = 2;
  else if (['remediation', 'dpo', 'dossier', 'cmp', 'training'].includes(activeTab)) currentStep = 3;

  const steps = [
    { number: 1, label: 'Escáner', complete: hasWebScan },
    { number: 2, label: 'Inventario y diagnóstico', complete: inventoryAndDiagnosisReady },
    { number: 3, label: 'Medidas y herramientas', complete: false }
  ];

  const routeMessage = currentStep === 0
    ? 'Estás en el expediente. Completa los antecedentes iniciales y sigue el próximo paso sugerido.'
    : 'Los estados “Con evidencia” reflejan registros disponibles; no certifican cumplimiento ni sustituyen una revisión profesional.';

  return (
    <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-4 shadow-sm w-full text-left">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <h4 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
            <span>Ruta de trabajo</span>
            <span className="bg-indigo-950 text-indigo-400 text-[8px] font-black px-1.5 py-0.5 rounded border border-indigo-900">Ley 21.719</span>
          </h4>
          <p className="text-[10px] text-slate-400 mt-1">{routeMessage}</p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {steps.map(step => {
            const isActive = currentStep === step.number;
            return (
              <div key={step.number} className="flex items-center gap-2" aria-current={isActive ? 'step' : undefined}>
                <div className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] transition-all border ${
                  step.complete
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : isActive
                      ? 'bg-indigo-650 border-indigo-500 text-white ring-2 ring-indigo-900/60'
                      : 'bg-slate-950 border-slate-800 text-slate-500'
                }`}>
                  {step.complete ? <Check size={11} /> : step.number}
                </div>
                <div>
                  <span className={`block text-[10px] font-bold whitespace-nowrap ${isActive ? 'text-white' : step.complete ? 'text-slate-300' : 'text-slate-500'}`}>
                    {step.label}
                  </span>
                  <span className={`block text-[9px] ${step.complete ? 'text-emerald-400' : isActive ? 'text-indigo-300' : 'text-slate-600'}`}>
                    {step.complete ? 'Con evidencia' : isActive ? 'Sección actual' : 'Pendiente'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
