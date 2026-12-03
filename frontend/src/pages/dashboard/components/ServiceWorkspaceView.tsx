import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CalendarDays, CheckCircle, ClipboardList, Download, FileText, RefreshCw, ShieldCheck, UserCheck } from 'lucide-react';
import { API_BASE, getApiError } from '../../../lib/api';
import { authFetch } from '../../../lib/authFetch';

interface Workspace {
  permissions: string[];
  currentEligibilityRulesVersion?: string;
  organization: any | null;
  engagement: any | null;
  eligibility: any | null;
  personalizedConsultationRequest: any | null;
  taskStats: Array<{ status: string; count: number }>;
  nextTasks: any[];
  periodicReviews: any[];
  contacts: any[];
  readiness: any;
}

type WorkspaceTargetTab = 'service' | 'scanner' | 'diagnosis' | 'ropa' | 'dpo';

interface ReadinessCheck {
  label: string;
  complete: boolean;
  targetTab: WorkspaceTargetTab;
  anchor?: string;
  action: string;
  guidance: string;
}

const riskOptions = [
  ['biometrics', 'Utiliza biometría para identificar o controlar acceso'],
  ['highVolumePersonalData', 'Trata datos personales en volúmenes elevados'],
  ['sensitivePersonalData', 'Trata datos personales sensibles o de categorías especiales'],
  ['largeScaleSensitiveData', 'Trata datos sensibles a gran escala'],
  ['systematicMinorsData', 'Trata sistemáticamente datos de menores'],
  ['intensiveProfiling', 'Realiza perfilamiento intensivo'],
  ['highImpactAutomatedDecisions', 'Adopta decisiones automatizadas de alto impacto'],
  ['systematicLargeScaleMonitoring', 'Realiza monitoreo sistemático a gran escala'],
  ['activeRegulatoryProceeding', 'Mantiene un procedimiento regulatorio activo']
];

const emptyRiskFactors = () => Object.fromEntries(riskOptions.map(([key]) => [key, false])) as Record<string, boolean>;

export default function ServiceWorkspaceView({ onNavigate }: { onNavigate: (tab: WorkspaceTargetTab) => void }) {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [employeeCount, setEmployeeCount] = useState('');
  const [industry, setIndustry] = useState('');
  const [operatesInChile, setOperatesInChile] = useState<boolean | null>(null);
  const [riskFactors, setRiskFactors] = useState<Record<string, boolean>>(emptyRiskFactors());
  const [riskAssessmentStatus, setRiskAssessmentStatus] = useState<'CONFIRMED' | 'UNKNOWN' | ''>('');
  const [documents, setDocuments] = useState<any[]>([]);
  const [arcoRequests, setArcoRequests] = useState<any[]>([]);
  const [legalName, setLegalName] = useState('');
  const [taxIdentifier, setTaxIdentifier] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [deliverables, setDeliverables] = useState<any[]>([]);
  const [arcoDrafts, setArcoDrafts] = useState<Record<number, { analysis: string; response: string; channel: string }>>({});

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [workspaceResponse, documentsResponse, arcoResponse, deliverablesResponse] = await Promise.all([
        authFetch(`${API_BASE}/api/service/workspace`),
        authFetch(`${API_BASE}/api/service/documents`),
        authFetch(`${API_BASE}/api/service/arco`),
        authFetch(`${API_BASE}/api/service/deliverables/readiness`)
      ]);
      if (!workspaceResponse.ok) throw new Error(await getApiError(workspaceResponse, 'No fue posible cargar el expediente.'));
      const workspaceData = await workspaceResponse.json();
      setWorkspace(workspaceData);
      setLegalName(workspaceData.organization?.legal_name || workspaceData.organization?.name || '');
      setTaxIdentifier(workspaceData.organization?.tax_identifier || '');
      setEmployeeCount(workspaceData.eligibility?.employee_count != null ? String(workspaceData.eligibility.employee_count) : '');
      setIndustry(workspaceData.eligibility?.industries?.[0] || '');
      setOperatesInChile(typeof workspaceData.eligibility?.operates_in_chile === 'boolean' ? workspaceData.eligibility.operates_in_chile : null);
      setRiskFactors({ ...emptyRiskFactors(), ...(workspaceData.eligibility?.risk_factors || {}) });
      const savedRiskAssessmentStatus = workspaceData.eligibility?.answers?.risk_assessment_status;
      const hasCurrentEligibilityRules = workspaceData.eligibility?.rules_version === workspaceData.currentEligibilityRulesVersion;
      setRiskAssessmentStatus(hasCurrentEligibilityRules && (savedRiskAssessmentStatus === 'CONFIRMED' || savedRiskAssessmentStatus === 'UNKNOWN') ? savedRiskAssessmentStatus : '');
      setContactName(workspaceData.contacts?.[0]?.full_name || '');
      setContactEmail(workspaceData.contacts?.[0]?.email || '');
      setDocuments(documentsResponse.ok ? await documentsResponse.json() : []);
      setArcoRequests(arcoResponse.ok ? await arcoResponse.json() : []);
      setDeliverables(deliverablesResponse.ok ? (await deliverablesResponse.json()).deliverables : []);
    } catch (cause: any) {
      setError(cause.message || 'No fue posible cargar el expediente.');
    } finally {
      setLoading(false);
    }
  }, []);

  const saveOrganizationProfile = async () => {
    setSaving(true);
    setError('');
    try {
      const profileResponse = await authFetch(`${API_BASE}/api/service/organization`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ legal_name: legalName, tax_identifier: taxIdentifier })
      });
      if (!profileResponse.ok) throw new Error(await getApiError(profileResponse, 'No fue posible guardar la empresa.'));
      if (!workspace?.contacts?.length && contactName && contactEmail) {
        const contactResponse = await authFetch(`${API_BASE}/api/service/contacts`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ full_name: contactName, email: contactEmail, responsibility: 'CLIENT_REPRESENTATIVE', is_primary: true })
        });
        if (!contactResponse.ok) throw new Error(await getApiError(contactResponse, 'No fue posible guardar el responsable.'));
      }
      await loadWorkspace();
    } catch (cause: any) {
      setError(cause.message || 'No fue posible guardar la ficha empresarial.');
    } finally {
      setSaving(false);
    }
  };

  useEffect(() => { void loadWorkspace(); }, [loadWorkspace]);

  const submitEligibility = async () => {
    const parsedEmployeeCount = employeeCount.trim() === '' ? Number.NaN : Number(employeeCount);
    if (!Number.isInteger(parsedEmployeeCount) || parsedEmployeeCount < 0) {
      setError('Ingresa un número entero válido de trabajadores.');
      return;
    }
    if (!industry || operatesInChile === null || !riskAssessmentStatus) {
      setError('Completa la actividad, la operación en Chile y la revisión de factores de riesgo.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const response = await authFetch(`${API_BASE}/api/service/eligibility`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee_count: parsedEmployeeCount,
          operates_in_chile: operatesInChile,
          industries: [industry],
          risk_factors: riskFactors,
          risk_assessment_status: riskAssessmentStatus
        })
      });
      if (!response.ok) throw new Error(await getApiError(response, 'No fue posible evaluar la admisibilidad.'));
      await loadWorkspace();
    } catch (cause: any) {
      setError(cause.message || 'No fue posible evaluar la admisibilidad.');
    } finally {
      setSaving(false);
    }
  };

  const reviewEligibility = async (professionalStatus: 'APPROVED' | 'CHANGES_REQUESTED') => {
    if (!workspace?.eligibility?.id) return;
    setSaving(true);
    setError('');
    try {
      const response = await authFetch(`${API_BASE}/api/service/eligibility/${workspace.eligibility.id}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ professional_status: professionalStatus })
      });
      if (!response.ok) throw new Error(await getApiError(response, 'No fue posible registrar la revisión.'));
      await loadWorkspace();
    } catch (cause: any) {
      setError(cause.message || 'No fue posible registrar la revisión.');
    } finally {
      setSaving(false);
    }
  };

  const activateEngagement = async () => {
    setSaving(true);
    setError('');
    try {
      const response = await authFetch(`${API_BASE}/api/service/engagement/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ starts_on: new Date().toISOString().slice(0, 10) })
      });
      if (!response.ok) throw new Error(await getApiError(response, 'No fue posible activar el servicio.'));
      await loadWorkspace();
    } catch (cause: any) {
      setError(cause.message || 'No fue posible activar el servicio.');
    } finally {
      setSaving(false);
    }
  };

  const requestPersonalizedConsultation = async () => {
    setSaving(true);
    setError('');
    try {
      const response = await authFetch(`${API_BASE}/api/service/engagement/personalized-consultation`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({})
      });
      if (!response.ok) throw new Error(await getApiError(response, 'No fue posible solicitar la asesoría personalizada.'));
      await loadWorkspace();
    } catch (cause: any) {
      setError(cause.message || 'No fue posible solicitar la asesoría personalizada.');
    } finally {
      setSaving(false);
    }
  };

  const updateTask = async (taskId: string, status: string) => {
    setSaving(true);
    try {
      const response = await authFetch(`${API_BASE}/api/service/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (!response.ok) throw new Error(await getApiError(response, 'No fue posible actualizar la tarea.'));
      await loadWorkspace();
    } catch (cause: any) {
      setError(cause.message || 'No fue posible actualizar la tarea.');
    } finally {
      setSaving(false);
    }
  };

  const generateDocument = async (documentType: string) => {
    setSaving(true);
    setError('');
    try {
      const response = await authFetch(`${API_BASE}/api/service/documents/generate`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document_type: documentType })
      });
      if (!response.ok) throw new Error(await getApiError(response, 'No fue posible generar el documento.'));
      await loadWorkspace();
    } catch (cause: any) { setError(cause.message || 'No fue posible generar el documento.'); }
    finally { setSaving(false); }
  };

  const reviewDocument = async (documentId: string, decision: string) => {
    setSaving(true);
    setError('');
    try {
      const response = await authFetch(`${API_BASE}/api/service/documents/${documentId}/review`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ decision })
      });
      if (!response.ok) throw new Error(await getApiError(response, 'No fue posible revisar el documento.'));
      await loadWorkspace();
    } catch (cause: any) { setError(cause.message || 'No fue posible revisar el documento.'); }
    finally { setSaving(false); }
  };

  const downloadDocument = async (document: any) => {
    const response = await authFetch(`${API_BASE}/api/documents/${document.id}/version/${document.version_number}`);
    if (!response.ok) return setError(await getApiError(response, 'No fue posible descargar el documento.'));
    const payload = await response.json();
    const blob = new Blob([payload.version.content], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement('a');
    anchor.href = url; anchor.download = `${document.document_type}-v${document.version_number}.html`; anchor.click();
    URL.revokeObjectURL(url);
  };

  const updateArco = async (id: number, body: Record<string, unknown>) => {
    setSaving(true);
    setError('');
    try {
      const response = await authFetch(`${API_BASE}/api/service/arco/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
      });
      if (!response.ok) throw new Error(await getApiError(response, 'No fue posible actualizar la solicitud ARCO+.'));
      await loadWorkspace();
    } catch (cause: any) { setError(cause.message || 'No fue posible actualizar la solicitud ARCO+.'); }
    finally { setSaving(false); }
  };

  const arcoDraft = (request: any) => arcoDrafts[request.id] || {
    analysis: request.analysis_notes || '', response: request.response_content || '', channel: request.response_channel || 'EMAIL'
  };
  const setArcoDraft = (request: any, field: 'analysis' | 'response' | 'channel', value: string) => {
    setArcoDrafts(current => ({ ...current, [request.id]: { ...arcoDraft(request), [field]: value } }));
  };

  if (loading) return <div className="card"><RefreshCw className="loader" size={18} /> Cargando expediente...</div>;

  const eligibility = workspace?.eligibility;
  const eligibilityLabels: Record<string, string> = {
    STANDARD: 'Paquete estándar',
    STANDARD_WITH_ADDON: 'Paquete estándar con actividades adicionales',
    SPECIAL_ASSESSMENT: 'Revisión de alcance y posible asesoría adicional'
  };
  const engagement = workspace?.engagement;
  const hasCurrentEligibilityRules = Boolean(eligibility?.rules_version && eligibility.rules_version === workspace?.currentEligibilityRulesVersion);
  const personalizedConsulting = engagement?.status === 'ONBOARDING' && engagement?.service_tier === 'SPECIAL';
  const canRequestPersonalizedConsultation = eligibility?.decision === 'SPECIAL_ASSESSMENT' && hasCurrentEligibilityRules &&
    workspace?.permissions?.includes('service.manage') === true &&
    ['ELIGIBILITY_REVIEW', 'SPECIAL_ASSESSMENT', 'ACCEPTED', 'REJECTED'].includes(engagement?.status) && !personalizedConsulting;
  const canActivate = engagement?.status === 'ACCEPTED' && eligibility?.professional_status === 'APPROVED' && hasCurrentEligibilityRules;
  const canReview = workspace?.permissions?.includes('service.review') === true;
  const canReviewEligibility = canReview && hasCurrentEligibilityRules;
  const active = engagement && !['ELIGIBILITY_REVIEW', 'ACCEPTED', 'SPECIAL_ASSESSMENT', 'REJECTED', 'CLOSED'].includes(engagement.status);
  const readinessChecks: ReadinessCheck[] = [
    { label: 'Identidad legal confirmada', complete: Boolean(workspace?.organization?.legal_name && workspace?.organization?.tax_identifier), targetTab: 'service', anchor: 'company-profile', action: 'Completar ficha empresarial', guidance: 'Confirma la razón social y el identificador para reutilizarlos en el expediente.' },
    { label: 'Responsable principal designado', complete: (workspace?.contacts?.length || 0) > 0, targetTab: 'service', anchor: 'company-profile', action: 'Designar responsable', guidance: 'Registra a la persona de contacto que coordinará el proceso.' },
    { label: 'Admisibilidad evaluada', complete: Boolean(workspace?.eligibility), targetTab: 'service', anchor: 'eligibility', action: 'Revisar alcance', guidance: 'Responde los factores de alcance. Si algo no está claro, puedes pedir revisión profesional.' },
    { label: 'Sitio web escaneado', complete: workspace?.readiness?.has_web_scan === true, targetTab: 'scanner', action: 'Analizar sitio autorizado', guidance: 'Usa el dominio propio de la empresa o uno cuyo análisis tengas autorizado.' },
    { label: 'Cuestionario interno guardado', complete: workspace?.readiness?.has_questionnaire === true, targetTab: 'diagnosis', action: 'Completar cuestionario', guidance: 'Responde con apoyo de las áreas que conocen los procesos de la empresa.' },
    { label: 'Inventario RoPA confirmado', complete: workspace?.readiness?.has_confirmed_ropa === true, targetTab: 'ropa', action: 'Mapear tratamientos', guidance: 'Registra las actividades de tratamiento y confirma la información con sus responsables.' },
    { label: 'Matriz de riesgos iniciada', complete: workspace?.readiness?.has_risk_assessment === true, targetTab: 'dpo', action: 'Revisar matriz de riesgos', guidance: 'Vincula los riesgos a procesos y registra revisión y evidencia.' },
    { label: 'Controles evaluados', complete: workspace?.readiness?.has_control_assessment === true, targetTab: 'dpo', action: 'Revisar controles', guidance: 'Evalúa los controles aplicables y documenta su estado.' },
    { label: 'Paquete documental aprobado', complete: Number(workspace?.readiness?.approved_documents || 0) >= 4, targetTab: 'service', anchor: 'service-documents', action: 'Revisar documentos', guidance: 'Genera los documentos requeridos y envíalos a revisión antes de aprobarlos.' }
  ];
  const readinessCount = readinessChecks.filter(check => check.complete).length;
  const nextReadinessStep = readinessChecks.find(check => !check.complete);
  const goToReadinessStep = (step: ReadinessCheck) => {
    if (step.targetTab !== 'service') {
      onNavigate(step.targetTab);
      return;
    }
    document.getElementById(step.anchor || '')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="text-left">
      <header className="page-header">
        <h1 className="page-title">{personalizedConsulting ? 'Expediente de asesoría personalizada' : 'Expediente de implementación y administración'}</h1>
        <p className="page-subtitle">{personalizedConsulting ? 'Solicitud de asesoría personalizada; el alcance y los siguientes pasos se acordarán con un asesor.' : 'Evaluación de alcance, revisión profesional, tareas y calendario del servicio.'}</p>
      </header>

      {error && <div className="card" style={{ borderColor: '#ef4444', color: '#fca5a5', marginBottom: 16 }}>{error}</div>}

      <div className="dashboard-grid">
        {!personalizedConsulting && <section className="card col-12">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            <div><h3 style={{ margin: 0 }}>Antecedentes registrados</h3><p style={{ color: 'var(--text-secondary)', marginBottom: 0 }}>Conteo de pasos con registro en esta guía; no mide cumplimiento legal ni la calidad o vigencia de la evidencia.</p></div>
            <div style={{ fontSize: 30, fontWeight: 900, color: '#a5b4fc', whiteSpace: 'nowrap' }}>{readinessCount}/{readinessChecks.length}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 8, marginTop: 16 }}>
            {readinessChecks.map(({ label, complete }) => <div key={label} style={{ padding: 10, borderRadius: 8, border: `1px solid ${complete ? 'rgba(16,185,129,.35)' : 'rgba(245,158,11,.35)'}`, color: complete ? '#6ee7b7' : '#fcd34d' }}>{complete ? 'Con evidencia' : 'Pendiente'}: {label}</div>)}
          </div>
          <div style={{ marginTop: 16, padding: 16, borderRadius: 10, border: '1px solid rgba(99,102,241,.35)', background: 'rgba(79,70,229,.08)' }}>
            {nextReadinessStep ? <>
              <div style={{ fontSize: 11, fontWeight: 800, textTransform: 'uppercase', color: '#a5b4fc', letterSpacing: '.06em' }}>Siguiente paso recomendado</div>
              <strong style={{ display: 'block', marginTop: 6 }}>{nextReadinessStep.label}</strong>
              <p style={{ color: 'var(--text-secondary)', margin: '6px 0 12px' }}>{nextReadinessStep.guidance} Completarlo agrega antecedentes al expediente; no determina por sí solo el cumplimiento legal.</p>
              <button className="btn-action" onClick={() => goToReadinessStep(nextReadinessStep)}>{nextReadinessStep.action}</button>
            </> : <>
              <strong>Los antecedentes principales tienen registro.</strong>
              <p style={{ color: 'var(--text-secondary)', margin: '6px 0 0' }}>Revisa vigencia, responsables y evidencia. Tener registros en todos los pasos no es una certificación de cumplimiento.</p>
            </>}
          </div>
        </section>}
        <section className="card col-12">
          <h3 id="company-profile">0. Ficha empresarial reutilizable</h3>
          <p style={{ color: 'var(--text-secondary)' }}>Estos datos alimentan el expediente, responsables y documentos generados. Use información confirmada antes de aprobar entregables.</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
            <label>Razón social<input className="form-input" value={legalName} onChange={event => setLegalName(event.target.value)} /></label>
            <label>RUT u otro identificador<input className="form-input" value={taxIdentifier} onChange={event => setTaxIdentifier(event.target.value)} placeholder="Ej. 76.123.456-7" /></label>
            <label>Responsable principal<input className="form-input" value={contactName} disabled={(workspace?.contacts?.length || 0) > 0} onChange={event => setContactName(event.target.value)} /></label>
            <label>Correo del responsable<input className="form-input" type="email" value={contactEmail} disabled={(workspace?.contacts?.length || 0) > 0} onChange={event => setContactEmail(event.target.value)} /></label>
          </div>
          <button className="btn-save" disabled={saving || !legalName} onClick={saveOrganizationProfile} style={{ marginTop: 16 }}>Guardar ficha empresarial</button>
        </section>
        <section className="card col-12">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ marginTop: 0 }}>Estado del servicio</h3>
              <div style={{ fontSize: 22, fontWeight: 800 }}>{personalizedConsulting ? 'ASESORÍA PERSONALIZADA SOLICITADA' : engagement?.status || 'SIN EVALUACIÓN'}</div>
              {engagement?.starts_on && <p>Vigencia: {engagement.starts_on} a {engagement.ends_on}</p>}
            </div>
            <button className="btn-action" onClick={() => void loadWorkspace()}><RefreshCw size={14} /> Actualizar</button>
          </div>
        </section>

        {!active && (
          <section className="card col-12">
            <h3 id="eligibility">1. Evaluación de alcance</h3>
            <p style={{ color: 'var(--text-secondary)' }}>El resultado es un triage preliminar de alcance, no confirma cumplimiento ni pertenencia al segmento inicial, y requiere revisión profesional antes de activar el servicio. Ninguna respuesta excluye automáticamente a la empresa: un volumen elevado de datos, datos sensibles o muchos trabajadores podrían requerir asesoría adicional.</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
              <label>Número de trabajadores
                <input className="form-input" type="number" min={0} step={1} required value={employeeCount} onChange={event => setEmployeeCount(event.target.value)} />
              </label>
              <label>Actividad principal
                <select className="form-input" required value={industry} onChange={event => setIndustry(event.target.value)}>
                  <option value="">Seleccione una actividad</option>
                  <option value="RETAIL">Comercio</option><option value="PROFESSIONAL_SERVICES">Servicios profesionales</option>
                  <option value="DIGITAL_SERVICES">Servicios digitales</option><option value="TECHNOLOGY">Tecnología</option><option value="MANUFACTURING">Manufactura</option>
                  <option value="HEALTHCARE">Salud</option><option value="EDUCATION_MINORS">Educación con menores</option>
                  <option value="BANKING">Banca</option><option value="FINANCIAL_SERVICES">Servicios financieros</option>
                  <option value="INSURANCE">Seguros</option><option value="OTHER">Otra actividad</option>
                </select>
              </label>
              <label>¿Opera principalmente en Chile?
                <select className="form-input" required value={operatesInChile === null ? '' : String(operatesInChile)} onChange={event => setOperatesInChile(event.target.value === '' ? null : event.target.value === 'true')}>
                  <option value="">Seleccione una respuesta</option><option value="true">Sí</option><option value="false">No</option>
                </select>
              </label>
            </div>
            <p style={{ color: 'var(--text-secondary)', marginTop: 16 }}>Marca cada factor que aplique. Las casillas sin marcar solo se consideran respuestas negativas si confirmas que revisaste la lista completa. Si no estás seguro, el resultado irá a revisión profesional. Estos factores orientan el alcance y una posible asesoría complementaria; no son un rechazo automático.</p>
            <div style={{ display: 'grid', gap: 8, marginTop: 16 }}>
              {riskOptions.map(([key, label]) => <label key={key} style={{ display: 'flex', gap: 8 }}>
                <input type="checkbox" checked={riskFactors[key] === true} onChange={event => setRiskFactors(current => ({ ...current, [key]: event.target.checked }))} /> {label}
              </label>)}
            </div>
            <label style={{ display: 'block', marginTop: 16 }}>Revisión de factores
              <select className="form-input" required value={riskAssessmentStatus} onChange={event => setRiskAssessmentStatus(event.target.value as 'CONFIRMED' | 'UNKNOWN' | '')}>
                <option value="">Seleccione una respuesta</option>
                <option value="CONFIRMED">Revisé la lista y marqué todos los factores que aplican</option>
                <option value="UNKNOWN">No estoy seguro/a de uno o más factores; necesito revisión</option>
              </select>
            </label>
            <button className="btn-save" disabled={saving || employeeCount.trim() === '' || !industry || operatesInChile === null || !riskAssessmentStatus} onClick={submitEligibility} style={{ marginTop: 18 }}>Evaluar alcance</button>

            {eligibility && <div style={{ marginTop: 20, padding: 16, border: '1px solid var(--border-color)', borderRadius: 8 }}>
              {!hasCurrentEligibilityRules && <div role="alert" style={{ padding: 12, marginBottom: 12, border: '1px solid var(--warning-color, #b45309)', borderRadius: 6 }}>
                Esta evaluación usa reglas anteriores ({eligibility.rules_version || 'versión desconocida'}). No se puede aprobar ni activar el servicio hasta volver a evaluarla con las reglas vigentes.
              </div>}
              <h4 style={{ marginTop: 0 }}>Alcance estimado: {eligibilityLabels[eligibility.decision] || eligibility.decision}</h4>
              <p>Versión de reglas: <strong>{eligibility.rules_version || 'no registrada'}</strong></p>
              <p style={{ color: 'var(--text-secondary)' }}>Este indicador no rechaza a la organización ni determina su cumplimiento. Si aparecen señales de volumen alto, datos sensibles o muchos trabajadores, se revisará el alcance y si conviene añadir asesoría especializada.</p>
              <ul>{(eligibility.reasons || []).map((reason: string) => <li key={reason}>{reason}</li>)}</ul>
              <p>Revisión profesional: <strong>{eligibility.professional_status}</strong></p>
              {eligibility.professional_status === 'PENDING' && canReviewEligibility && <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn-save" disabled={saving} onClick={() => reviewEligibility('APPROVED')}><ShieldCheck size={14} /> Aprobar revisión</button>
                <button className="btn-action" disabled={saving} onClick={() => reviewEligibility('CHANGES_REQUESTED')}><AlertTriangle size={14} /> Solicitar cambios</button>
              </div>}
            </div>}
            {canRequestPersonalizedConsultation && <div style={{ marginTop: 16, padding: 16, border: '1px solid var(--warning-color, #b45309)', borderRadius: 8 }}>
              <strong>¿La herramienta no alcanza para tu caso?</strong>
              <p style={{ color: 'var(--text-secondary)' }}>Puedes continuar mediante una asesoría personalizada. La solicitud no es un rechazo: se registrará para acordar con un asesor el alcance y los siguientes pasos. No se activarán tareas ni documentos del paquete estándar automáticamente.</p>
              <button className="btn-save" disabled={saving} onClick={requestPersonalizedConsultation}>Solicitar asesoría personalizada</button>
            </div>}
            {canActivate && <button className="btn-save" disabled={saving} onClick={activateEngagement} style={{ marginTop: 16 }}><CheckCircle size={14} /> Activar implementación de 12 meses</button>}
          </section>
        )}

        {active && <>
          {personalizedConsulting && <section className="card col-12">
            <h3>Solicitud de asesoría personalizada registrada</h3>
            <p>La empresa sigue en el proceso. Un asesor debe acordar con ustedes el alcance, las actividades y el calendario apropiados. No se aplican automáticamente las tareas, periodicidad ni documentos del paquete estándar.</p>
            {workspace?.personalizedConsultationRequest?.created_at && <p style={{ color: 'var(--text-secondary)' }}>Solicitud registrada: {String(workspace.personalizedConsultationRequest.created_at).slice(0, 10)}</p>}
          </section>}
          {!personalizedConsulting && <section className="card col-12">
            <h3><ClipboardList size={17} /> Próximas tareas</h3>
            <div style={{ display: 'grid', gap: 10 }}>
              {(workspace?.nextTasks || []).map(task => <div key={task.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: 12, border: '1px solid var(--border-color)', borderRadius: 8 }}>
                <div><strong>{task.activity_code ? `${task.activity_code}. ` : ''}{task.title}</strong><div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{task.status} | vence {task.due_date || 'sin fecha'}</div></div>
                {task.status !== 'COMPLETED' && <button className="btn-action" disabled={saving} onClick={() => updateTask(task.id, 'COMPLETED')}>Completar</button>}
              </div>)}
            </div>
          </section>}
          {!personalizedConsulting && <section className="card col-12">
            <h3><CalendarDays size={17} /> Calendario de revisiones</h3>
            <p>{workspace?.periodicReviews?.length || 0} revisiones programadas entre controles mensuales, trimestrales y anuales.</p>
          </section>}
          {!personalizedConsulting && <section className="card col-12">
            <h3><FileText size={17} /> Paquete documental</h3>
            <div id="service-documents" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
              {[
                ['PRIVACY_NOTICE', 'Política y aviso de privacidad'], ['DATA_PROTECTION_POLICY', 'Política interna'],
                ['EMPLOYEE_ANNEX', 'Anexo laboral'], ['PROCESSOR_ANNEX', 'Anexo de proveedores'], ['RETENTION_POLICY', 'Política de retención'],
                ['ARCO_PROCEDURE', 'Procedimiento ARCO+'], ['INCIDENT_PLAYBOOK', 'Playbook de incidentes']
              ].map(([type, label]) => <button key={type} className="btn-action" disabled={saving} onClick={() => generateDocument(type)}>{label}</button>)}
            </div>
            <div style={{ display: 'grid', gap: 8, marginBottom: 18 }}>
              {deliverables.map(item => <div key={item.code} style={{ padding: 10, border: '1px solid var(--border-color)', borderRadius: 8 }}>
                <strong>{item.name}</strong><div style={{ fontSize: 12, color: item.status === 'READY_FOR_APPROVAL' ? '#6ee7b7' : '#fcd34d' }}>{item.status === 'READY_FOR_APPROVAL' ? 'Listo para revisión y aprobación' : item.status === 'DRAFT_REVIEW_REQUIRED' ? 'Requiere validar antecedentes preliminares' : `Bloqueado por evidencia faltante: ${item.missingEvidence.join(', ')}`}</div>
              </div>)}
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              {documents.map(document => <div key={document.id} style={{ padding: 12, border: '1px solid var(--border-color)', borderRadius: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div><strong>{document.title}</strong><div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>v{document.version_number} | {document.workflow_status}</div></div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn-action" onClick={() => downloadDocument(document)}><Download size={14} /> Descargar</button>
                    {document.workflow_status !== 'APPROVED' && canReview && <button className="btn-save" disabled={saving} onClick={() => reviewDocument(document.id, 'APPROVED')}><ShieldCheck size={14} /> Aprobar</button>}
                  </div>
                </div>
              </div>)}
            </div>
          </section>}
          <section className="card col-12">
            <h3><UserCheck size={17} /> Solicitudes ARCO+ administradas</h3>
            {arcoRequests.length === 0 && <p style={{ color: 'var(--text-secondary)' }}>No existen solicitudes registradas.</p>}
            <div style={{ display: 'grid', gap: 10 }}>
              {arcoRequests.map(request => {
                const draft = arcoDraft(request);
                return <div key={request.id} style={{ padding: 12, border: '1px solid var(--border-color)', borderRadius: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div><strong>#{request.id} {request.request_type}</strong><div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{request.requester_name} | vence {String(request.due_date).slice(0, 10)}</div></div>
                  <div style={{ fontSize: 12 }}>{request.verification_status} | {request.status}</div>
                </div>
                <p style={{ fontSize: 13 }}>{request.details}</p>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}><strong>Plazo:</strong> {request.deadline_rule || 'Regla pendiente de documentar.'} {request.deadline_reviewed_at ? 'Revisado.' : 'Pendiente de revisión.'}</p>
                <div style={{ display: 'grid', gap: 8, marginBottom: 10 }}>
                  <label style={{ fontSize: 12 }}>Análisis y decisión preliminar
                    <textarea value={draft.analysis} onChange={event => setArcoDraft(request, 'analysis', event.target.value)} rows={3} style={{ width: '100%', marginTop: 4 }} placeholder="Indique datos localizados, procedencia, decisión y acciones requeridas." />
                  </label>
                  <label style={{ fontSize: 12 }}>Respuesta al titular
                    <textarea value={draft.response} onChange={event => setArcoDraft(request, 'response', event.target.value)} rows={3} style={{ width: '100%', marginTop: 4 }} placeholder="Registre el contenido que será enviado al titular." />
                  </label>
                  <label style={{ fontSize: 12 }}>Canal de respuesta
                    <select value={draft.channel} onChange={event => setArcoDraft(request, 'channel', event.target.value)} style={{ display: 'block', marginTop: 4 }}>
                      <option value="EMAIL">Correo electrónico</option><option value="PORTAL">Portal</option><option value="PRESENCIAL">Entrega presencial</option><option value="OTRO">Otro canal verificado</option>
                    </select>
                  </label>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {request.verification_status !== 'VERIFIED' && <button className="btn-action" disabled={saving} onClick={() => updateArco(request.id, { verification_status: 'VERIFIED', status: 'En Proceso', event_notes: 'Identidad revisada por el operador.' })}>Registrar identidad verificada</button>}
                  {!request.deadline_reviewed_at && <button className="btn-action" disabled={saving} onClick={() => updateArco(request.id, { mark_deadline_reviewed: true, event_notes: 'Plazo aplicable revisado por el operador.' })}>Confirmar revisión del plazo</button>}
                  {request.status !== 'Resuelto' && <button className="btn-action" disabled={saving || request.verification_status !== 'VERIFIED' || !request.deadline_reviewed_at || !draft.analysis.trim()} onClick={() => updateArco(request.id, { status: 'En Revisión', analysis_notes: draft.analysis, event_notes: 'Análisis y decisión preliminar registrados.' })}>Guardar análisis</button>}
                  {request.status !== 'Resuelto' && <button className="btn-save" disabled={saving || request.verification_status !== 'VERIFIED' || !request.deadline_reviewed_at || !draft.analysis.trim() || !draft.response.trim()} onClick={() => updateArco(request.id, { status: 'Resuelto', analysis_notes: draft.analysis, response_content: draft.response, response_channel: draft.channel, mark_response_sent: true, closed_reason: 'Respuesta registrada como enviada y solicitud cerrada.', event_notes: 'Cierre operativo registrado.' })}>Registrar envío y cerrar</button>}
                </div>
                {request.events?.length > 0 && <details style={{ marginTop: 10, fontSize: 12 }}><summary>Bitácora ({request.events.length})</summary>{request.events.map((event: any) => <div key={event.id} style={{ padding: '4px 0' }}>{String(event.created_at).slice(0, 16).replace('T', ' ')} | {event.event_type}{event.notes ? ` | ${event.notes}` : ''}</div>)}</details>}
              </div>})}
            </div>
          </section>
        </>}
      </div>
    </div>
  );
}
