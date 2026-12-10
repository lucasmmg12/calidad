

import { useEffect, useState, useCallback, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '../utils/supabase';
import {
    LayoutDashboard,
    CheckCircle,
    Clock,
    ShieldAlert,
    X,
    Loader2,
    AlertCircle,
    AlertTriangle,
    Send,
    Eye,
    EyeOff,
    BrainCircuit,
    UserCog,
    Camera,
    Archive,
    Bell,
    XCircle,
    User,
    Phone,
    MessageSquare,
    Save,
    ChevronDown,
    Trash2,
    Download,
    FileSpreadsheet,
    CalendarDays,
    Building2,
    Filter,
    Search,
    Check,
    Link2,
    ExternalLink,
    Copy,
    ImagePlus,
    Reply,
    Edit2,
    Sparkles
} from 'lucide-react';
import { useMemo } from 'react';
import { CLASSIFICATION_CATEGORIES } from '../constants/classification_categories';
import { SECTOR_OPTIONS } from '../constants/sectors';
import { ORIGIN_OPTIONS } from '../constants/origin_options';
import type { UserProfile } from '../contexts/AuthContext';
import { generateId } from '../utils/compat';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { ChatWindow } from './ChatWindow';
import { ResolutionForm } from './ResolutionForm';
import { generateValidationPDF, isFelicitacionReport } from '../utils/validationPdfExport';
import { PDF_COLORS, loadLogoImage, drawLogoBadge, sanitizePdfText, applyInstitutionalFooters } from '../utils/pdfTheme';
import { exportCasesToExcel } from '../utils/institutionalExport';

// Discard Confirmation Modal Component
const DiscardConfirmationModal = ({
    isOpen,
    onClose,
    onConfirm,
    isDiscarding
}: {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    isDiscarding: boolean;
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl p-6 transform transition-all scale-100 animate-in zoom-in-95">
                <div className="flex flex-col items-center text-center">
                    <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                        <Archive className="w-6 h-6 text-gray-600" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">¿Descartar Reporte?</h3>
                    <p className="text-sm text-gray-500 mb-6">
                        El reporte se moverá a la bandeja de <span className="font-bold">Descartados</span> y no será visible en el tablero principal.
                    </p>

                    <div className="flex gap-3 w-full">
                        <button
                            onClick={onClose}
                            disabled={isDiscarding}
                            className="flex-1 py-2.5 px-4 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition-colors disabled:opacity-50"
                        >
                            Cancelar
                        </button>
                        <button
                            onClick={onConfirm}
                            disabled={isDiscarding}
                            className="flex-1 py-2.5 px-4 bg-gray-800 text-white font-bold rounded-xl hover:bg-gray-900 transition-colors shadow-lg shadow-gray-500/30 flex items-center justify-center gap-2 disabled:opacity-50"
                        >
                            {isDiscarding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Archive className="w-4 h-4" />}
                            Descartar
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};


// ==========================================================
// Shared Responsable Phone Selector (Cascading: Sector → Responsable)
// ==========================================================
const ResponsablePhoneSelector = ({
    responsables,
    loadingResponsables,
    phone,
    setPhone,
    selectedUserId,
    setSelectedUserId,
    reportSector,
}: {
    responsables: UserProfile[];
    loadingResponsables: boolean;
    phone: string;
    setPhone: (v: string) => void;
    selectedUserId: string;
    setSelectedUserId: (v: string) => void;
    reportSector?: string;
}) => {
    const [selectedSector, setSelectedSector] = useState(reportSector || '');
    const isManual = selectedUserId === '__manual__';

    // Filter responsables by selected sector
    const filteredBySecor = selectedSector
        ? responsables.filter(r => r.assigned_sectors?.includes(selectedSector))
        : [];

    const handleSectorChange = (sector: string) => {
        setSelectedSector(sector);
        // Reset responsable selection when sector changes
        setSelectedUserId('');
        setPhone('');
    };

    const handleSelect = (value: string) => {
        setSelectedUserId(value);
        if (value === '__manual__') {
            setPhone('');
        } else {
            const found = responsables.find(r => r.user_id === value);
            setPhone(found?.phone_number || '');
        }
    };

    const selectedProfile = responsables.find(r => r.user_id === selectedUserId);
    const selectedHasNoPhone = selectedUserId && selectedUserId !== '__manual__' && !selectedProfile?.phone_number;

    return (
        <div className="space-y-3">
            {/* STEP 1: Sector Selector */}
            <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block flex items-center gap-1.5">
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    Sector
                </label>
                <select
                    value={selectedSector}
                    onChange={(e) => handleSectorChange(e.target.value)}
                    className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-sanatorio-primary/50 transition-all text-sm bg-gray-50 focus:bg-white appearance-none cursor-pointer"
                >
                    <option value="">-- Seleccionar sector --</option>
                    {SECTOR_OPTIONS.map(s => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                </select>
            </div>

            {/* STEP 2: Responsable Selector (filtered by sector) */}
            {selectedSector && (
                <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5 block flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5" />
                        Responsable
                        {filteredBySecor.length > 0 && (
                            <span className="text-[10px] font-normal text-gray-400 ml-1">
                                ({filteredBySecor.length} disponible{filteredBySecor.length !== 1 ? 's' : ''})
                            </span>
                        )}
                    </label>
                    {loadingResponsables ? (
                        <div className="flex items-center gap-2 p-3 text-sm text-gray-400">
                            <Loader2 className="w-4 h-4 animate-spin" /> Cargando responsables...
                        </div>
                    ) : filteredBySecor.length > 0 ? (
                        <select
                            value={selectedUserId}
                            onChange={(e) => handleSelect(e.target.value)}
                            className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-sanatorio-primary/50 transition-all text-sm bg-gray-50 focus:bg-white appearance-none cursor-pointer"
                        >
                            <option value="">-- Seleccionar responsable --</option>
                            {filteredBySecor.map(r => (
                                <option key={r.user_id} value={r.user_id}>
                                    {r.display_name || r.user_id}{r.phone_number ? ` (${r.phone_number})` : ' ⚠️ Sin teléfono'}
                                </option>
                            ))}
                            <optgroup label="──────────">
                                <option value="__manual__">✏️ Ingresar número manualmente</option>
                            </optgroup>
                        </select>
                    ) : (
                        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm space-y-2">
                            <div className="flex items-center gap-2 text-amber-700 font-medium">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                No hay responsables asignados a este sector.
                            </div>
                            <button
                                type="button"
                                onClick={() => handleSelect('__manual__')}
                                className="text-xs font-bold text-sanatorio-primary hover:underline"
                            >
                                ✏️ Ingresar número manualmente
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* Warning if selected responsable has no phone */}
            {selectedHasNoPhone && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-700">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>Este responsable no tiene teléfono registrado. Ingrese el número manualmente.</span>
                </div>
            )}

            {/* Phone input */}
            <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 block flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    WhatsApp
                </label>
                <input
                    type="tel"
                    maxLength={10}
                    placeholder="Ej: 2645438114"
                    className={`w-full p-3 rounded-xl border outline-none focus:ring-2 focus:ring-sanatorio-primary/50 transition-all font-mono text-sm ${(isManual || selectedHasNoPhone)
                        ? 'border-gray-200 bg-gray-50 focus:bg-white'
                        : 'border-gray-100 bg-gray-100 text-gray-500 cursor-not-allowed'
                        }`}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    readOnly={!isManual && !selectedHasNoPhone}
                />
                <p className="text-[10px] text-gray-400 mt-1">
                    {isManual || selectedHasNoPhone
                        ? '10 dígitos sin 0 ni 15. Incluir código de área.'
                        : 'Auto-completado desde el perfil del responsable.'
                    }
                </p>
            </div>
        </div>
    );
};


// =====================================================
// Multi-Sector Referral Modal — Allows assigning to N sectors
// =====================================================
interface SectorAssignmentRow {
    id: string;
    sector: string;
    selectedUserId: string; // legacy single selection / '__manual__'
    phone: string; // primary phone (for manual entry)
    selectedUserIds: string[]; // multi-select: user_ids
    phones: string[]; // all phones to notify
    sendToAll: boolean; // flag: send to entire sector
}

const MultiSectorRowSelector = ({
    row,
    onUpdate,
    onRemove,
    canRemove,
    responsables,
    loadingResponsables,
}: {
    row: SectorAssignmentRow;
    onUpdate: (updated: SectorAssignmentRow) => void;
    onRemove: () => void;
    canRemove: boolean;
    responsables: UserProfile[];
    loadingResponsables: boolean;
}) => {
    const isManual = row.selectedUserId === '__manual__';

    const filteredBySector = row.sector
        ? responsables.filter(r => r.assigned_sectors?.includes(row.sector))
        : [];

    const sectorPhonesAvailable = filteredBySector.filter(r => r.phone_number);

    const handleToggleAll = () => {
        if (row.sendToAll) {
            // Deselect all
            onUpdate({ ...row, sendToAll: false, selectedUserIds: [], phones: [], selectedUserId: '', phone: '' });
        } else {
            // Select all with phones
            const allIds = sectorPhonesAvailable.map(r => r.user_id);
            const allPhones = sectorPhonesAvailable.map(r => r.phone_number!).filter(Boolean);
            onUpdate({ ...row, sendToAll: true, selectedUserIds: allIds, phones: allPhones, selectedUserId: allIds[0] || '', phone: allPhones[0] || '' });
        }
    };

    const handleToggleUser = (userId: string) => {
        const user = responsables.find(r => r.user_id === userId);
        if (!user?.phone_number) return;

        const isSelected = row.selectedUserIds.includes(userId);
        let newIds: string[];
        let newPhones: string[];

        if (isSelected) {
            newIds = row.selectedUserIds.filter(id => id !== userId);
            newPhones = row.phones.filter(p => p !== user.phone_number);
        } else {
            newIds = [...row.selectedUserIds, userId];
            newPhones = [...row.phones, user.phone_number!];
        }

        const allSelected = newIds.length === sectorPhonesAvailable.length && sectorPhonesAvailable.length > 0;
        onUpdate({
            ...row,
            sendToAll: allSelected,
            selectedUserIds: newIds,
            phones: newPhones,
            selectedUserId: newIds[0] || '',
            phone: newPhones[0] || '',
        });
    };

    return (
        <div className="relative bg-gray-50 p-4 rounded-xl border border-gray-200 space-y-3 transition-all hover:border-gray-300">
            {canRemove && (
                <button
                    type="button"
                    onClick={onRemove}
                    className="absolute top-2 right-2 p-1.5 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-50 transition-all"
                    title="Quitar sector"
                >
                    <X className="w-4 h-4" />
                </button>
            )}

            {/* Sector */}
            <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 block">Sector</label>
                <select
                    value={row.sector}
                    onChange={(e) => onUpdate({ ...row, sector: e.target.value, selectedUserId: '', phone: '', selectedUserIds: [], phones: [], sendToAll: false })}
                    className="w-full p-2.5 rounded-lg border border-gray-200 outline-none focus:ring-2 focus:ring-sanatorio-primary/50 transition-all text-sm bg-white"
                >
                    <option value="">-- Seleccionar sector --</option>
                    {SECTOR_OPTIONS.map(s => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                </select>
            </div>

            {/* Responsables — Multi-select with checkboxes */}
            {row.sector && (
                <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 block">
                        Responsables
                        {sectorPhonesAvailable.length > 0 && (
                            <span className="text-[9px] font-normal text-gray-400 ml-1">
                                ({sectorPhonesAvailable.length} con teléfono)
                            </span>
                        )}
                    </label>
                    {loadingResponsables ? (
                        <div className="flex items-center gap-2 p-2 text-xs text-gray-400">
                            <Loader2 className="w-3 h-3 animate-spin" /> Cargando...
                        </div>
                    ) : sectorPhonesAvailable.length > 0 ? (
                        <div className="bg-white rounded-lg border border-gray-200 divide-y divide-gray-100 max-h-40 overflow-y-auto">
                            {/* Select All */}
                            <label className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-blue-50/50 transition-colors">
                                <input
                                    type="checkbox"
                                    checked={row.sendToAll}
                                    onChange={handleToggleAll}
                                    className="w-4 h-4 rounded border-gray-300 text-sanatorio-primary focus:ring-sanatorio-primary/50"
                                />
                                <div className="flex-1">
                                    <span className="text-xs font-bold text-sanatorio-primary">📢 Enviar a todo el sector</span>
                                    <p className="text-[10px] text-gray-400">Notifica a los {sectorPhonesAvailable.length} responsables</p>
                                </div>
                            </label>
                            {/* Individual responsables */}
                            {filteredBySector.map(r => (
                                <label
                                    key={r.user_id}
                                    className={`flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-gray-50 transition-colors ${!r.phone_number ? 'opacity-40' : ''}`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={row.selectedUserIds.includes(r.user_id)}
                                        onChange={() => handleToggleUser(r.user_id)}
                                        disabled={!r.phone_number}
                                        className="w-4 h-4 rounded border-gray-300 text-sanatorio-primary focus:ring-sanatorio-primary/50"
                                    />
                                    <div className="flex-1 min-w-0">
                                        <span className="text-xs font-medium text-gray-700 truncate block">{r.display_name || r.user_id}</span>
                                        <span className="text-[10px] text-gray-400">
                                            {r.phone_number ? r.phone_number : '⚠️ Sin teléfono'}
                                        </span>
                                    </div>
                                </label>
                            ))}
                        </div>
                    ) : (
                        <div className="flex items-center justify-between p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs">
                            <span className="text-amber-700 flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Sin responsables</span>
                            <button type="button" onClick={() => onUpdate({ ...row, selectedUserId: '__manual__', phone: '', selectedUserIds: [], phones: [], sendToAll: false })} className="text-sanatorio-primary font-bold hover:underline">Manual</button>
                        </div>
                    )}

                    {/* Manual entry option */}
                    {sectorPhonesAvailable.length > 0 && (
                        <button
                            type="button"
                            onClick={() => {
                                if (isManual) {
                                    onUpdate({ ...row, selectedUserId: '', phone: '', selectedUserIds: [], phones: [], sendToAll: false });
                                } else {
                                    onUpdate({ ...row, selectedUserId: '__manual__', phone: '', selectedUserIds: [], phones: [], sendToAll: false });
                                }
                            }}
                            className={`mt-1.5 text-[10px] font-bold flex items-center gap-1 ${isManual ? 'text-sanatorio-primary' : 'text-gray-400 hover:text-sanatorio-primary'} transition-colors`}
                        >
                            ✏️ {isManual ? 'Cancelar ingreso manual' : 'Ingresar número manualmente'}
                        </button>
                    )}
                </div>
            )}

            {/* Manual Phone Input */}
            {row.sector && isManual && (
                <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1 block">WhatsApp (Manual)</label>
                    <input
                        type="tel"
                        maxLength={10}
                        placeholder="2645438114"
                        className="w-full p-2.5 rounded-lg border border-gray-200 bg-white outline-none focus:ring-2 focus:ring-sanatorio-primary/50 transition-all font-mono text-sm"
                        value={row.phone}
                        onChange={(e) => onUpdate({ ...row, phone: e.target.value.replace(/\D/g, ''), phones: [e.target.value.replace(/\D/g, '')], selectedUserIds: [] })}
                    />
                </div>
            )}

            {/* Selected summary */}
            {row.phones.length > 1 && (
                <div className="flex items-center gap-1.5 text-[10px] text-green-600 font-bold">
                    <CheckCircle className="w-3 h-3" /> {row.phones.length} responsables seleccionados
                </div>
            )}
            {row.phones.length === 1 && (
                <div className="flex items-center gap-1.5 text-[10px] text-green-600 font-bold">
                    <CheckCircle className="w-3 h-3" /> Listo para enviar
                </div>
            )}
        </div>
    );
};

const ReferralModal = ({
    isOpen,
    onClose,
    onConfirm,
    isSending,
    responsables,
    loadingResponsables,
    reportSector,
    reportFindingType,
}: {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (type: 'simple' | 'desvio' | 'adverse' | 'felicitacion', responsiblePhone: string, sectorAssignments?: SectorAssignmentRow[]) => void;
    isSending: boolean;
    responsables: UserProfile[];
    loadingResponsables: boolean;
    reportSector?: string;
    reportFindingType?: string;
}) => {
    const [managementType, setManagementType] = useState<'simple' | 'desvio' | 'adverse' | 'felicitacion'>('simple');
    const [rows, setRows] = useState<SectorAssignmentRow[]>([
        { id: generateId(), sector: reportSector || '', selectedUserId: '', phone: '', selectedUserIds: [], phones: [], sendToAll: false }
    ]);

    useEffect(() => {
        if (isOpen) {
            // Auto-select 'felicitacion' type when the report is a Felicitación
            setManagementType(reportFindingType === 'Felicitación' ? 'felicitacion' : 'simple');
            setRows([{ id: generateId(), sector: reportSector || '', selectedUserId: '', phone: '', selectedUserIds: [], phones: [], sendToAll: false }]);
        }
    }, [isOpen]);

    const addRow = () => {
        setRows(prev => [...prev, { id: generateId(), sector: '', selectedUserId: '', phone: '', selectedUserIds: [], phones: [], sendToAll: false }]);
    };

    const updateRow = (id: string, updated: SectorAssignmentRow) => {
        setRows(prev => prev.map(r => r.id === id ? updated : r));
    };

    const removeRow = (id: string) => {
        setRows(prev => prev.filter(r => r.id !== id));
    };

    const validRows = rows.filter(r => r.sector && (r.phones.length > 0 || r.phone.length >= 8));
    const isMultiSector = rows.length > 1;

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl p-6 transform transition-all scale-100 animate-in zoom-in-95 max-h-[90vh] flex flex-col">
                <div className="flex items-center justify-between mb-1">
                    <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                        <Send className="w-5 h-5 text-sanatorio-primary" />
                        Derivar Caso
                    </h3>
                    {isMultiSector && (
                        <span className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-bold uppercase tracking-wider">
                            Multi-Sector
                        </span>
                    )}
                </div>
                <p className="text-sm text-gray-500 mb-5">
                    {isMultiSector
                        ? 'Se enviará un enlace individual a cada responsable asignado.'
                        : 'Se enviará un enlace de gestión vía WhatsApp al responsable.'
                    }
                </p>

                <div className="flex-1 overflow-y-auto pr-1 space-y-4 mb-5 custom-scrollbar">
                    {/* Tipo de Gestión (shared) */}
                    <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                        <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 block">Tipo de Gestión Requerida</label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <button onClick={() => setManagementType('simple')} className={`p-2 rounded-lg text-xs font-bold transition-all border ${managementType === 'simple' ? 'bg-white border-blue-500 text-blue-700 shadow-sm ring-1 ring-blue-500' : 'border-transparent text-gray-500 hover:bg-gray-100'}`}>⚡ Simple</button>
                            <button onClick={() => setManagementType('desvio')} className={`p-2 rounded-lg text-xs font-bold transition-all border ${managementType === 'desvio' ? 'bg-white border-orange-500 text-orange-700 shadow-sm ring-1 ring-orange-500' : 'border-transparent text-gray-500 hover:bg-gray-100'}`}>🔧 Desvío</button>
                            <button onClick={() => setManagementType('adverse')} className={`p-2 rounded-lg text-xs font-bold transition-all border ${managementType === 'adverse' ? 'bg-white border-red-500 text-red-700 shadow-sm ring-1 ring-red-500' : 'border-transparent text-gray-500 hover:bg-gray-100'}`}>⚠️ Evento A.</button>
                            <button onClick={() => setManagementType('felicitacion')} className={`p-2 rounded-lg text-xs font-bold transition-all border ${managementType === 'felicitacion' ? 'bg-white border-green-500 text-green-700 shadow-sm ring-1 ring-green-500' : 'border-transparent text-gray-500 hover:bg-gray-100'}`}>🌟 Felicitación</button>
                        </div>
                        <div className="mt-3 p-3 bg-white rounded-lg border border-gray-100 text-xs text-gray-600">
                            {managementType === 'simple' && <p className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>Solo solicita <strong>Acción Inmediata</strong>.</p>}
                            {managementType === 'desvio' && <p className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-orange-500"></span>Solicita <strong>Acción Inmediata + RCA + Plan</strong>.</p>}
                            {managementType === 'adverse' && <p className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>Solicita <strong>Acción Inmediata + RCA + Plan</strong> (Crítico).</p>}
                            {managementType === 'felicitacion' && <p className="flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-green-500"></span>Solo solicita <strong>Agradecimiento o Acuse</strong>.</p>}
                        </div>
                    </div>

                    {/* Sector Assignment Rows */}
                    {rows.map((row, idx) => (
                        <div key={row.id}>
                            {rows.length > 1 && (
                                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                                    Asignación {idx + 1} de {rows.length}
                                </p>
                            )}
                            <MultiSectorRowSelector
                                row={row}
                                onUpdate={(updated) => updateRow(row.id, updated)}
                                onRemove={() => removeRow(row.id)}
                                canRemove={rows.length > 1}
                                responsables={responsables}
                                loadingResponsables={loadingResponsables}
                            />
                        </div>
                    ))}

                    {/* Add Sector Button */}
                    <button
                        type="button"
                        onClick={addRow}
                        className="w-full py-2.5 px-4 border-2 border-dashed border-gray-200 rounded-xl text-sm font-bold text-gray-400 hover:text-sanatorio-primary hover:border-sanatorio-primary/30 hover:bg-sanatorio-primary/5 transition-all flex items-center justify-center gap-2"
                    >
                        <span className="text-lg leading-none">+</span> Agregar otro sector
                    </button>
                </div>

                {/* Summary & Actions */}
                {validRows.length > 1 && (
                    <div className="mb-4 p-3 bg-indigo-50 border border-indigo-100 rounded-xl">
                        <p className="text-xs font-bold text-indigo-700 mb-1">Resumen Multi-Sector</p>
                        <div className="flex flex-wrap gap-1.5">
                            {validRows.map(r => {
                                const sectorLabel = SECTOR_OPTIONS.find(s => s.value === r.sector)?.label || r.sector;
                                return (
                                    <span key={r.id} className="px-2 py-0.5 bg-white rounded-full text-[10px] font-bold text-indigo-600 border border-indigo-200">
                                        {sectorLabel}
                                    </span>
                                );
                            })}
                        </div>
                        <p className="text-[10px] text-indigo-500 mt-1.5">{validRows.length} sectores serán notificados simultáneamente</p>
                    </div>
                )}

                <div className="flex gap-3 w-full flex-shrink-0">
                    <button onClick={onClose} disabled={isSending} className="flex-1 py-2.5 px-4 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition-colors disabled:opacity-50">Cancelar</button>
                    <button
                        onClick={() => onConfirm(managementType, validRows[0]?.phone || '', validRows.length > 0 ? validRows : undefined)}
                        disabled={isSending || validRows.length === 0}
                        className={`flex-1 py-2.5 px-4 text-white font-bold rounded-xl hover:opacity-90 transition-colors shadow-lg flex items-center justify-center gap-2 disabled:opacity-50 ${managementType === 'felicitacion' ? 'bg-gradient-to-r from-amber-400 to-yellow-500 shadow-amber-500/30' : 'bg-sanatorio-primary'}`}
                    >
                        {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        {managementType === 'felicitacion' 
                            ? (validRows.length > 1 ? `Enviar Felicitación a ${validRows.length} sectores` : 'Enviar Felicitación 🎉') 
                            : (validRows.length > 1 ? `Enviar a ${validRows.length} sectores` : 'Enviar Solicitud')}
                    </button>
                </div>
            </div>
        </div>
    );
};

// Feedback Modal Component (Success/Error)
const FeedbackModal = ({
    isOpen,
    onClose,
    type,
    title,
    message
}: {
    isOpen: boolean;
    onClose: () => void;
    type: 'success' | 'error';
    title: string;
    message: string;
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[80] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl p-6 transform transition-all scale-100 animate-in zoom-in-95 text-center">
                <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-4 mx-auto ${type === 'success' ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                    {type === 'success' ? <CheckCircle className="w-8 h-8" /> : <AlertCircle className="w-8 h-8" />}
                </div>

                <h3 className="text-xl font-bold text-gray-900 mb-2">{title}</h3>
                <p className="text-sm text-gray-500 mb-6 leading-relaxed">
                    {message}
                </p>

                <button
                    onClick={onClose}
                    className={`w-full py-3 px-4 text-white font-bold rounded-xl transition-colors shadow-lg flex items-center justify-center gap-2
                        ${type === 'success' ? 'bg-green-600 hover:bg-green-700 shadow-green-500/30' : 'bg-red-600 hover:bg-red-700 shadow-red-500/30'}
                    `}
                >
                    {type === 'success' ? 'Aceptar' : 'Entendido'}
                </button>
            </div>
        </div>
    );
};

// Reopen Case Modal Component (Hybrid)
const ReopenModal = ({
    isOpen,
    onClose,
    onConfirm,
    isSubmitting,
}: {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (reason: string) => void;
    isSubmitting: boolean;
}) => {
    const [reason, setReason] = useState('');

    useEffect(() => {
        if (isOpen) setReason('');
    }, [isOpen]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6 transform transition-all scale-100 animate-in zoom-in-95">
                <h3 className="text-xl font-bold text-gray-900 mb-1 flex items-center gap-2">
                    <span className="p-2 bg-red-100 rounded-lg text-red-600"><AlertCircle className="w-5 h-5" /></span>
                    Reapertura de Caso
                </h3>
                <p className="text-sm text-gray-500 mb-6">
                    Indique el motivo de la corrección. Luego podrá derivar el caso a los sectores correspondientes.
                </p>

                <div className="space-y-4 mb-6">
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 block">Motivo de Corrección</label>
                        <textarea
                            className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-sanatorio-primary/50 transition-all text-sm min-h-[100px] bg-gray-50 focus:bg-white"
                            placeholder="Ej: La evidencia adjunta no es suficiente..."
                            value={reason}
                            autoFocus
                            onChange={(e) => setReason(e.target.value)}
                        />
                    </div>

                    <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex gap-2 items-start">
                        <AlertCircle className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
                        <p className="text-xs text-blue-700">
                            Al confirmar, se reseteará la resolución y se abrirá el panel de derivación para reenviar a uno o más sectores.
                        </p>
                    </div>
                </div>

                <div className="flex gap-3 w-full">
                    <button
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="flex-1 py-2.5 px-4 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition-colors disabled:opacity-50"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={() => onConfirm(reason)}
                        disabled={!reason.trim() || isSubmitting}
                        className="flex-1 py-2.5 px-4 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-500/30 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <BrainCircuit className="w-4 h-4" />}
                        Confirmar y Derivar
                    </button>
                </div>
            </div>
        </div>
    );
};

// Quality Return Modal (Rechazo) — Hybrid
const QualityReturnModal = ({
    isOpen,
    onClose,
    onConfirm,
    initialPhone,
    isSubmitting,
    responsables,
    loadingResponsables,
    reportSector,
}: {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (reason: string, phone: string) => void;
    initialPhone: string;
    isSubmitting: boolean;
    responsables: UserProfile[];
    loadingResponsables: boolean;
    reportSector?: string;
}) => {
    const [reason, setReason] = useState('');
    const [phone, setPhone] = useState(initialPhone || '');
    const [selectedUserId, setSelectedUserId] = useState('');

    useEffect(() => {
        if (isOpen) {
            setReason('');
            if (initialPhone) {
                const found = responsables.find(r => r.phone_number === initialPhone);
                if (found) {
                    setSelectedUserId(found.user_id);
                    setPhone(found.phone_number || '');
                } else {
                    setSelectedUserId('__manual__');
                    setPhone(initialPhone);
                }
            } else {
                setSelectedUserId('');
                setPhone('');
            }
        }
    }, [isOpen, initialPhone, responsables]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6 transform transition-all scale-100 animate-in zoom-in-95">
                <h3 className="text-xl font-bold text-gray-900 mb-1 flex items-center gap-2">
                    <span className="p-2 bg-purple-100 rounded-lg text-purple-600"><BrainCircuit className="w-5 h-5" /></span>
                    Devolver a Responsable
                </h3>
                <p className="text-sm text-gray-500 mb-6">
                    El caso volverá a estado "En Gestión" para que el responsable realice correcciones.
                </p>

                <div className="space-y-4 mb-6">
                    <div>
                        <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 block">Motivo de Devolución</label>
                        <textarea
                            className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-purple-500/50 transition-all text-sm min-h-[100px] bg-gray-50 focus:bg-white"
                            placeholder="Ej: El plan de acción es insuficiente..."
                            value={reason}
                            autoFocus
                            onChange={(e) => setReason(e.target.value)}
                        />
                    </div>

                    <ResponsablePhoneSelector
                        responsables={responsables}
                        loadingResponsables={loadingResponsables}
                        phone={phone}
                        setPhone={setPhone}
                        selectedUserId={selectedUserId}
                        setSelectedUserId={setSelectedUserId}
                        reportSector={reportSector}
                    />
                </div>

                <div className="flex gap-3 w-full">
                    <button
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="flex-1 py-2.5 px-4 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition-colors disabled:opacity-50"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={() => onConfirm(reason, phone)}
                        disabled={!reason.trim() || isSubmitting}
                        className="flex-1 py-2.5 px-4 bg-purple-600 text-white font-bold rounded-xl hover:bg-purple-700 transition-colors shadow-lg shadow-purple-500/30 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        Confirmar Devolución
                    </button>
                </div>
            </div>
        </div>
    );
};

// Quality Approve Modal
const QualityApproveModal = ({
    isOpen,
    onClose,
    onConfirm,
    isSubmitting
}: {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    isSubmitting: boolean;
}) => {
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl p-6 transform transition-all scale-100 animate-in zoom-in-95 text-center">
                <div className="w-16 h-16 rounded-full bg-green-100 text-green-600 flex items-center justify-center mb-4 mx-auto">
                    <CheckCircle className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">¿Aprobar y Cerrar Caso?</h3>
                <p className="text-sm text-gray-500 mb-6">
                    Esta acción finalizará el reporte y notificará al usuario original (si corresponde).
                </p>

                <div className="flex gap-3 w-full">
                    <button
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="flex-1 py-2.5 px-4 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition-colors disabled:opacity-50"
                    >
                        Cancelar
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={isSubmitting}
                        className="flex-1 py-2.5 px-4 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 transition-colors shadow-lg shadow-green-500/30 flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                        Aprobar
                    </button>
                </div>
            </div>
        </div>
    );
};

import { useAuth } from '../contexts/AuthContext';
import { useImageViewer } from '../contexts/ImageViewerContext';

// ... (other imports remain, just ensuring useAuth is imported)

export const Dashboard = () => {
    const { role, sectors, isAdmin } = useAuth();
    const { openViewer } = useImageViewer();
    const [reports, setReports] = useState<any[]>([]);
    const [responsables, setResponsables] = useState<UserProfile[]>([]);
    const [loadingResponsables, setLoadingResponsables] = useState(false);
    const [loading, setLoading] = useState(true);
    const [selectedReport, setSelectedReport] = useState<any>(null);
    const [, setUpdatingColor] = useState(false);

    // Modals
    const [showDiscardModal, setShowDiscardModal] = useState(false);
    const [showReferralModal, setShowReferralModal] = useState(false);
    const [showReopenModal, setShowReopenModal] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false); // Toggle Notification Panel
    const [isDiscarding, setIsDiscarding] = useState(false);
    const [isReopening, setIsReopening] = useState(false);
    const [isSendingReferral, setIsSendingReferral] = useState(false);
    const [showQualityReturnModal, setShowQualityReturnModal] = useState(false);
    const [showQualityApproveModal, setShowQualityApproveModal] = useState(false);
    const [isProcessingQuality, setIsProcessingQuality] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);
    const [linkCopied, setLinkCopied] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // Sector assignments state (shared by multi_sector_pending & quality_validation views)
    const [sectorAssignmentsData, setSectorAssignmentsData] = useState<any[]>([]);
    const [loadingAssignments, setLoadingAssignments] = useState(true);
    const [expandedSector, setExpandedSector] = useState<string | null>(null);
    const [expandedLogEntry, setExpandedLogEntry] = useState<number | null>(null);
    const [sendingReminderId, setSendingReminderId] = useState<string | null>(null);

    // Synchronous guard ref to prevent double-click race conditions on WhatsApp sends
    const actionInProgressRef = useRef(false);

    // Rejection reply state
    const [showReplyModal, setShowReplyModal] = useState(false);
    const [replyMessage, setReplyMessage] = useState('');
    const [replyImages, setReplyImages] = useState<File[]>([]);
    const [replyImagePreviews, setReplyImagePreviews] = useState<string[]>([]);
    const [sendingReply, setSendingReply] = useState(false);
    const replyFileInputRef = useRef<HTMLInputElement>(null);

    // Chat state
    const [chatPhone, setChatPhone] = useState<string | null>(null);
    const [chatContactName, setChatContactName] = useState<string>('');
    const [showChatWarningModal, setShowChatWarningModal] = useState(false);
    const [pendingChatPhone, setPendingChatPhone] = useState<string>('');
    const [pendingChatName, setPendingChatName] = useState<string>('');

    const handleOpenChat = (phone: string, name: string) => {
        const normalizedPhone = phone.replace(/\D/g, '');
        if (role === 'responsable' || role === 'directivo') {
            setPendingChatPhone(normalizedPhone);
            setPendingChatName(name);
            setShowChatWarningModal(true);
        } else {
            setChatPhone(normalizedPhone);
            setChatContactName(name);
        }
    };

    // Handle adding images to the reply modal
    const handleReplyImageAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;
        const newFiles = [...replyImages, ...files].slice(0, 5); // max 5 images
        setReplyImages(newFiles);
        // Generate previews
        const previews = newFiles.map(f => URL.createObjectURL(f));
        // Revoke old previews
        replyImagePreviews.forEach(p => URL.revokeObjectURL(p));
        setReplyImagePreviews(previews);
        // Reset input so same file can be re-selected
        if (replyFileInputRef.current) replyFileInputRef.current.value = '';
    };

    const handleRemoveReplyImage = (index: number) => {
        URL.revokeObjectURL(replyImagePreviews[index]);
        setReplyImages(prev => prev.filter((_, i) => i !== index));
        setReplyImagePreviews(prev => prev.filter((_, i) => i !== index));
    };

    // Send reply to the sector that rejected — message + images via WhatsApp
    const handleReplyToRejection = async () => {
        if (!selectedReport || (!replyMessage.trim() && replyImages.length === 0)) return;
        setSendingReply(true);

        try {
            // 1. Find the phone number of the sector that rejected (latest rejection)
            const rejectedAssignment = [...sectorAssignmentsData].reverse().find(a => a.status === 'rejected');
            // For assignment_rejected status, also check report-level data
            let targetPhone = rejectedAssignment?.assigned_phone || '';

            // Fallback: try to get phone from report's sector assignment data
            if (!targetPhone && sectorAssignmentsData.length > 0) {
                const lastAssignment = sectorAssignmentsData[sectorAssignmentsData.length - 1];
                targetPhone = lastAssignment?.assigned_phone || '';
            }

            if (!targetPhone) {
                setFeedbackModal({ isOpen: true, type: 'error', title: 'Sin teléfono', message: 'No se encontró un número de teléfono para responder al sector.' });
                setSendingReply(false);
                return;
            }

            const normalizedPhone = targetPhone.replace(/\D/g, '').replace(/^549?/, '');
            const botNumber = `549${normalizedPhone}`;

            if (normalizedPhone.length < 10) {
                setFeedbackModal({ isOpen: true, type: 'error', title: 'Teléfono inválido', message: 'El número de teléfono del sector no es válido.' });
                setSendingReply(false);
                return;
            }

            // 2. Upload images to Supabase Storage and collect URLs
            const uploadedUrls: string[] = [];
            for (const file of replyImages) {
                const ext = file.name.split('.').pop() || 'png';
                const fileName = `reply_${Date.now()}_${Math.random().toString(36).substring(2, 6)}.${ext}`;
                const { error: uploadErr } = await supabase.storage
                    .from('whatsapp-media')
                    .upload(fileName, file);
                if (uploadErr) {
                    console.error('[Reply] Upload error:', uploadErr);
                    throw new Error(`Error al subir imagen: ${uploadErr.message}`);
                }
                const { data: urlData } = supabase.storage
                    .from('whatsapp-media')
                    .getPublicUrl(fileName);
                uploadedUrls.push(urlData.publicUrl);
            }

            // 3. Send message via WhatsApp (send-whatsapp Edge Function)
            const messageText = replyMessage.trim() || '';
            const trackingId = selectedReport.tracking_id;

            // If there are images, send them (one message per image with text on first)
            if (uploadedUrls.length > 0) {
                // Template message text
                if (messageText) {
                    await supabase.functions.invoke('send-whatsapp', {
                        body: {
                            number: botNumber,
                            templateName: '6_respuesta_del_depto_de_calidad_al_sector',
                            languageCode: 'es_AR',
                            templateVariables: [trackingId, messageText],
                        },
                    });
                }
                // Send images separately as standard messages (best-effort outside 24h window)
                for (let i = 0; i < uploadedUrls.length; i++) {
                    await supabase.functions.invoke('send-whatsapp', {
                        body: {
                            number: botNumber,
                            message: `Imagen adjunta - Caso ${trackingId}`,
                            mediaUrl: uploadedUrls[i],
                        },
                    });
                }
            } else {
                // Text only template
                await supabase.functions.invoke('send-whatsapp', {
                    body: {
                        number: botNumber,
                        templateName: '6_respuesta_del_depto_de_calidad_al_sector',
                        languageCode: 'es_AR',
                        templateVariables: [trackingId, messageText],
                    },
                });
            }

            // 4. Log the reply in the report notes timeline
            const timestamp = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
            const imgNote = uploadedUrls.length > 0 ? ` (con ${uploadedUrls.length} imagen${uploadedUrls.length > 1 ? 'es' : ''})` : '';
            const logEntry = `[${timestamp}] 💬 RESPUESTA A SECTOR: ${messageText}${imgNote}`;
            const currentNotes = selectedReport.notes || '';
            const updatedNotes = currentNotes ? `${currentNotes}\n\n${logEntry}` : logEntry;

            await supabase
                .from('reports')
                .update({ notes: updatedNotes })
                .eq('id', selectedReport.id);

            // 5. Clean up and close
            replyImagePreviews.forEach(p => URL.revokeObjectURL(p));
            setReplyMessage('');
            setReplyImages([]);
            setReplyImagePreviews([]);
            setShowReplyModal(false);

            setFeedbackModal({
                isOpen: true,
                type: 'success',
                title: 'Respuesta Enviada',
                message: `Se envió la respuesta al sector por WhatsApp${imgNote}.`,
            });

            // Refresh report data
            if (selectedReport.id) {
                const { data: updatedReport } = await supabase
                    .from('reports')
                    .select('*')
                    .eq('id', selectedReport.id)
                    .single();
                if (updatedReport) {
                    setSelectedReport(updatedReport);
                }
            }
        } catch (err: any) {
            console.error('[Reply] Error:', err);
            setFeedbackModal({
                isOpen: true,
                type: 'error',
                title: 'Error al Enviar',
                message: err.message || 'No se pudo enviar la respuesta.',
            });
        } finally {
            setSendingReply(false);
        }
    };

    // Send reminder WhatsApp for a pending sector assignment
    const handleSendReminder = async (assignment: any) => {
        if (!selectedReport || sendingReminderId) return;
        setSendingReminderId(assignment.id);
        try {
            const sectorLabel = SECTOR_OPTIONS.find(s => s.value === assignment.sector)?.label || assignment.sector;
            const resolutionLink = `${window.location.origin}/resolver-caso/${selectedReport.tracking_id}/${assignment.id}`;
            const botNumber = `549${(assignment.assigned_phone || '').replace(/\D/g, '').replace(/^549?/, '')}`;

            if (botNumber.length < 12) {
                setFeedbackModal({ isOpen: true, type: 'error', title: 'Sin teléfono', message: 'No hay un número de teléfono válido para esta asignación.' });
                setSendingReminderId(null);
                return;
            }

            const { error } = await supabase.functions.invoke('send-whatsapp', {
                body: {
                    number: botNumber,
                    templateName: '8_recordatorio_manual_de_caso_pendiente_al_sector',
                    languageCode: 'en',
                    templateVariables: [selectedReport.tracking_id, sectorLabel, resolutionLink]
                }
            });

            if (error) {
                setFeedbackModal({ isOpen: true, type: 'error', title: 'Error', message: 'No se pudo enviar el recordatorio.' });
            } else {
                setFeedbackModal({ isOpen: true, type: 'success', title: 'Recordatorio Enviado', message: `Se reenvió la notificación a ${sectorLabel} (${assignment.assigned_phone}).` });
            }
        } catch (err) {
            console.error('[Reminder] Error:', err);
            setFeedbackModal({ isOpen: true, type: 'error', title: 'Error', message: 'Error inesperado al enviar recordatorio.' });
        } finally {
            setSendingReminderId(null);
        }
    };

    // Fetch sector assignments when a report is selected
    useEffect(() => {
        if (!selectedReport?.id) {
            setSectorAssignmentsData([]);
            setLoadingAssignments(false);
            setExpandedSector(null);
            return;
        }
        // Fetch sector assignments for any status that could have them
        const fetchableStatuses = ['multi_sector_pending', 'quality_validation', 'pending_resolution', 'assignment_rejected', 'resolved'];
        if (fetchableStatuses.includes(selectedReport.status)) {
            const fetchAssignments = async () => {
                setLoadingAssignments(true);
                setExpandedSector(null);
                const { data, error } = await supabase
                    .from('sector_assignments')
                    .select('*')
                    .eq('report_id', selectedReport.id)
                    .order('created_at', { ascending: true });

                if (!error && data) {
                    // Show ALL assignments (no deduplication)
                    // Each assignment represents a "round" of resolution
                    // Rejected rounds are historical records visible to Calidad
                    setSectorAssignmentsData(data);
                } else {
                    setSectorAssignmentsData([]);
                }
                setLoadingAssignments(false);
            };
            fetchAssignments();
        } else {
            setSectorAssignmentsData([]);
            setLoadingAssignments(false);
        }
    }, [selectedReport?.id, selectedReport?.status]);

    // Observations state
    const [observationText, setObservationText] = useState('');
    const [isSavingObservation, setIsSavingObservation] = useState(false);
    const [observationSaved, setObservationSaved] = useState(false);

    // AI Summary editing & PDF visibility state
    const [isEditingAiSummary, setIsEditingAiSummary] = useState(false);
    const [editedAiSummary, setEditedAiSummary] = useState('');
    const [isSavingAiSummary, setIsSavingAiSummary] = useState(false);
    const [hideAiSummaryInPdf, setHideAiSummaryInPdf] = useState(false);

    // Inline Resolution State (so Sector Responsables / Admins can respond directly inside the Dashboard modal)
    const [showInlineResolution, setShowInlineResolution] = useState(false);
    const [inlineAssignmentTarget, setInlineAssignmentTarget] = useState<any | null>(null);
    const [showInlineRejectModal, setShowInlineRejectModal] = useState(false);
    const [inlineRejectReason, setInlineRejectReason] = useState('');
    const [isRejectingInline, setIsRejectingInline] = useState(false);

    // Sync observation text & AI summary when a report is selected
    useEffect(() => {
        if (selectedReport) {
            setObservationText(selectedReport.quality_observations || '');
            setObservationSaved(false);
            setEditedAiSummary(selectedReport.ai_summary || '');
            setIsEditingAiSummary(false);
            setHideAiSummaryInPdf(false);
            setShowInlineResolution(false);
            setInlineAssignmentTarget(null);
            setShowInlineRejectModal(false);
            setInlineRejectReason('');
        }
    }, [selectedReport?.id]);

    const buildInlineResolutionReportData = (report: any, assignment?: any | null) => {
        const isFelicitacionCase =
            report.finding_type === 'Felicitación' ||
            report.ai_category === 'Felicitación' ||
            assignment?.management_type === 'felicitacion' ||
            report.management_type === 'felicitacion';

        if (assignment) {
            const getAssignmentStep = () => {
                if (isFelicitacionCase && !assignment.immediate_action) return 'step1_pending';
                if (assignment.status === 'resolved' || assignment.status === 'quality_validation') return 'step2_submitted';
                if (report.resolution_step === 'step2_draft') return 'step2_draft';
                if (report.resolution_step === 'step1_completed') return 'step1_completed';
                if (assignment.immediate_action) return 'step1_completed';
                return 'step1_pending';
            };

            const needsRCA = !isFelicitacionCase && (assignment.management_type === 'desvio' || assignment.management_type === 'adverse');
            const assignmentDraft = (assignment.root_cause || assignment.corrective_plan || assignment.implementation_date)
                ? {
                    rootCause: assignment.root_cause || '',
                    correctivePlan: assignment.corrective_plan || '',
                    implementationDate: assignment.implementation_date || '',
                }
                : null;

            return {
                id: report.id,
                trackingId: report.tracking_id,
                description: report.content,
                isAdverseEvent: needsRCA,
                sector: assignment.sector || report.sector,
                originSector: report.origin_sector || report.reporter_sector || '',
                reporterSector: report.reporter_sector || '',
                contactNumber: report.contact_number,
                isAnonymous: report.is_anonymous || false,
                assignmentId: assignment.id,
                status: assignment.status,
                resolutionStep: getAssignmentStep(),
                draftData: assignmentDraft || report.draft_data || null,
                draftUpdatedAt: report.draft_updated_at || null,
                immediateAction: assignment.immediate_action || report.resolution_notes || '',
                step1EvidenceUrls: assignment.resolution_evidence_urls || report.step1_evidence_urls || [],
                evidenceUrls: report.evidence_urls || [],
                qualityObservations: report.quality_observations || '',
                managementType: isFelicitacionCase ? 'felicitacion' : (assignment.management_type || 'simple'),
            };
        }

        return {
            id: report.id,
            trackingId: report.tracking_id,
            description: report.content,
            isAdverseEvent: !isFelicitacionCase && (report.is_adverse_event || report.ai_urgency === 'Rojo'),
            sector: report.sector,
            originSector: report.origin_sector || report.reporter_sector || '',
            reporterSector: report.reporter_sector || '',
            contactNumber: report.contact_number,
            isAnonymous: report.is_anonymous || false,
            assignmentId: undefined,
            status: report.status,
            resolutionStep: report.resolution_step || 'step1_pending',
            draftData: report.draft_data || null,
            draftUpdatedAt: report.draft_updated_at || null,
            immediateAction: report.resolution_notes || '',
            step1EvidenceUrls: report.step1_evidence_urls || [],
            evidenceUrls: report.evidence_urls || [],
            qualityObservations: report.quality_observations || '',
            managementType: isFelicitacionCase ? 'felicitacion' : (report.management_type || 'simple'),
        };
    };

    const refreshSelectedReportAndAssignments = async (reportId: string) => {
        const [{ data: updatedReport }, { data: updatedAssignments }] = await Promise.all([
            supabase.from('reports').select('*').eq('id', reportId).single(),
            supabase.from('sector_assignments').select('*').eq('report_id', reportId).order('created_at', { ascending: true }),
        ]);

        if (updatedReport) {
            setSelectedReport(updatedReport);
            setReports(prev => prev.map(r => (r.id === reportId ? updatedReport : r)));
        }
        if (updatedAssignments) {
            setSectorAssignmentsData(updatedAssignments);
        }
    };

    const handleInlineResolutionSubmit = async (formData: any, assignment?: any | null) => {
        if (!selectedReport) return;
        try {
            if (assignment?.id) {
                const timestamp = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
                const sectorNote = assignment.sector || selectedReport.sector || 'sector';

                if (formData.isStep1Only) {
                    const { error: assignErr } = await supabase
                        .from('sector_assignments')
                        .update({
                            immediate_action: formData.immediateAction,
                            resolution_evidence_urls: formData.evidenceUrls || [],
                        })
                        .eq('id', assignment.id);
                    if (assignErr) throw assignErr;

                    const logEntry = `[${timestamp}] 📝 PASO 1 COMPLETADO: ${sectorNote} registró acción inmediata (pendiente análisis profundo)`;
                    const currentNotes = selectedReport.notes || '';
                    const updatedNotes = currentNotes ? `${currentNotes}\n\n${logEntry}` : logEntry;
                    await supabase.from('reports').update({ notes: updatedNotes }).eq('id', selectedReport.id);
                } else {
                    const { error: assignErr } = await supabase
                        .from('sector_assignments')
                        .update({
                            status: 'resolved',
                            immediate_action: formData.immediateAction,
                            root_cause: formData.rootCause || null,
                            corrective_plan: formData.correctivePlan || null,
                            implementation_date: formData.implementationDate || null,
                            resolution_evidence_urls: formData.evidenceUrls || [],
                            resolved_at: new Date().toISOString(),
                        })
                        .eq('id', assignment.id);
                    if (assignErr) throw assignErr;

                    const logEntry = `[${timestamp}] ✅ RESOLUCIÓN RECIBIDA: ${sectorNote} completó su gestión`;
                    const currentNotes = selectedReport.notes || '';
                    const updatedNotes = currentNotes ? `${currentNotes}\n\n${logEntry}` : logEntry;
                    await supabase.from('reports').update({ notes: updatedNotes }).eq('id', selectedReport.id);
                }
            }

            await refreshSelectedReportAndAssignments(selectedReport.id);
        } catch (err: any) {
            console.error('[InlineResolution] Error:', err);
            alert('Error al guardar la resolución: ' + (err.message || 'Intente nuevamente'));
        }
    };

    const handleInlineRejectConfirm = async (assignment?: any | null) => {
        if (!selectedReport || !inlineRejectReason.trim()) return;
        setIsRejectingInline(true);
        try {
            const timestamp = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
            const rejectionLog = `[${timestamp}] 🔴 RECHAZO DE ASIGNACIÓN: ${inlineRejectReason.trim()}`;
            const currentNotes = selectedReport.notes || '';
            const updatedNotes = currentNotes ? `${currentNotes}\n\n${rejectionLog}` : rejectionLog;

            if (assignment?.id) {
                const { error: assignErr } = await supabase
                    .from('sector_assignments')
                    .update({
                        status: 'rejected',
                        notes: inlineRejectReason.trim(),
                        resolved_at: new Date().toISOString(),
                    })
                    .eq('id', assignment.id);
                if (assignErr) throw assignErr;
            }

            const { error } = await supabase
                .from('reports')
                .update({
                    status: 'assignment_rejected',
                    notes: updatedNotes,
                })
                .eq('id', selectedReport.id);

            if (error) throw error;

            setShowInlineRejectModal(false);
            setInlineRejectReason('');
            setShowInlineResolution(false);
            setInlineAssignmentTarget(null);
            await refreshSelectedReportAndAssignments(selectedReport.id);
        } catch (err: any) {
            console.error('[InlineReject] Error:', err);
            alert('Error al rechazar la asignación: ' + (err.message || 'Intente nuevamente'));
        } finally {
            setIsRejectingInline(false);
        }
    };

    const [feedbackModal, setFeedbackModal] = useState<{
        isOpen: boolean;
        type: 'success' | 'error';
        title: string;
        message: string;
    }>({ isOpen: false, type: 'success', title: '', message: '' });

    const handleQualityReturn = async (reason: string, phoneTarget: string) => {
        if (!selectedReport || actionInProgressRef.current) return;
        actionInProgressRef.current = true;
        setIsProcessingQuality(true);

        const timestamp = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
        const logEntry = `[${timestamp}] ⚠️ RECHAZADO POR CALIDAD: ${reason}`;
        const currentNotes = selectedReport.notes || '';
        const updatedNotes = currentNotes ? `${currentNotes}\n\n${logEntry}` : logEntry;

        try {
            // Find the current resolved/quality_validation assignment to reject
            const currentAssignment = sectorAssignmentsData.find(
                a => a.status === 'resolved' || a.status === 'quality_validation'
            );

            let newAssignmentId: string | null = null;

            if (currentAssignment) {
                // 1. Mark the current assignment as 'rejected' (preserving its data as a historical record)
                await supabase
                    .from('sector_assignments')
                    .update({
                        status: 'rejected',
                        notes: `⚠️ RECHAZADO POR CALIDAD: ${reason}`,
                    })
                    .eq('id', currentAssignment.id);

                // 2. Create a NEW sector_assignment (new round) with same sector/type
                // IMPORTANT: Carry forward previous response data so the responsible
                // doesn't have to re-type everything from scratch
                const { data: newAssignment, error: insertError } = await supabase
                    .from('sector_assignments')
                    .insert({
                        report_id: selectedReport.id,
                        sector: currentAssignment.sector,
                        assigned_phone: phoneTarget || currentAssignment.assigned_phone,
                        management_type: currentAssignment.management_type,
                        status: 'pending',
                        // Pre-populate with previous response data for continuity
                        immediate_action: currentAssignment.immediate_action || null,
                        root_cause: currentAssignment.root_cause || null,
                        corrective_plan: currentAssignment.corrective_plan || null,
                        implementation_date: currentAssignment.implementation_date || null,
                        resolution_evidence_urls: currentAssignment.resolution_evidence_urls || null,
                    })
                    .select('id')
                    .single();

                if (insertError) throw insertError;
                newAssignmentId = newAssignment.id;
            }

            // 3. Update report status
            const { error } = await supabase
                .from('reports')
                .update({
                    status: 'pending_resolution',
                    notes: updatedNotes,
                    resolution_step: null,
                })
                .eq('id', selectedReport.id);

            if (error) throw error;

            // 4. Send WhatsApp with the NEW assignment link
            if (phoneTarget && phoneTarget.length > 5) {
                const botNumber = `549${phoneTarget.replace(/\D/g, '').replace(/^549?/, '')}`;
                const resolutionLink = newAssignmentId
                    ? `${window.location.origin}/resolver-caso/${selectedReport.tracking_id}/${newAssignmentId}`
                    : `${window.location.origin}/resolver-caso/${selectedReport.tracking_id}`;

                await supabase.functions.invoke('send-whatsapp', {
                    body: {
                        number: botNumber,
                        templateName: '9_devolucin_de_ticket_por_solucin_insuficiente',
                        languageCode: 'es_AR',
                        templateVariables: [selectedReport.tracking_id, reason, resolutionLink]
                    }
                });
            }

            setReports(reports.map(r => r.id === selectedReport.id ? { ...r, status: 'pending_resolution', notes: updatedNotes } : r));
            setSelectedReport(null);
            setShowQualityReturnModal(false);
            setFeedbackModal({ isOpen: true, type: 'success', title: 'Ticket Devuelto', message: 'El caso ha vuelto a estado pendiente y se ha notificado al responsable con un nuevo enlace de gestión.' });
        } catch (err: any) {
            console.error('[QualityReturn] Error:', err);
            setFeedbackModal({ isOpen: true, type: 'error', title: 'Error', message: 'No se pudo devolver el caso: ' + (err?.message || 'Error desconocido') });
        }
        setIsProcessingQuality(false);
        actionInProgressRef.current = false;
    };

    const handleQualityApprove = async () => {
        if (!selectedReport || actionInProgressRef.current) return;
        actionInProgressRef.current = true;
        setIsProcessingQuality(true);

        if (selectedReport.contact_number && selectedReport.contact_number.length > 5) {
            const userNumber = `54${selectedReport.contact_number}`;
            await supabase.functions.invoke('send-whatsapp', {
                body: {
                    number: userNumber,
                    templateName: '12_aviso_de_caso_resuelto_al_reportante',
                    languageCode: 'es_AR',
                    templateVariables: [selectedReport.tracking_id, selectedReport.resolution_notes || selectedReport.corrective_plan || 'Sin observaciones.']
                }
            });
        }

        const approveTimestamp = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
        const approveLog = `[${approveTimestamp}] ✅ APROBADO POR CALIDAD: Caso cerrado tras validación`;
        const prevNotes = selectedReport.notes || '';
        const finalNotes = prevNotes ? `${prevNotes}\n\n${approveLog}` : approveLog;

        const { error } = await supabase.from('reports').update({
            status: 'resolved',
            resolved_at: new Date().toISOString(),
            notes: finalNotes
        }).eq('id', selectedReport.id);

        if (!error) {
            setReports(reports.map(r => r.id === selectedReport.id ? { ...r, status: 'resolved', notes: finalNotes, resolved_at: new Date().toISOString() } : r));
            setSelectedReport(null);
            setShowQualityApproveModal(false);
            setFeedbackModal({ isOpen: true, type: 'success', title: 'Caso Aprobado', message: 'El ticket ha sido cerrado correctamente.' });
        } else {
            setFeedbackModal({ isOpen: true, type: 'error', title: 'Error', message: 'Hubo un error al cerrar el caso.' });
        }
        setIsProcessingQuality(false);
        actionInProgressRef.current = false;
    };

    // Fetch all users with assigned sectors (responsables + admin/directivo with sectors)
    const fetchResponsables = useCallback(async () => {
        if (!isAdmin) return;
        setLoadingResponsables(true);
        try {
            // Fetch ALL approved users who have at least one sector assigned
            // This includes responsables AND admin/directivo with sectors
            const { data, error } = await supabase
                .from('user_profiles')
                .select('*')
                .order('display_name', { ascending: true });

            if (error) {
                console.error('[Dashboard] Error fetching responsables:', error);
            } else {
                // Filter to only include users that have sectors assigned
                const usersWithSectors = (data || []).filter(
                    u => u.assigned_sectors && u.assigned_sectors.length > 0
                );
                setResponsables(usersWithSectors);
            }
        } catch (err) {
            console.error('[Dashboard] Unexpected error fetching responsables:', err);
        } finally {
            setLoadingResponsables(false);
        }
    }, [isAdmin]);

    useEffect(() => {
        if (role) {
            fetchReports();
            fetchResponsables();
        }
    }, [role, sectors]);

    const fetchReports = async () => {
        setLoading(true);
        if (role === 'responsable' && sectors.length === 0) {
            setReports([]);
            setLoading(false);
            return;
        }

        const pageSize = 1000;

        const fetchAllReports = async () => {
            let rows: any[] = [];
            let from = 0;
            while (true) {
                const { data: batch, error } = await supabase
                    .from('reports')
                    .select('*')
                    .order('created_at', { ascending: false })
                    .range(from, from + pageSize - 1);
                if (error || !batch || batch.length === 0) break;
                rows = rows.concat(batch);
                if (batch.length < pageSize) break;
                from += pageSize;
            }
            return rows;
        };

        const fetchAllAssignments = async () => {
            let rows: any[] = [];
            let from = 0;
            while (true) {
                const { data: batch, error } = await supabase
                    .from('sector_assignments')
                    .select('report_id, sector, status')
                    .range(from, from + pageSize - 1);
                if (error || !batch || batch.length === 0) break;
                rows = rows.concat(batch);
                if (batch.length < pageSize) break;
                from += pageSize;
            }
            return rows;
        };

        const [allReports, allAssignments] = await Promise.all([
            fetchAllReports(),
            fetchAllAssignments(),
        ]);

        const assignedSectorsByReport = new Map<string, Set<string>>();
        allAssignments.forEach(a => {
            if (!a.report_id || !a.sector || a.status === 'rejected') return;
            if (!assignedSectorsByReport.has(a.report_id)) {
                assignedSectorsByReport.set(a.report_id, new Set());
            }
            assignedSectorsByReport.get(a.report_id)!.add(a.sector);
        });

        const enriched = allReports.map(r => {
            const fromAssignments = Array.from(assignedSectorsByReport.get(r.id) || []);
            const effectiveSectors = Array.from(
                new Set([r.sector, ...fromAssignments].filter(Boolean))
            );
            return {
                ...r,
                effective_sectors: effectiveSectors,
            };
        });

        // Role-based filtering
        if (role === 'responsable') {
            setReports(
                enriched.filter(r =>
                    (Array.isArray(r.effective_sectors) && r.effective_sectors.some((s: string) => sectors.includes(s))) ||
                    (r.sector && sectors.includes(r.sector)) ||
                    (r.reporter_sector && sectors.includes(r.reporter_sector)) ||
                    (r.origin_sector && sectors.includes(r.origin_sector))
                )
            );
        } else {
            setReports(enriched);
        }
        setLoading(false);
    };

    const handleSendReferral = async (managementType: 'simple' | 'desvio' | 'adverse' | 'felicitacion', responsiblePhone: string, sectorAssignments?: SectorAssignmentRow[]) => {
        if (!selectedReport || actionInProgressRef.current) return;
        actionInProgressRef.current = true;
        setIsSendingReferral(true);

        const isFelicitacion = managementType === 'felicitacion';
        const isAdverse = managementType === 'desvio' || managementType === 'adverse';
        const typeLabel = managementType === 'simple' ? 'Simple' : managementType === 'desvio' ? 'Desvío' : isFelicitacion ? 'Felicitación' : 'Evento Adverso';
        const timestamp = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });

        // Determine the valid rows to process
        const validRows = sectorAssignments
            ? sectorAssignments.filter(r => r.sector && (r.phones.length > 0 || r.phone.length >= 8))
            : [{ id: '', sector: selectedReport.sector || '', selectedUserId: '', phone: responsiblePhone, selectedUserIds: [], phones: [responsiblePhone], sendToAll: false }];

        const isMultiSector = validRows.length > 1;
        let allSuccess = true;
        let waFailCount = 0;
        const logEntries: string[] = [];
        const assignmentIds: string[] = [];
        const waErrorTypes: string[] = [];

        for (const row of validRows) {
            // 1. Create or Update sector_assignment record
            // NOTE: 'felicitacion' is not a valid DB enum for management_type;
            // we store it as 'simple' and use the isFelicitacion flag for UI/message logic.
            const dbManagementType = isFelicitacion ? 'simple' : managementType;
            
            // Check if there is already an active assignment for this sector and report
            const { data: existingAssignment } = await supabase
                .from('sector_assignments')
                .select('id')
                .eq('report_id', selectedReport.id)
                .eq('sector', row.sector)
                // Optionally we could add .neq('status', 'rejected') if we want to allow new rounds after rejection
                // but usually we just update the latest one. We order by created_at desc to get the latest.
                .order('created_at', { ascending: false })
                .limit(1)
                .maybeSingle();

            let assignmentId: string;
            let dbError: any;

            if (existingAssignment) {
                const { data, error } = await supabase
                    .from('sector_assignments')
                    .update({
                        assigned_phone: row.phone,
                        management_type: dbManagementType,
                        status: isFelicitacion ? 'resolved' : 'pending'
                    })
                    .eq('id', existingAssignment.id)
                    .select('id')
                    .single();
                
                if (data) assignmentId = data.id;
                dbError = error;
            } else {
                const { data, error } = await supabase
                    .from('sector_assignments')
                    .insert({
                        report_id: selectedReport.id,
                        sector: row.sector,
                        assigned_phone: row.phone,
                        management_type: dbManagementType,
                        status: isFelicitacion ? 'resolved' : 'pending'
                    })
                    .select('id')
                    .single();
                
                if (data) assignmentId = data.id;
                dbError = error;
            }

            if (dbError || !assignmentId!) {
                console.error('[MultiSector] Error creating/updating assignment:', dbError);
                logEntries.push(`[${timestamp}] ❌ ERROR: No se pudo crear/actualizar asignación para ${row.sector}`);
                allSuccess = false;
                continue;
            }

            assignmentIds.push(assignmentId);

            // 2. Generate unique resolution link per assignment
            const resolutionLink = `${window.location.origin}/resolver-caso/${selectedReport.tracking_id}/${assignmentId}`;

            // 3. Build WhatsApp message
            const sectorLabel = SECTOR_OPTIONS.find(s => s.value === row.sector)?.label || row.sector;

            let templateName: string;
            let languageCode: string = 'es_AR';
            let templateVariables: string[];
            let messageBody: string = ''; // Keep for fallback logging

            if (isFelicitacion) {
                templateName = '5_felicitacin_enviada_a_responsable_de_sector';
                templateVariables = [
                    sectorLabel,
                    selectedReport.ai_summary || selectedReport.content,
                    selectedReport.tracking_id,
                    resolutionLink
                ];
                messageBody = `Felicitación al sector (Template 5)`;
            } else {
                templateName = '4_solicitud_de_gestin_a_responsable_de_sector';
                let extraText = '';
                if (managementType === 'simple') {
                    extraText = '🛠️ Tipo: Simple\nSe solicita: Contención / Acción Inmediata.';
                } else if (managementType === 'desvio') {
                    extraText = '🔧 Tipo: Desvío\nSe solicita: Acción Inmediata + Análisis de Causa + Plan de Acción.';
                } else {
                    extraText = '⚠️ Tipo: Evento Adverso\nSe solicita: Acción Inmediata + Análisis de Causa + Plan de Acción.';
                }

                if (isMultiSector) {
                    extraText += `\n\n🏥 Nota: Este caso fue asignado a ${validRows.length} sectores.`;
                }

                templateVariables = [
                    selectedReport.tracking_id,
                    sectorLabel,
                    selectedReport.ai_summary || selectedReport.content,
                    extraText,
                    resolutionLink
                ];
                messageBody = `Derivación al sector (Template 4)`;
            }

            // 4. Send WhatsApp to ALL selected phones for this sector
            const phonesToNotify = row.phones.length > 0 ? row.phones : (row.phone ? [row.phone] : []);
            
            if (phonesToNotify.length === 0 || phonesToNotify.every(p => !p || p.length < 8)) {
                console.warn(`[MultiSector] No valid phones for ${sectorLabel}, skipping WhatsApp`);
                logEntries.push(`[${timestamp}] ⚠️ SIN TELÉFONO: No se pudo notificar vía WhatsApp a ${sectorLabel} (sin número válido)`);
                if (!isFelicitacion) {
                    waFailCount++;
                }
                continue;
            }

            for (const phoneNum of phonesToNotify) {
                if (!phoneNum || phoneNum.length < 8) continue;
                // Normalize phone: strip country code if already present, then prepend 54
                const normalizedPhone = phoneNum.replace(/\D/g, '').replace(/^549?/, '');
                const botNumber = `549${normalizedPhone}`;
                console.log(`[MultiSector] Enviando a ${botNumber} (${sectorLabel}). Link: ${resolutionLink}`);
                
                try {
                    const { data: waData, error: waError } = await supabase.functions.invoke('send-whatsapp', {
                        body: {
                            number: botNumber,
                            message: messageBody,
                            templateName,
                            languageCode,
                            templateVariables
                        }
                    });

                    // Check both invoke-level error AND provider-level error in response data
                    const providerError = waData?.error;
                    if (waError || providerError) {
                        const errorDetail = waData?.details ? `${providerError} - ${JSON.stringify(waData.details)}` : (waError?.message || providerError || 'Error desconocido');
                        console.error(`[MultiSector] WhatsApp error for ${sectorLabel} (${phoneNum}):`, errorDetail);
                        logEntries.push(`[${timestamp}] ⚠️ WA NO ENVIADO: ${phoneNum} (${sectorLabel}) — ${errorDetail}`);
                        waFailCount++;
                        waErrorTypes.push(errorDetail);
                    } else {
                        logEntries.push(`[${timestamp}] 📤 DERIVADO: Enviado a ${phoneNum} como [${typeLabel}] → ${sectorLabel}`);
                    }
                } catch (waException: any) {
                    console.error(`[MultiSector] WhatsApp exception for ${sectorLabel} (${phoneNum}):`, waException);
                    logEntries.push(`[${timestamp}] ⚠️ WA EXCEPCIÓN: ${phoneNum} (${sectorLabel})`);
                    waFailCount++;
                    waErrorTypes.push(waException?.message || 'Exception');
                }
            }
        }

        // For felicitaciones: WA failures don't count as total failure
        // The assignment was created successfully, which is what matters
        if (waFailCount > 0 && !isFelicitacion) {
            allSuccess = false;
        }

        // 5. Update report status and notes
        const currentNotes = selectedReport.notes || '';
        const updatedNotes = currentNotes
            ? `${currentNotes}\n\n${logEntries.join('\n\n')}`
            : logEntries.join('\n\n');

        // Felicitaciones go straight to resolved (no corrective action needed)
        const newStatus = isFelicitacion ? 'resolved' : (isMultiSector ? 'multi_sector_pending' : 'pending_resolution');
        const updatedPrimarySector = validRows[0]?.sector || selectedReport.sector;

        const { error: dbError } = await supabase
            .from('reports')
            .update({
                status: newStatus,
                sector: updatedPrimarySector,
                notes: updatedNotes,
                is_adverse_event: isAdverse,
                assigned_to: isMultiSector ? `${validRows.length} sectores` : validRows[0]?.phone || responsiblePhone,
                last_whatsapp_status: (allSuccess || isFelicitacion) ? 'sent' : 'failed',
                last_whatsapp_sent_at: new Date().toISOString()
            })
            .eq('id', selectedReport.id);

        if (!dbError) {
            const derivedSectors = validRows.map(vr => vr.sector).filter(Boolean);
            setReports(reports.map(r => r.id === selectedReport.id ? {
                ...r,
                status: newStatus,
                sector: updatedPrimarySector,
                effective_sectors: Array.from(new Set([updatedPrimarySector, ...(r.effective_sectors || []), ...derivedSectors].filter(Boolean))),
                notes: updatedNotes,
                assigned_to: isMultiSector ? `${validRows.length} sectores` : validRows[0]?.phone || responsiblePhone,
                last_whatsapp_status: (allSuccess || isFelicitacion) ? 'sent' : 'failed',
                last_whatsapp_sent_at: new Date().toISOString()
            } : r));
            setShowReferralModal(false);
        } else {
            console.error("Error DB:", dbError);
        }

        // Show feedback
        if (isFelicitacion) {
            // For felicitaciones: show success only if at least one assignment was created
            const anyAssignmentCreated = assignmentIds.length > 0;
            setFeedbackModal({
                isOpen: true,
                type: anyAssignmentCreated ? 'success' : 'error',
                title: anyAssignmentCreated ? '🌟 Felicitación Enviada' : 'Error al Registrar',
                message: !anyAssignmentCreated
                    ? 'No se pudo registrar la felicitación. Intente nuevamente.'
                    : waFailCount > 0
                        ? `La felicitación fue registrada exitosamente. (Nota: el WhatsApp pudo no llegar a todos los destinatarios, pero el caso quedó asignado correctamente.)`
                        : `La felicitación fue enviada y notificada exitosamente al sector.`
            });
        } else if (allSuccess) {
            setFeedbackModal({
                isOpen: true,
                type: 'success',
                title: isMultiSector ? 'Derivación Multi-Sector Exitosa' : 'Solicitud Enviada',
                message: isMultiSector
                    ? `Se derivó el caso a ${validRows.length} sectores exitosamente.`
                    : `Solicitud de gestión (${typeLabel}) enviada correctamente.`
            });
        } else {
            let userMessage = 'Algunos sectores no pudieron ser notificados. Revise el historial del caso.';
            if (waErrorTypes.some(err => err.includes('400') || err.includes('404'))) {
                userMessage = 'El mensaje no ha sido enviado (Error de Proveedor). Por favor, chequear que el número de teléfono esté correcto y registrado en WhatsApp.';
            }
            
            setFeedbackModal({
                isOpen: true,
                type: 'error',
                title: 'Error al Enviar WhatsApp',
                message: userMessage
            });
        }

        setIsSendingReferral(false);
        actionInProgressRef.current = false;
    };

    const handleReopenCase = async (reason: string) => {
        if (!selectedReport || actionInProgressRef.current) return;
        actionInProgressRef.current = true;
        setIsReopening(true);

        const timestamp = new Date().toLocaleString();
        const logEntry = `[${timestamp}] 🔄 APELADO/REABIERTO: ${reason}`;
        const currentNotes = selectedReport.notes || '';
        const updatedNotes = currentNotes ? `${currentNotes}\n\n${logEntry}` : logEntry;

        // 0. Prepare history entry
        const historyEntry = {
            rejected_at: new Date().toISOString(),
            rejected_by: "Calidad (Reapertura)",
            reject_reason: reason,
            previous_data: {
                immediate_action: selectedReport.immediate_action,
                root_cause: selectedReport.root_cause,
                corrective_plan: selectedReport.corrective_plan,
                implementation_date: selectedReport.implementation_date,
                resolution_evidence_urls: selectedReport.resolution_evidence_urls
            }
        };

        const currentHistory = selectedReport.resolution_history || [];
        const updatedHistory = [...currentHistory, historyEntry];

        // 1. Update Database — reset resolution fields so sector can re-submit
        const { error } = await supabase
            .from('reports')
            .update({
                status: 'pending',
                notes: updatedNotes,
                resolution_history: updatedHistory,
                // CRITICAL: Reset resolution step so the form reopens fresh
                resolution_step: null,
                resolved_at: null,
                resolution_notes: null,
                root_cause: null,
                corrective_plan: null,
                implementation_date: null,
                resolution_evidence_urls: null,
                step1_evidence_urls: null,
                step2_evidence_urls: null,
                draft_data: null,
                draft_updated_at: null,
                assigned_to: null,
            })
            .eq('id', selectedReport.id);

        if (!error) {
            // 2. Update local state — set to 'pending' so it appears in Pendientes tab
            const updatedReport = {
                ...selectedReport,
                status: 'pending',
                notes: updatedNotes,
                resolution_history: updatedHistory,
                resolution_step: null,
                resolved_at: null,
                resolution_notes: null,
                root_cause: null,
                corrective_plan: null,
                implementation_date: null,
                resolution_evidence_urls: null,
                step1_evidence_urls: null,
                step2_evidence_urls: null,
                draft_data: null,
                draft_updated_at: null,
                assigned_to: null,
            };
            setReports(reports.map(r => r.id === selectedReport.id ? updatedReport : r));
            setSelectedReport(updatedReport as any);
            setShowReopenModal(false);

            // 3. Immediately open the referral modal so Calidad can re-derive
            setShowReferralModal(true);
            setFeedbackModal({ isOpen: true, type: 'success', title: 'Caso Reabierto', message: 'El caso fue reseteado. Ahora derive a los sectores correspondientes.' });
        } else {
            setFeedbackModal({ isOpen: true, type: 'error', title: 'Error', message: 'No se pudo reabrir el caso: ' + error.message });
        }
        setIsReopening(false);
        actionInProgressRef.current = false;
    };

    // ... (Mantener funciones handleDeleteClick, confirmDelete, handleUpdateUrgency del código original)
    // Para brevedad del reemplazo, asumo que existen o se mantienen. 
    // RE-IMPLEMENTANDO LAS FUNCIONES CRÍTICAS PARA QUE NO SE PIERDAN AL REEMPLAZAR EL COMPONENTE COMPLETO

    const handleDiscardClick = () => {
        setShowDiscardModal(true);
    };

    const confirmDiscard = async () => {
        if (!selectedReport) return;
        setIsDiscarding(true);

        // Update status to 'discarded' instead of deleting
        const { error } = await supabase
            .from('reports')
            .update({ status: 'discarded' })
            .eq('id', selectedReport.id);

        if (error) {
            alert('Error al descartar: ' + error.message);
        } else {
            // Update local state: Update the status or remove from view depending on filter
            const updatedReport = { ...selectedReport, status: 'discarded' };
            setReports(reports.map(r => r.id === selectedReport.id ? updatedReport : r));
            setSelectedReport(null);
            setShowDiscardModal(false);
            setFeedbackModal({ isOpen: true, type: 'success', title: 'Caso Descartado', message: 'El reporte se ha movido a la bandeja de descartados.' });
        }
        setIsDiscarding(false);
    };

    const handleUpdateUrgency = async (newColor: string) => {
        if (!selectedReport) return;
        setUpdatingColor(true);

        const { error } = await supabase
            .from('reports')
            .update({ ai_urgency: newColor })
            .eq('id', selectedReport.id);

        if (error) {
            alert('Error actualizando urgencia');
        } else {
            const updatedReport = { ...selectedReport, ai_urgency: newColor };
            setReports(reports.map(r => r.id === selectedReport.id ? updatedReport : r));
            setSelectedReport(updatedReport);
        }
        setUpdatingColor(false);
    }

    // FILTROS
    const location = useLocation();
    const queryParams = new URLSearchParams(location.search);
    const initialUrgency = queryParams.get('urgency');
    const initialCategory = queryParams.get('category') || queryParams.get('finding_type');
    const initialSector = queryParams.get('sector');

    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<'pending' | 'resolved' | 'all' | 'in_progress' | 'quality_validation' | 'discarded' | 'assignment_rejected' | 'multi_sector_pending'>('all');
    const [listSectorFilter, setListSectorFilter] = useState<string[]>(initialSector ? [initialSector] : []);
    const [listDateFrom, setListDateFrom] = useState('');
    const [listDateTo, setListDateTo] = useState('');
    const [listUrgencyFilter, setListUrgencyFilter] = useState<string | null>(initialUrgency);
    const [listCategoryFilter, setListCategoryFilter] = useState<string | null>(initialCategory);
    const [visibleRowLimit, setVisibleRowLimit] = useState<number>(60);
    
    const [listSectorDropdownOpen, setListSectorDropdownOpen] = useState(false);
    const [listSectorSearch, setListSectorSearch] = useState('');
    const listSectorDropdownRef = useRef<HTMLDivElement>(null);

    // Reset visible row limit when filters change so DOM remains fast
    useEffect(() => {
        setVisibleRowLimit(60);
    }, [searchTerm, statusFilter, listSectorFilter, listDateFrom, listDateTo, listUrgencyFilter, listCategoryFilter]);

    // Close sector dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (listSectorDropdownRef.current && !listSectorDropdownRef.current.contains(e.target as Node)) {
                setListSectorDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);



    const filteredReports = reports.filter(report => {
        // Filtro por Estado (Mapeo de UI a valores BD)
        const matchesStatus =
            statusFilter === 'all' ? (report.status !== 'discarded' && report.status !== 'assignment_rejected') :
                statusFilter === 'pending' ? (report.status === 'pending' || report.status === 'analyzed') :
                    statusFilter === 'in_progress' ? (report.status === 'pending_resolution' || report.status === 'multi_sector_pending') :
                        statusFilter === 'quality_validation' ? report.status === 'quality_validation' :
                            statusFilter === 'resolved' ? report.status === 'resolved' :
                                statusFilter === 'discarded' ? report.status === 'discarded' :
                                    statusFilter === 'assignment_rejected' ? report.status === 'assignment_rejected' : true;

        // Filtro por Texto (ID, Sector, Contenido)
        const searchLower = searchTerm.toLowerCase();
        const matchesSearch = !searchTerm ||
            report.tracking_id?.toLowerCase().includes(searchLower) ||
            report.sector?.toLowerCase().includes(searchLower) ||
            report.reporter_sector?.toLowerCase().includes(searchLower) ||
            report.origin_sector?.toLowerCase().includes(searchLower) ||
            report.content?.toLowerCase().includes(searchLower) ||
            report.ai_summary?.toLowerCase().includes(searchLower);

        // Filtro por Sector (multi-select — contempla sector principal, derivaciones en sector_assignments y sector origen)
        const effSectors: string[] = Array.isArray(report.effective_sectors) ? report.effective_sectors : [report.sector].filter(Boolean);
        const matchesSector = listSectorFilter.length === 0 || 
            effSectors.some(s => listSectorFilter.includes(s)) ||
            listSectorFilter.includes(report.sector) || 
            (report.reporter_sector && listSectorFilter.includes(report.reporter_sector)) ||
            (report.origin_sector && listSectorFilter.includes(report.origin_sector));

        // Filtro por Fecha Desde (en zona horaria local para evitar desfase UTC-3)
        let matchesDateFrom = true;
        if (listDateFrom) {
            const [y, m, d] = listDateFrom.split('-').map(Number);
            const from = new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
            matchesDateFrom = new Date(report.created_at) >= from;
        }

        // Filtro por Fecha Hasta (en zona horaria local para evitar desfase UTC-3)
        let matchesDateTo = true;
        if (listDateTo) {
            const [y, m, d] = listDateTo.split('-').map(Number);
            const to = new Date(y, (m || 1) - 1, d || 1, 23, 59, 59, 999);
            matchesDateTo = new Date(report.created_at) <= to;
        }

        // Filtro por Urgencia
        const matchesUrgency = listUrgencyFilter ? report.ai_urgency === listUrgencyFilter : true;
        
        // Filtro por Categoria
        const matchesCategory = listCategoryFilter ? (report.ai_category === listCategoryFilter || report.finding_type === listCategoryFilter) : true;

        return matchesStatus && matchesSearch && matchesSector && matchesDateFrom && matchesDateTo && matchesUrgency && matchesCategory;
    }).sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());



    // Calculate Expiration Alerts
    const expirationAlerts = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const warningThreshold = new Date();
        warningThreshold.setDate(today.getDate() + 5); // Warn 5 days in advance

        return reports.filter(r => {
            if (!r.implementation_date || r.status === 'resolved' || r.status === 'discarded') return false;
            const implDate = new Date(r.implementation_date);
            // Check if date is valid
            if (isNaN(implDate.getTime())) return false;

            return implDate <= warningThreshold;
        }).sort((a, b) => new Date(a.implementation_date).getTime() - new Date(b.implementation_date).getTime());
    }, [reports]);

    // Notifications panel starts collapsed by default; user expands it on demand.

    return (
        <div className="w-full py-2 sm:py-4">

            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-6 sm:mb-8 gap-3 sm:gap-4">
                <div>
                    <h1 className="text-xl sm:text-3xl font-display font-extrabold text-slate-800 flex items-center gap-2.5">
                        <div className="p-2 rounded-xl bg-sanatorio-primary text-white shadow-xs">
                            <LayoutDashboard className="w-5 h-5" />
                        </div>
                        Tablero de Control de Casos
                    </h1>
                </div>
                {/* Stats Summary */}
                <div className="flex flex-wrap gap-2 sm:gap-2.5 w-full md:w-auto">
                    <button
                        type="button"
                        onClick={() => setListCategoryFilter(listCategoryFilter === 'Felicitación' ? null : 'Felicitación')}
                        className={`px-3 sm:px-3.5 py-2 rounded-xl border flex items-center gap-1.5 text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer ${
                            listCategoryFilter === 'Felicitación'
                                ? 'bg-amber-500 text-white border-amber-500 shadow-amber-200'
                                : 'bg-amber-50/70 text-amber-700 border-amber-200 hover:bg-amber-100/80'
                        }`}
                        title="Filtrar reconocimientos y felicitaciones"
                    >
                        <span>🌟</span>
                        <span>{reports.filter(r => isFelicitacionReport(r)).length}</span>
                        <span className="hidden sm:inline">Felicitaciones</span>
                    </button>

                    <button
                        onClick={() => setShowNotifications(!showNotifications)}
                        className={`bg-white px-3 sm:px-3.5 py-2 rounded-xl border border-slate-200 flex items-center gap-2 text-xs sm:text-sm font-bold shadow-2xs transition-all hover:bg-slate-50 flex-1 md:flex-initial justify-center cursor-pointer
                            ${showNotifications ? 'ring-2 ring-orange-100 border-orange-300 bg-orange-50/30' : ''}
                        `}
                    >
                        <Bell className={`w-4 h-4 ${expirationAlerts.length > 0 ? 'text-orange-600 animate-pulse' : 'text-slate-400'}`} />
                        <span className="text-slate-700 hidden xs:inline">Vencimientos</span>
                        {expirationAlerts.length > 0 && (
                            <span className="bg-orange-100 text-orange-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
                                {expirationAlerts.length}
                            </span>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => setListUrgencyFilter(listUrgencyFilter === 'Rojo' ? null : 'Rojo')}
                        className={`px-3 sm:px-3.5 py-2 rounded-xl border flex items-center gap-1.5 text-xs sm:text-sm font-bold shadow-2xs transition-all cursor-pointer ${
                            listUrgencyFilter === 'Rojo'
                                ? 'bg-red-600 text-white border-red-600'
                                : 'bg-white border-slate-200 text-red-600 hover:bg-red-50/60'
                        }`}
                        title="Filtrar casos críticos"
                    >
                        <ShieldAlert className="w-4 h-4" />
                        <span>{reports.filter(r => r.ai_urgency === 'Rojo' && r.status !== 'discarded').length}</span>
                        <span className="hidden sm:inline">Críticos</span>
                    </button>
                </div>
            </div>

            {/* Notifications Panel (Collapsible Accordion — collapsed by default) */}
            {(expirationAlerts.length > 0 || showNotifications) && (
                <div className="mb-5">
                    <div className="bg-white rounded-2xl shadow-2xs border border-orange-200/80 overflow-hidden transition-all">
                        <button
                            type="button"
                            onClick={() => setShowNotifications(!showNotifications)}
                            className={`w-full bg-orange-50/60 hover:bg-orange-50 px-4 py-3 flex items-center justify-between transition-colors cursor-pointer ${
                                showNotifications ? 'border-b border-orange-100' : ''
                            }`}
                        >
                            <div className="flex items-center gap-2.5">
                                <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center">
                                    <Bell className="w-4 h-4" />
                                </div>
                                <span className="text-sm font-bold text-orange-900">
                                    Alertas de Vencimiento
                                </span>
                                {expirationAlerts.length > 0 && (
                                    <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-orange-200/80 text-orange-900">
                                        {expirationAlerts.length} {expirationAlerts.length === 1 ? 'caso' : 'casos'}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-2 text-xs font-bold text-orange-700">
                                <span className="hidden sm:inline">
                                    {showNotifications ? 'Ocultar alertas' : 'Desplegar alertas'}
                                </span>
                                <ChevronDown
                                    className={`w-4 h-4 text-orange-600 transition-transform duration-200 ${
                                        showNotifications ? 'rotate-180' : ''
                                    }`}
                                />
                            </div>
                        </button>

                        {showNotifications && (
                            <div className="animate-in slide-in-from-top-2 duration-200">
                                {expirationAlerts.length > 0 ? (
                                    <div className="p-3 grid gap-2.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-h-[320px] overflow-y-auto custom-scrollbar">
                                        {expirationAlerts.map(alert => {
                                            const implDate = new Date(alert.implementation_date);
                                            const today = new Date();
                                            const isOverdue = implDate < today;
                                            const daysDiff = Math.ceil((implDate.getTime() - today.getTime()) / (1000 * 3600 * 24));

                                            return (
                                                <button
                                                    key={alert.id}
                                                    onClick={() => setSelectedReport(alert)}
                                                    className={`text-left p-3 rounded-xl border transition-all hover:shadow-md flex items-start gap-3 group cursor-pointer
                                                    ${isOverdue
                                                            ? 'bg-red-50/70 border-red-100 hover:border-red-200'
                                                            : 'bg-orange-50/30 border-orange-100 hover:border-orange-200'
                                                        }`}
                                                >
                                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${isOverdue ? 'bg-red-100 text-red-600' : 'bg-orange-100 text-orange-600'}`}>
                                                        <Clock className="w-4 h-4" />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 mb-0.5">
                                                            <span className="font-bold text-slate-800 text-xs">#{alert.tracking_id}</span>
                                                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${isOverdue ? 'bg-red-200 text-red-800' : 'bg-orange-200 text-orange-800'}`}>
                                                                {isOverdue ? 'Vencido' : `${daysDiff} días`}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-slate-600 truncate mb-1">{alert.sector}</p>
                                                        <p className="text-[10px] text-slate-400 font-medium">
                                                            Vence: {implDate.toLocaleDateString()}
                                                        </p>
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="p-8 text-center flex flex-col items-center justify-center text-slate-400">
                                        <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center mb-3">
                                            <CheckCircle className="w-6 h-6 text-emerald-500/50" />
                                        </div>
                                        <p className="text-sm font-medium text-slate-600">Todo al día</p>
                                        <p className="text-xs">No hay acciones correctivas próximas a vencer.</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Barra de Filtros */}
            <div className="bg-white p-3 sm:p-4 rounded-2xl shadow-xs border border-slate-200/80 mb-4 sm:mb-5 flex flex-col md:flex-row gap-3 sm:gap-4 justify-between items-stretch md:items-center">

                {/* Tabs de Estado */}
                <div className="flex bg-slate-100/90 p-1 rounded-xl w-full md:w-auto overflow-x-auto scrollbar-hide gap-1 sm:flex-wrap">
                    {[
                        {
                            id: 'all',
                            label: 'Todos',
                            count: reports.filter(r => r.status !== 'discarded' && r.status !== 'assignment_rejected').length,
                            tooltip: 'Vista general de todos los casos activos (excluye descartados y rechazados).'
                        },
                        {
                            id: 'pending',
                            label: 'Pendientes',
                            count: reports.filter(r => r.status === 'pending' || r.status === 'analyzed').length,
                            tooltip: 'Hallazgos nuevos que aún no fueron derivados a ningún responsable. Calidad todavía no les envió WhatsApp.'
                        },
                        {
                            id: 'in_progress',
                            label: 'En Gestión',
                            count: reports.filter(r => r.status === 'pending_resolution' || r.status === 'multi_sector_pending').length,
                            tooltip: 'Ya se envió el mensaje al responsable (o múltiples sectores) pero todavía no respondieron. Están "en curso".'
                        },
                        {
                            id: 'quality_validation',
                            label: 'Por Validar',
                            count: reports.filter(r => r.status === 'quality_validation').length,
                            tooltip: 'El responsable ya envió su resolución, pero Calidad aún debe revisar y aprobar la respuesta.'
                        },
                        {
                            id: 'resolved',
                            label: 'Resueltos',
                            count: reports.filter(r => r.status === 'resolved').length,
                            tooltip: 'Calidad aprobó la resolución. Caso cerrado ✅'
                        },
                        {
                            id: 'assignment_rejected',
                            label: '⚡ Rechazados',
                            count: reports.filter(r => r.status === 'assignment_rejected').length,
                            tooltip: 'El responsable rechazó la asignación (no le correspondía, etc.). Requiere reasignación por Calidad.'
                        },
                        {
                            id: 'discarded',
                            label: 'Descartados',
                            count: reports.filter(r => r.status === 'discarded').length,
                            tooltip: 'Calidad decidió descartar el hallazgo (no procede, duplicado, etc.).'
                        }
                    ].map(tab => (
                        <div key={tab.id} className="group relative">
                            <button
                                onClick={() => setStatusFilter(tab.id as 'pending' | 'resolved' | 'all' | 'in_progress' | 'quality_validation' | 'discarded' | 'assignment_rejected')}
                                className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${statusFilter === tab.id
                                    ? 'bg-white text-sanatorio-primary shadow-xs border border-slate-200/60'
                                    : 'text-slate-500 hover:text-slate-800'
                                    }`}
                            >
                                <span>{tab.label}</span>
                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                                    statusFilter === tab.id
                                        ? 'bg-sanatorio-primary/10 text-sanatorio-primary'
                                        : 'bg-slate-200/70 text-slate-500'
                                }`}>
                                    {tab.count}
                                </span>
                            </button>
                            <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-56 p-2.5 bg-slate-800 text-white text-[11px] leading-snug rounded-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none text-center z-50 shadow-lg">
                                {tab.tooltip}
                                <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0 border-l-4 border-r-4 border-t-4 border-transparent border-t-slate-800"></div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Buscador */}
                <div className="relative w-full md:w-72 lg:w-88">
                    <input
                        type="text"
                        placeholder="Buscar por ticket, sector o detalle..."
                        className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-sanatorio-primary/15 focus:border-sanatorio-primary transition-all outline-none text-xs sm:text-sm"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                    </div>
                </div>
            </div>

            {/* Filtros de Sector + Fecha + Export */}
            <div className="bg-white p-3 sm:p-4 rounded-xl shadow-sm border border-gray-100 mb-4 sm:mb-6 relative z-30">
                <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        <div className="flex items-center gap-2 shrink-0">
                            <Filter className="w-4 h-4 text-gray-400" />
                            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">Filtros</span>
                        </div>

                        {/* Sector Multi-Select */}
                        <div className="relative flex-1 min-w-[160px] sm:min-w-[200px]" ref={listSectorDropdownRef}>
                            <button
                                type="button"
                                onClick={() => setListSectorDropdownOpen(!listSectorDropdownOpen)}
                                className={`w-full flex items-center gap-2 bg-gray-50 border rounded-xl px-3 py-2.5 text-xs font-medium transition-all ${listSectorFilter.length > 0 ? 'border-blue-300 bg-blue-50/50' : 'border-gray-200 hover:border-gray-300'
                                    }`}
                            >
                                <Building2 className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                <span className="truncate flex-1 text-left">
                                    {listSectorFilter.length === 0 ? 'Todos los sectores' :
                                        listSectorFilter.length === 1 ? listSectorFilter[0] :
                                            `${listSectorFilter.length} sectores`}
                                </span>
                                {listSectorFilter.length > 0 && (
                                    <span className="shrink-0 w-5 h-5 bg-sanatorio-primary text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                                        {listSectorFilter.length}
                                    </span>
                                )}
                                <ChevronDown className={`w-3.5 h-3.5 text-gray-400 transition-transform ${listSectorDropdownOpen ? 'rotate-180' : ''}`} />
                            </button>

                            {listSectorDropdownOpen && (
                                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-50 max-w-md">
                                    <div className="p-2 border-b border-gray-100">
                                        <div className="relative">
                                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                                            <input
                                                type="text"
                                                value={listSectorSearch}
                                                onChange={(e) => setListSectorSearch(e.target.value)}
                                                placeholder="Buscar sector..."
                                                className="w-full pl-8 pr-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:ring-1 focus:ring-sanatorio-primary/30 outline-none"
                                            />
                                        </div>
                                    </div>
                                    <div className="px-2 py-1.5 border-b border-gray-100 flex gap-2">
                                        <button type="button" onClick={() => { setListSectorFilter(SECTOR_OPTIONS.map(s => s.value)); }} className="text-[10px] font-bold text-sanatorio-primary hover:underline">Todos</button>
                                        {listSectorFilter.length > 0 && (
                                            <button type="button" onClick={() => setListSectorFilter([])} className="text-[10px] font-bold text-red-500 hover:underline">Limpiar</button>
                                        )}
                                    </div>
                                    <div className="max-h-[240px] overflow-y-auto">
                                        {SECTOR_OPTIONS.filter(s =>
                                            s.label.toLowerCase().includes(listSectorSearch.toLowerCase()) ||
                                            s.value.toLowerCase().includes(listSectorSearch.toLowerCase())
                                        ).map(s => {
                                            const isSelected = listSectorFilter.includes(s.value);
                                            return (
                                                <button
                                                    key={s.value}
                                                    type="button"
                                                    onClick={() => {
                                                        setListSectorFilter(prev =>
                                                            isSelected ? prev.filter(v => v !== s.value) : [...prev, s.value]
                                                        );
                                                    }}
                                                    className={`w-full flex items-center gap-2 px-3 py-2 text-xs transition-colors ${isSelected ? 'bg-sanatorio-primary/5 font-bold text-sanatorio-primary' : 'text-gray-700 hover:bg-gray-50'
                                                        }`}
                                                >
                                                    <div className={`w-4 h-4 rounded border flex items-center justify-center ${isSelected ? 'bg-sanatorio-primary border-sanatorio-primary' : 'border-gray-300 bg-white'
                                                        }`}>
                                                        {isSelected && <Check className="w-3 h-3 text-white" />}
                                                    </div>
                                                    <span className="truncate">{s.label}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                        {/* Date From */}
                        <div className="flex items-center gap-1.5 min-w-[140px] sm:min-w-[170px] flex-1 sm:flex-initial">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider shrink-0">Desde</span>
                            <div className="relative flex-1">
                                <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                                <input
                                    type="date"
                                    value={listDateFrom}
                                    onChange={(e) => setListDateFrom(e.target.value)}
                                    max={listDateTo || undefined}
                                    className={`w-full bg-gray-50 border rounded-xl pl-9 pr-3 py-2.5 text-xs font-medium transition-all outline-none focus:ring-1 focus:ring-sanatorio-primary/30 ${listDateFrom ? 'border-purple-300 bg-purple-50/50' : 'border-gray-200'}`}
                                    title="Fecha desde"
                                />
                            </div>
                        </div>

                        {/* Date To */}
                        <div className="flex items-center gap-1.5 min-w-[140px] sm:min-w-[170px] flex-1 sm:flex-initial">
                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider shrink-0">Hasta</span>
                            <div className="relative flex-1">
                                <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
                                <input
                                    type="date"
                                    value={listDateTo}
                                    onChange={(e) => setListDateTo(e.target.value)}
                                    min={listDateFrom || undefined}
                                    className={`w-full bg-gray-50 border rounded-xl pl-9 pr-3 py-2.5 text-xs font-medium transition-all outline-none focus:ring-1 focus:ring-sanatorio-primary/30 ${listDateTo ? 'border-purple-300 bg-purple-50/50' : 'border-gray-200'}`}
                                    title="Fecha hasta"
                                />
                            </div>
                        </div>

                        {/* Clear filters */}
                        {(listSectorFilter.length > 0 || listDateFrom || listDateTo || listUrgencyFilter || listCategoryFilter) && (
                            <div className="flex items-center gap-2">
                                {(listSectorFilter.length > 0 || listUrgencyFilter || listCategoryFilter) && (
                                    <div className="flex flex-wrap gap-2">
                                        {listSectorFilter.map(s => (
                                            <span key={s} className="px-2 py-1 bg-blue-50 text-blue-700 text-[10px] font-bold rounded-lg border border-blue-200">
                                                Sector: {s}
                                            </span>
                                        ))}
                                        {listUrgencyFilter && (
                                            <span className="px-2 py-1 bg-red-50 text-red-700 text-[10px] font-bold rounded-lg border border-red-200">
                                                Urgencia: {listUrgencyFilter}
                                            </span>
                                        )}
                                        {listCategoryFilter && (
                                            <span className="px-2 py-1 bg-amber-50 text-amber-700 text-[10px] font-bold rounded-lg border border-amber-200">
                                                Categoría: {listCategoryFilter}
                                            </span>
                                        )}
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={() => { setListSectorFilter([]); setListDateFrom(''); setListDateTo(''); setListUrgencyFilter(null); setListCategoryFilter(null); }}
                                    className="text-[10px] font-bold text-red-500 hover:text-red-700 px-2 py-1 rounded-lg hover:bg-red-50 transition-colors shrink-0"
                                >
                                    ✕ Limpiar
                                </button>
                            </div>
                        )}

                        {/* Spacer — desktop only */}
                        <div className="hidden lg:block flex-1" />

                        {/* Export Buttons */}
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={async () => {
                                    const statusLabel = (r: any) => {
                                        if (isFelicitacionReport(r)) return 'Felicitación';
                                        const s = r.status;
                                        return s === 'pending' || s === 'analyzed' ? 'Pendiente' :
                                            s === 'pending_resolution' || s === 'multi_sector_pending' ? 'En Gestión' :
                                                s === 'quality_validation' ? 'En Validación' :
                                                    s === 'resolved' ? 'Resuelto' :
                                                        s === 'discarded' ? 'Descartado' : s;
                                    };
                                    await exportCasesToExcel({
                                        title: 'Listado de Casos y Trazabilidad',
                                        subtitle: 'Tablero General de Gestión de Calidad',
                                        sheetName: 'Reportes Calidad',
                                        fileNamePrefix: 'Reportes_Calidad_Sanatorio_Argentino',
                                        rows: filteredReports.map(r => {
                                            const sectorLabel = SECTOR_OPTIONS.find(s => s.value === r.sector)?.label || r.sector || '—';
                                            const isFelic = isFelicitacionReport(r);
                                            return {
                                                trackingId: r.tracking_id || '—',
                                                date: r.created_at ? new Date(r.created_at).toLocaleDateString('es-AR') : '—',
                                                sector: sectorLabel,
                                                urgency: isFelic ? 'Reconocimiento' : (r.ai_urgency || 'Normal'),
                                                status: statusLabel(r),
                                                category: isFelic ? 'Felicitación' : (r.ai_category || r.finding_type || 'Sin clasificar'),
                                                summary: r.ai_summary || r.content || '—',
                                                immediateAction: r.resolution_notes ? r.resolution_notes.split('Origen:')[0].trim() : '',
                                                qualityObservations: r.quality_observations || '',
                                            };
                                        }),
                                        kpis: {
                                            total: filteredReports.length,
                                            pending: filteredReports.filter(r => r.status !== 'resolved' && r.status !== 'discarded').length,
                                            resolved: filteredReports.filter(r => r.status === 'resolved').length,
                                            felicitaciones: filteredReports.filter(r => isFelicitacionReport(r)).length,
                                        },
                                    });
                                }}
                                className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-colors cursor-pointer"
                            >
                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                Excel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
                                    const logo = await loadLogoImage('/logosanatorio.png');
                                    const pageW = doc.internal.pageSize.getWidth(); // 297
                                    const M = 14;

                                    // Header Institucional
                                    doc.setFillColor(...PDF_COLORS.primary);
                                    doc.rect(0, 0, pageW, 28, 'F');
                                    doc.setFillColor(...PDF_COLORS.secondary);
                                    doc.rect(0, 28, pageW, 1.8, 'F');

                                    drawLogoBadge(doc, logo, M, 4, 32, 20, 2.5);

                                    doc.setFont('helvetica', 'bold');
                                    doc.setFontSize(7);
                                    doc.setTextColor(186, 230, 253);
                                    doc.text('DEPARTAMENTO DE GESTIÓN DE CALIDAD Y SEGURIDAD DEL PACIENTE', M + 36, 9.5);

                                    doc.setFont('helvetica', 'bold');
                                    doc.setFontSize(15);
                                    doc.setTextColor(255, 255, 255);
                                    doc.text('LISTADO DE CASOS Y TRAZABILIDAD', M + 36, 16.5);

                                    doc.setFont('helvetica', 'normal');
                                    doc.setFontSize(8.5);
                                    doc.setTextColor(224, 242, 254);
                                    doc.text(
                                        sanitizePdfText(`Emitido: ${new Date().toLocaleString('es-AR')}  ·  Total en vista: ${filteredReports.length} registros`),
                                        M + 36,
                                        22.5
                                    );

                                    // Mini KPI summary pills on right side of header
                                    const felicCount = filteredReports.filter(r => isFelicitacionReport(r)).length;
                                    const resCount = filteredReports.filter(r => r.status === 'resolved' && !isFelicitacionReport(r)).length;
                                    const pendCount = filteredReports.filter(r => r.status !== 'resolved' && r.status !== 'discarded').length;

                                    const kpiSummary = `Resueltos: ${resCount}   |   En Gestión/Pendientes: ${pendCount}   |   Felicitaciones: ${felicCount}`;
                                    doc.setFont('helvetica', 'bold');
                                    doc.setFontSize(8);
                                    const kpiW = doc.getTextWidth(kpiSummary) + 10;
                                    doc.setFillColor(...PDF_COLORS.primaryDark);
                                    doc.roundedRect(pageW - M - kpiW, 10, kpiW, 8, 2, 2, 'F');
                                    doc.setTextColor(255, 255, 255);
                                    doc.text(kpiSummary, pageW - M - kpiW + 5, 15.2);

                                    const statusLabel = (r: any) => {
                                        if (isFelicitacionReport(r)) return 'Felicitación';
                                        const s = r.status;
                                        return s === 'pending' || s === 'analyzed' ? 'Pendiente' :
                                            s === 'pending_resolution' || s === 'multi_sector_pending' ? 'En Gestión' :
                                                s === 'quality_validation' ? 'Validación' :
                                                    s === 'resolved' ? 'Resuelto' :
                                                        s === 'discarded' ? 'Descartado' : s;
                                    };

                                    autoTable(doc, {
                                        startY: 34,
                                        head: [['Ticket ID', 'Fecha', 'Sector Destino', 'Resumen / Descripción del Caso', 'Prioridad', 'Estado', 'Clasificación']],
                                        body: filteredReports.map(r => {
                                            const sectorLabel = SECTOR_OPTIONS.find(s => s.value === r.sector)?.label || r.sector || '-';
                                            const summaryRaw = r.ai_summary || r.content || '';
                                            return [
                                                sanitizePdfText(r.tracking_id || ''),
                                                r.created_at ? new Date(r.created_at).toLocaleDateString('es-AR') : '',
                                                sanitizePdfText(sectorLabel),
                                                sanitizePdfText(summaryRaw).substring(0, 95),
                                                isFelicitacionReport(r) ? 'Reconocimiento' : sanitizePdfText(r.ai_urgency || 'Normal'),
                                                statusLabel(r),
                                                sanitizePdfText(r.ai_category || r.finding_type || 'Sin clasificar')
                                            ];
                                        }),
                                        styles: {
                                            fontSize: 8,
                                            cellPadding: 3,
                                            font: 'helvetica',
                                            textColor: PDF_COLORS.slate800,
                                            lineColor: PDF_COLORS.slate200,
                                            lineWidth: 0.2,
                                        },
                                        headStyles: {
                                            fillColor: PDF_COLORS.primary,
                                            textColor: 255,
                                            fontStyle: 'bold',
                                            fontSize: 8,
                                            cellPadding: 3.5,
                                        },
                                        alternateRowStyles: { fillColor: PDF_COLORS.slate50 },
                                        columnStyles: {
                                            0: { cellWidth: 28, fontStyle: 'bold', textColor: PDF_COLORS.primary },
                                            1: { cellWidth: 22, halign: 'center' as const },
                                            2: { cellWidth: 38, fontStyle: 'bold' },
                                            3: { cellWidth: 96 },
                                            4: { cellWidth: 26, halign: 'center' as const, fontStyle: 'bold' },
                                            5: { cellWidth: 24, halign: 'center' as const, fontStyle: 'bold' },
                                            6: { cellWidth: 35 }
                                        },
                                        didParseCell: (hookData: any) => {
                                            if (hookData.section === 'body') {
                                                const prio = hookData.row.raw[4];
                                                const estado = hookData.row.raw[5];
                                                if (hookData.column.index === 4) {
                                                    if (prio === 'Rojo') {
                                                        hookData.cell.styles.textColor = PDF_COLORS.red;
                                                        hookData.cell.styles.fillColor = PDF_COLORS.redBg;
                                                    } else if (prio === 'Amarillo') {
                                                        hookData.cell.styles.textColor = PDF_COLORS.amber;
                                                        hookData.cell.styles.fillColor = PDF_COLORS.amberBg;
                                                    } else if (prio === 'Reconocimiento') {
                                                        hookData.cell.styles.textColor = PDF_COLORS.gold;
                                                        hookData.cell.styles.fillColor = PDF_COLORS.goldBg;
                                                    } else {
                                                        hookData.cell.styles.textColor = PDF_COLORS.emerald;
                                                    }
                                                }
                                                if (hookData.column.index === 5) {
                                                    if (estado === 'Felicitación') {
                                                        hookData.cell.styles.textColor = PDF_COLORS.gold;
                                                        hookData.cell.styles.fillColor = PDF_COLORS.goldBg;
                                                    } else if (estado === 'Resuelto') {
                                                        hookData.cell.styles.textColor = PDF_COLORS.emerald;
                                                    } else if (estado === 'Validación') {
                                                        hookData.cell.styles.textColor = PDF_COLORS.purple;
                                                    }
                                                }
                                            }
                                        },
                                        margin: { left: M, right: M, top: 20, bottom: 16 },
                                    });

                                    applyInstitutionalFooters(doc, { margin: M });
                                    doc.save(`reportes_calidad_${new Date().toISOString().slice(0, 10)}.pdf`);
                                }}
                                className="flex items-center gap-1.5 px-3 py-2 bg-red-50 text-red-700 border border-red-200 rounded-xl text-xs font-bold hover:bg-red-100 transition-colors"
                            >
                                <Download className="w-3.5 h-3.5" />
                                PDF
                            </button>
                        </div>
                    </div>

                    {/* Active filter summary */}
                    {(listSectorFilter.length > 0 || listDateFrom || listDateTo) && (
                        <div className="mt-3 bg-blue-50/50 border border-blue-100 rounded-lg px-3 py-2 flex items-center gap-2">
                            <span className="text-[10px] font-bold text-blue-700">📊 {filteredReports.length} reportes filtrados</span>
                            <span className="text-[10px] text-gray-400">de {reports.length} totales</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Main Content - List View */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden min-h-[300px] sm:min-h-[400px]">
                {loading ? (
                    <div className="flex flex-col items-center justify-center p-12 text-gray-400">
                        <Loader2 className="w-8 h-8 animate-spin mb-2" />
                        <p>Cargando reportes...</p>
                    </div>
                ) : (
                    <div>
                        {/* === MOBILE CARD VIEW === */}
                        <div className="lg:hidden divide-y divide-gray-50">
                            {filteredReports.length > 0 ? (
                                filteredReports.slice(0, visibleRowLimit).map((report) => (
                                    <button
                                        key={report.id}
                                        onClick={() => setSelectedReport(report)}
                                        className="w-full text-left p-3 sm:p-4 hover:bg-blue-50/40 transition-colors flex items-start gap-3 group"
                                    >
                                        {/* Status Icon */}
                                        <div className="pt-0.5 shrink-0">
                                            {(report.finding_type === 'Felicitaci\u00f3n' || report.ai_category === 'Felicitaci\u00f3n') ? (
                                                <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center" title="Felicitaci\u00f3n">⭐</div>
                                            ) : report.status === 'resolved' ? (
                                                <div className="w-8 h-8 rounded-full bg-green-100 text-green-600 flex items-center justify-center"><CheckCircle className="w-4 h-4" /></div>
                                            ) : report.status === 'multi_sector_pending' ? (
                                                <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center animate-pulse"><span className="text-[10px] font-black">MS</span></div>
                                            ) : report.status === 'pending_resolution' ? (
                                                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center animate-pulse"><Clock className="w-4 h-4" /></div>
                                            ) : report.status === 'quality_validation' ? (
                                                <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center font-bold text-xs">Q</div>
                                            ) : report.status === 'assignment_rejected' ? (
                                                <div className="w-8 h-8 rounded-full bg-red-100 text-red-600 flex items-center justify-center"><XCircle className="w-4 h-4" /></div>
                                            ) : report.status === 'discarded' ? (
                                                <div className="w-8 h-8 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center"><Archive className="w-4 h-4" /></div>
                                            ) : (
                                                <div className="w-8 h-8 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center"><AlertCircle className="w-4 h-4" /></div>
                                            )}
                                        </div>
                                        {/* Content */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2 mb-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-bold text-gray-700 group-hover:text-sanatorio-primary transition-colors">#{report.tracking_id}</span>
                                                    {report.claimant_feedback === 'no_conforme' && (
                                                        <span title="Usuario reportó Solución Insuficiente" className="bg-red-100 text-red-600 rounded-full p-0.5 animate-pulse">
                                                            <AlertTriangle className="w-3 h-3" />
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-1.5 shrink-0">
                                                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase
                                                        ${report.ai_urgency === 'Rojo' ? 'bg-red-100 text-red-700' :
                                                            report.ai_urgency === 'Amarillo' ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-700'
                                                        } `}>
                                                        {report.ai_urgency || 'Normal'}
                                                    </span>
                                                    {report.last_whatsapp_status === 'sent' && (
                                                        <div className="w-2.5 h-2.5 rounded-full bg-green-500 shadow-sm shadow-green-200"></div>
                                                    )}
                                                    {report.last_whatsapp_status === 'failed' && (
                                                        <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shadow-sm shadow-red-200"></div>
                                                    )}
                                                </div>
                                            </div>
                                            <p className="text-xs text-gray-600 line-clamp-2 mb-1.5">{report.ai_summary || report.content}</p>
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="text-[10px] text-gray-400">{report.created_at ? new Date(report.created_at).toLocaleDateString('es-AR', { day: '2-digit', month: 'short' }) : '\u2014'}</span>
                                                {report.sector && (
                                                    <span className="text-[10px] text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">{report.sector}</span>
                                                )}
                                                {(report.implementation_date && new Date(report.implementation_date) < new Date() && report.status !== 'resolved') && (
                                                    <span className="inline-flex items-center px-1 py-0.5 rounded text-[9px] font-bold bg-red-50 text-red-600 border border-red-100 animate-pulse">
                                                        <Clock className="w-2.5 h-2.5 mr-0.5" /> Vencido
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <ChevronDown className="w-4 h-4 text-gray-300 shrink-0 -rotate-90 mt-1" />
                                    </button>
                                ))
                            ) : (
                                <div className="p-8 text-center text-gray-400 text-sm">
                                    No se encontraron reportes con los criterios seleccionados.
                                </div>
                            )}
                        </div>

                        {/* === DESKTOP TABLE VIEW === */}
                        <div className="hidden lg:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/90 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                        <th className="px-6 py-3.5">Estado</th>
                                        <th className="px-6 py-3.5">Ticket ID</th>
                                        <th className="px-6 py-3.5">Fecha</th>
                                        <th className="px-6 py-3.5">Destino / Origen</th>
                                        <th className="px-6 py-3.5">Detalle / Resumen</th>
                                        <th className="px-6 py-3.5">Prioridad</th>
                                        <th className="px-6 py-3.5 text-center">Notif.</th>
                                        <th className="px-6 py-3.5">Clasificación</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {filteredReports.length > 0 ? (
                                        filteredReports.slice(0, visibleRowLimit).map((report) => {
                                            const isFelic = isFelicitacionReport(report);
                                            return (
                                                <tr
                                                    key={report.id}
                                                    onClick={() => setSelectedReport(report)}
                                                    className={`cursor-pointer transition-colors group ${
                                                        isFelic
                                                            ? 'bg-amber-50/20 hover:bg-amber-50/60'
                                                            : 'hover:bg-blue-50/40'
                                                    }`}
                                                >
                                                    <td className="px-6 py-4">
                                                        {isFelic ? (
                                                            <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-amber-400 to-yellow-500 text-white shadow-xs flex items-center justify-center" title="Felicitación">⭐</div>
                                                        ) : report.status === 'resolved' ? (
                                                            <div className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center"><CheckCircle className="w-3.5 h-3.5" /></div>
                                                        ) : report.status === 'multi_sector_pending' ? (
                                                            <div className="w-7 h-7 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center animate-pulse" title="Multi-Sector">
                                                                <span className="text-[9px] font-black">MS</span>
                                                            </div>
                                                        ) : report.status === 'pending_resolution' ? (
                                                            <div className="w-7 h-7 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center animate-pulse"><Clock className="w-3.5 h-3.5" /></div>
                                                        ) : report.status === 'quality_validation' ? (
                                                            <div className="w-7 h-7 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center font-bold text-xs">Q</div>
                                                        ) : report.status === 'assignment_rejected' ? (
                                                            <div className="w-7 h-7 rounded-xl bg-red-100 text-red-600 flex items-center justify-center"><XCircle className="w-3.5 h-3.5" /></div>
                                                        ) : report.status === 'discarded' ? (
                                                            <div className="w-7 h-7 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center"><Archive className="w-3.5 h-3.5" /></div>
                                                        ) : (
                                                            <div className="w-7 h-7 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center"><AlertCircle className="w-3.5 h-3.5" /></div>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <div className="flex items-center gap-2 text-sm font-bold text-slate-700 group-hover:text-sanatorio-primary transition-colors">
                                                            {report.tracking_id}
                                                            {report.claimant_feedback === 'no_conforme' && (
                                                                <span title="Usuario reportó Solución Insuficiente" className="bg-red-100 text-red-600 rounded-full p-0.5 animate-pulse">
                                                                    <AlertTriangle className="w-3.5 h-3.5" />
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className="px-6 py-4 text-xs text-slate-400 font-medium whitespace-nowrap">{report.created_at ? new Date(report.created_at).toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</td>
                                                    <td className="px-6 py-4 text-sm text-slate-700">
                                                        <div className="font-bold">{report.sector || '-'}</div>
                                                        {(report.reporter_sector || report.origin_sector) && (
                                                            <div className="text-[10px] text-slate-400 mt-0.5">
                                                                Origen: {report.reporter_sector || report.origin_sector}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4 text-sm text-slate-600 line-clamp-1 max-w-xs">{report.ai_summary || report.content}</td>
                                                    <td className="px-6 py-4">
                                                        {isFelic ? (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-200">
                                                                🌟 Reconocimiento
                                                            </span>
                                                        ) : (
                                                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase
                                                            ${report.ai_urgency === 'Rojo' ? 'bg-red-100 text-red-700 border border-red-200/60' :
                                                                    report.ai_urgency === 'Amarillo' ? 'bg-amber-100 text-amber-800 border border-amber-200/60' : 'bg-emerald-100 text-emerald-700 border border-emerald-200/60'
                                                                } `}>
                                                                {report.ai_urgency || 'Normal'}
                                                            </span>
                                                        )}
                                                        {/* Expiration Alert */}
                                                        {(report.implementation_date && new Date(report.implementation_date) < new Date() && report.status !== 'resolved') && (
                                                            <span className="ml-2 inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-red-50 text-red-600 border border-red-100 animate-pulse" title={`Vencido el ${new Date(report.implementation_date).toLocaleDateString()}`}>
                                                                <Clock className="w-3 h-3 mr-1" /> Vencido
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4 text-center">
                                                        {report.last_whatsapp_status === 'sent' && (
                                                            <div title={`Enviado: ${new Date(report.last_whatsapp_sent_at).toLocaleString()}`} className="w-3 h-3 rounded-full bg-emerald-500 mx-auto shadow-sm shadow-emerald-200"></div>
                                                        )}
                                                        {report.last_whatsapp_status === 'failed' && (
                                                            <div title="Fallo en envío" className="w-3 h-3 rounded-full bg-red-500 mx-auto animate-pulse shadow-sm shadow-red-200"></div>
                                                        )}
                                                        {!report.last_whatsapp_status && (
                                                            <div className="w-2 h-2 rounded-full bg-slate-200 mx-auto"></div>
                                                        )}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className={`text-xs font-semibold px-2.5 py-1 rounded-lg ${
                                                            isFelic
                                                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                                                : (!report.ai_category || report.ai_category === 'Sin clasificar')
                                                                    ? 'bg-amber-50 text-amber-600 border border-amber-100'
                                                                    : 'bg-slate-50 text-slate-600 border border-slate-200/80'
                                                        }`}>
                                                            {isFelic ? 'Felicitación' : (report.ai_category || 'Sin clasificar')}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    ) : (
                                        <tr>
                                            <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                                                No se encontraron reportes con los criterios seleccionados.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Progressive Load More Controls (keeps DOM lightweight while allowing full access) */}
                        {filteredReports.length > visibleRowLimit && (
                            <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                                <span className="text-xs text-slate-500 font-medium">
                                    Mostrando <strong>{Math.min(visibleRowLimit, filteredReports.length)}</strong> de <strong>{filteredReports.length}</strong> casos filtrados (las exportaciones Excel/PDF incluyen los {filteredReports.length} casos)
                                </span>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setVisibleRowLimit(prev => prev + 100)}
                                        className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-sanatorio-primary text-xs font-bold hover:bg-blue-50 transition-colors cursor-pointer shadow-2xs"
                                    >
                                        Cargar 100 más
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setVisibleRowLimit(filteredReports.length)}
                                        className="px-4 py-2 rounded-xl bg-sanatorio-primary/10 text-sanatorio-primary text-xs font-bold hover:bg-sanatorio-primary hover:text-white transition-colors cursor-pointer"
                                    >
                                        Mostrar todos ({filteredReports.length})
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Modal de Detalle */}
            {selectedReport && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-5xl h-[95vh] sm:h-[85vh] shadow-2xl flex flex-col lg:flex-row overflow-hidden">

                        {/* Columna Izquierda: Información del Reporte */}
                        <div className="flex-1 lg:w-1/2 p-4 sm:p-6 lg:p-8 overflow-y-auto bg-white">
                            <div className="flex justify-between items-start mb-4 sm:mb-6">
                                <div>
                                    <h2 className="text-lg sm:text-2xl font-bold text-sanatorio-primary">Ticket #{selectedReport.tracking_id}</h2>
                                    <p className="text-xs sm:text-sm text-gray-400">{new Date(selectedReport.created_at).toLocaleString()}</p>
                                    {/* Link de gestión rápido */}
                                    {isAdmin && selectedReport.tracking_id && (
                                        <div className="flex items-center gap-1.5 mt-2">
                                            <button
                                                onClick={async () => {
                                                    const url = `${window.location.origin}/resolver-caso/${selectedReport.tracking_id}`;
                                                    try {
                                                        await navigator.clipboard.writeText(url);
                                                        setLinkCopied(true);
                                                        setTimeout(() => setLinkCopied(false), 2500);
                                                    } catch {
                                                        const input = document.createElement('input');
                                                        input.value = url;
                                                        document.body.appendChild(input);
                                                        input.select();
                                                        document.execCommand('copy');
                                                        document.body.removeChild(input);
                                                        setLinkCopied(true);
                                                        setTimeout(() => setLinkCopied(false), 2500);
                                                    }
                                                }}
                                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all duration-300 ${
                                                    linkCopied
                                                        ? 'bg-green-100 text-green-700 border border-green-200'
                                                        : 'bg-gray-100 text-gray-500 border border-gray-200 hover:bg-sanatorio-primary/10 hover:text-sanatorio-primary hover:border-sanatorio-primary/20'
                                                }`}
                                                title="Copiar enlace de gestión"
                                            >
                                                {linkCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                                {linkCopied ? '¡Copiado!' : 'Copiar Link'}
                                            </button>
                                            <button
                                                onClick={() => window.open(`/resolver-caso/${selectedReport.tracking_id}`, '_blank')}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-gray-100 text-gray-500 border border-gray-200 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-all"
                                                title="Abrir formulario de gestión en nueva pestaña"
                                            >
                                                <ExternalLink className="w-3 h-3" />
                                                Abrir
                                            </button>
                                        </div>
                                    )}
                                </div>
                                <div className="flex flex-col items-end gap-1">
                                    <span className="text-[10px] text-gray-400 font-medium uppercase tracking-wider">Prioridad</span>
                                    {isAdmin ? (
                                        <div className="flex gap-1.5 p-1 bg-gray-50 rounded-full border border-gray-100">
                                            {['Verde', 'Amarillo', 'Rojo'].map(color => (
                                                <button
                                                    key={color}
                                                    onClick={() => handleUpdateUrgency(color)}
                                                    title={`Cambiar prioridad a ${color}`}
                                                    className={`w-6 h-6 rounded-full transition-all duration-300 flex items-center justify-center relative group
                                                        ${color === 'Rojo' ? 'bg-red-500 hover:bg-red-600' : color === 'Amarillo' ? 'bg-yellow-400 hover:bg-yellow-500' : 'bg-green-500 hover:bg-green-600'}
                                                        ${selectedReport.ai_urgency === color
                                                            ? 'scale-110 ring-2 ring-offset-1 ring-gray-200 shadow-sm opacity-100'
                                                            : 'opacity-30 hover:opacity-100 grayscale hover:grayscale-0'
                                                        }
                                                    `}
                                                >
                                                    {selectedReport.ai_urgency === color && (
                                                        <div className="w-1.5 h-1.5 bg-white rounded-full shadow-sm" />
                                                    )}
                                                </button>
                                            ))}
                                        </div>
                                    ) : (
                                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold
                                            ${selectedReport.ai_urgency === 'Rojo' ? 'bg-red-100 text-red-700' :
                                                selectedReport.ai_urgency === 'Amarillo' ? 'bg-yellow-100 text-yellow-800' : 'bg-green-100 text-green-700'
                                            }`}>
                                            <span className={`w-2 h-2 rounded-full ${selectedReport.ai_urgency === 'Rojo' ? 'bg-red-500' : selectedReport.ai_urgency === 'Amarillo' ? 'bg-yellow-400' : 'bg-green-500'}`}></span>
                                            {selectedReport.ai_urgency || 'Normal'}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-6">
                                <div className={`p-4 rounded-xl border transition-colors ${
                                    selectedReport.ai_summary?.trim()
                                        ? 'bg-blue-50 border-blue-100'
                                        : 'bg-slate-50 border-slate-200'
                                }`}>
                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                                        <h3 className={`text-xs font-bold uppercase tracking-widest flex items-center gap-1.5 ${
                                            selectedReport.ai_summary?.trim() ? 'text-blue-800' : 'text-slate-500'
                                        }`}>
                                            <Sparkles className={`w-3.5 h-3.5 ${selectedReport.ai_summary?.trim() ? 'text-blue-600' : 'text-slate-400'}`} />
                                            Resumen IA
                                            {hideAiSummaryInPdf && selectedReport.ai_summary?.trim() && (
                                                <span className="ml-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold normal-case tracking-normal">
                                                    Oculto en PDF
                                                </span>
                                            )}
                                        </h3>
                                        {!isEditingAiSummary && (
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                {selectedReport.ai_summary?.trim() && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setHideAiSummaryInPdf(prev => !prev)}
                                                        className={`text-xs font-bold flex items-center gap-1 transition-all border px-2 py-0.5 rounded-lg shadow-xs cursor-pointer ${
                                                            hideAiSummaryInPdf
                                                                ? 'bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200'
                                                                : 'bg-white/80 hover:bg-white text-slate-600 hover:text-slate-800 border-blue-200'
                                                        }`}
                                                        title={hideAiSummaryInPdf ? 'Volver a mostrar el Resumen IA en el PDF' : 'Ocultar el Resumen IA al descargar el PDF'}
                                                    >
                                                        {hideAiSummaryInPdf ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                                                        {hideAiSummaryInPdf ? 'Mostrar en PDF' : 'Ocultar en PDF'}
                                                    </button>
                                                )}
                                                {isAdmin && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditedAiSummary(selectedReport.ai_summary || '');
                                                                setIsEditingAiSummary(true);
                                                            }}
                                                            className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 opacity-90 hover:opacity-100 transition-all bg-white/80 hover:bg-white border border-blue-200 px-2 py-0.5 rounded-lg shadow-xs cursor-pointer"
                                                            title="Editar Resumen IA"
                                                        >
                                                            <Edit2 className="w-3 h-3" />
                                                            {selectedReport.ai_summary?.trim() ? 'Editar' : 'Agregar'}
                                                        </button>
                                                        {selectedReport.ai_summary?.trim() && (
                                                            <button
                                                                type="button"
                                                                disabled={isSavingAiSummary}
                                                                onClick={async () => {
                                                                    if (!selectedReport) return;
                                                                    setIsSavingAiSummary(true);
                                                                    const { error } = await supabase
                                                                        .from('reports')
                                                                        .update({ ai_summary: null })
                                                                        .eq('id', selectedReport.id);
                                                                    if (!error) {
                                                                        const updated = { ...selectedReport, ai_summary: null };
                                                                        setReports(reports.map(r => r.id === selectedReport.id ? updated : r));
                                                                        setSelectedReport(updated);
                                                                        setEditedAiSummary('');
                                                                    } else {
                                                                        console.error('Error deleting AI summary:', error);
                                                                    }
                                                                    setIsSavingAiSummary(false);
                                                                }}
                                                                className="text-xs text-red-600 hover:text-red-800 font-bold flex items-center gap-1 transition-all bg-white/80 hover:bg-red-50 border border-red-200 px-2 py-0.5 rounded-lg shadow-xs cursor-pointer disabled:opacity-50"
                                                                title="Eliminar Resumen IA del reporte y del PDF"
                                                            >
                                                                {isSavingAiSummary ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                                                                Borrar
                                                            </button>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                    {isEditingAiSummary ? (
                                        <div className="space-y-2 mt-2">
                                            <textarea
                                                value={editedAiSummary}
                                                onChange={(e) => setEditedAiSummary(e.target.value)}
                                                className="w-full p-3 bg-white border border-blue-200 rounded-xl text-sm text-blue-900 leading-relaxed outline-none focus:ring-2 focus:ring-blue-400 font-medium"
                                                rows={3}
                                                placeholder="Escribí o modificá el resumen del caso (dejalo vacío para borrarlo)..."
                                            />
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setIsEditingAiSummary(false);
                                                        setEditedAiSummary(selectedReport.ai_summary || '');
                                                    }}
                                                    className="px-3 py-1.5 text-xs font-bold text-gray-600 hover:bg-blue-100/50 rounded-lg transition-colors cursor-pointer"
                                                >
                                                    Cancelar
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={async () => {
                                                        if (!selectedReport) return;
                                                        setIsSavingAiSummary(true);
                                                        const cleanValue = editedAiSummary.trim() || null;
                                                        const { error } = await supabase
                                                            .from('reports')
                                                            .update({ ai_summary: cleanValue })
                                                            .eq('id', selectedReport.id);
                                                        if (!error) {
                                                            const updated = { ...selectedReport, ai_summary: cleanValue };
                                                            setReports(reports.map(r => r.id === selectedReport.id ? updated : r));
                                                            setSelectedReport(updated);
                                                            setIsEditingAiSummary(false);
                                                        } else {
                                                            console.error('Error saving AI summary:', error);
                                                        }
                                                        setIsSavingAiSummary(false);
                                                    }}
                                                    disabled={isSavingAiSummary}
                                                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 shadow-sm transition-all disabled:opacity-50 cursor-pointer"
                                                >
                                                    {isSavingAiSummary ? (
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                    ) : (
                                                        <CheckCircle className="w-3.5 h-3.5" />
                                                    )}
                                                    {editedAiSummary.trim() ? 'Guardar Resumen' : 'Eliminar Resumen'}
                                                </button>
                                            </div>
                                        </div>
                                    ) : selectedReport.ai_summary?.trim() ? (
                                        <p className={`leading-relaxed font-medium ${hideAiSummaryInPdf ? 'text-blue-900/60 line-through decoration-amber-400' : 'text-blue-900'}`}>
                                            {selectedReport.ai_summary}
                                        </p>
                                    ) : (
                                        <p className="text-xs text-slate-500 italic">
                                            Resumen IA eliminado — no se mostrará en el reporte ni en el PDF.
                                        </p>
                                    )}
                                </div>

                                <div>
                                    <h3 className="text-sm font-bold text-gray-900 mb-2">Descripción Original</h3>
                                    <div className="p-4 bg-gray-50 rounded-xl text-gray-600 text-sm leading-relaxed border border-gray-100">
                                        "{selectedReport.content}"
                                    </div>

                                    {/* ══ DATOS DEL REPORTANTE ══ */}
                                    <div className="mt-4">
                                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Datos del Reportante</h3>
                                        {selectedReport.is_anonymous && !selectedReport.contact_name && !selectedReport.contact_number ? (
                                            <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                                                <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500">
                                                    <UserCog className="w-4 h-4" />
                                                </div>
                                                <span className="text-sm text-gray-400 italic">Reporte anónimo — sin datos de contacto</span>
                                            </div>
                                        ) : (selectedReport.contact_name || selectedReport.contact_number) ? (
                                            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl p-4 space-y-3">
                                                {/* Nombre */}
                                                {selectedReport.contact_name && (
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold text-sm">
                                                            {selectedReport.contact_name.split(' ').map((n: string) => n[0]).join('').toUpperCase().substring(0, 2)}
                                                        </div>
                                                        <div>
                                                            <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">Nombre Completo</p>
                                                            <p className="text-sm font-bold text-gray-800">{selectedReport.contact_name}</p>
                                                        </div>
                                                    </div>
                                                )}
                                                {/* Teléfono + WhatsApp */}
                                                {selectedReport.contact_number && (
                                                    <div className="flex items-center justify-between gap-3 bg-white/60 rounded-lg p-3 border border-emerald-100">
                                                        <div className="flex items-center gap-3">
                                                            <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center">
                                                                <Phone className="w-4 h-4 text-emerald-600" />
                                                            </div>
                                                            <div>
                                                                <p className="text-[10px] text-emerald-600 font-bold uppercase tracking-wider">Teléfono</p>
                                                                <p className="text-sm font-bold text-gray-800 font-mono">{selectedReport.contact_number}</p>
                                                            </div>
                                                        </div>
                                                        <button
                                                            onClick={() => handleOpenChat(selectedReport.contact_number, selectedReport.contact_name || 'Paciente')}
                                                            className="flex items-center gap-2 px-4 py-2.5 bg-[#25D366] hover:bg-[#1fb855] text-white rounded-xl font-bold text-xs shadow-md shadow-green-200 hover:shadow-lg hover:scale-105 transition-all duration-200 active:scale-95 cursor-pointer"
                                                            title="Abrir chat de WhatsApp"
                                                        >
                                                            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>
                                                            WhatsApp
                                                        </button>
                                                    </div>
                                                )}
                                                {selectedReport.is_anonymous && (
                                                    <p className="text-[10px] text-amber-600 bg-amber-50 px-2 py-1 rounded-md border border-amber-100 font-medium">
                                                        ⚠ El reportante solicitó anonimato, pero dejó datos de contacto
                                                    </p>
                                                )}
                                            </div>
                                        ) : (
                                            <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg border border-gray-100">
                                                <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500">
                                                    <UserCog className="w-4 h-4" />
                                                </div>
                                                <span className="text-sm text-gray-400 italic">No se proporcionaron datos de contacto</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Sector Info — Editable by Admin */}
                                    <div className="mt-4 flex gap-4">
                                        <div className="flex-1">
                                            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Sector Destino</h3>
                                            {isAdmin ? (
                                                <select
                                                    value={selectedReport.sector || ''}
                                                    onChange={async (e) => {
                                                        const newSector = e.target.value;
                                                        const { error } = await supabase.from('reports').update({ sector: newSector }).eq('id', selectedReport.id);
                                                        if (!error) {
                                                            const updatedReport = { ...selectedReport, sector: newSector };
                                                            setReports(reports.map(r => r.id === selectedReport.id ? updatedReport : r));
                                                            setSelectedReport(updatedReport);
                                                        }
                                                    }}
                                                    className="w-full bg-white border border-gray-200 text-gray-700 text-sm rounded-lg p-2 outline-none focus:border-sanatorio-primary focus:ring-1 focus:ring-sanatorio-primary font-bold"
                                                >
                                                    <option value="">Seleccionar sector...</option>
                                                    {SECTOR_OPTIONS.map(s => (
                                                        <option key={`dest-${s.value}`} value={s.value}>{s.label}</option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <p className="text-sm font-bold text-gray-700">{selectedReport.sector}</p>
                                            )}
                                        </div>
                                        <div className="flex-1">
                                            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Sector Origen</h3>
                                            {isAdmin ? (
                                                <select
                                                    value={selectedReport.reporter_sector || selectedReport.origin_sector || ''}
                                                    onChange={async (e) => {
                                                        const newOrigin = e.target.value;
                                                        const { error } = await supabase.from('reports').update({ 
                                                            reporter_sector: newOrigin,
                                                            origin_sector: newOrigin 
                                                        }).eq('id', selectedReport.id);
                                                        if (!error) {
                                                            const updatedReport = { 
                                                                ...selectedReport, 
                                                                reporter_sector: newOrigin,
                                                                origin_sector: newOrigin 
                                                            };
                                                            setReports(reports.map(r => r.id === selectedReport.id ? updatedReport : r));
                                                            setSelectedReport(updatedReport);
                                                        }
                                                    }}
                                                    className="w-full bg-white border border-gray-200 text-gray-700 text-sm rounded-lg p-2 outline-none focus:border-sanatorio-primary focus:ring-1 focus:ring-sanatorio-primary font-bold"
                                                >
                                                    <option value="">Seleccionar sector...</option>
                                                    {SECTOR_OPTIONS.map(s => (
                                                        <option key={`orig-${s.value}`} value={s.value}>{s.label}</option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <p className="text-sm font-bold text-gray-700">
                                                    {selectedReport.reporter_sector || selectedReport.origin_sector || 'Sin asignar'}
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Tipo de Hallazgo (1st Dropdown - Admin Only) */}
                                    <div className="mt-4">
                                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Tipo de Hallazgo</h3>
                                        {isAdmin ? (
                                            <>
                                                <select
                                                    value={selectedReport.finding_type || ''}
                                                    onChange={async (e) => {
                                                        const newType = e.target.value;
                                                        const { error } = await supabase.from('reports').update({ finding_type: newType }).eq('id', selectedReport.id);
                                                        if (!error) {
                                                            const updatedReport = { ...selectedReport, finding_type: newType };
                                                            setReports(reports.map(r => r.id === selectedReport.id ? updatedReport : r));
                                                            setSelectedReport(updatedReport);
                                                        }
                                                    }}
                                                    className={`w-full bg-white border text-sm rounded-lg p-2.5 outline-none focus:border-sanatorio-primary focus:ring-1 focus:ring-sanatorio-primary ${!selectedReport.finding_type
                                                        ? 'border-amber-300 bg-amber-50'
                                                        : 'border-gray-200 text-gray-700'
                                                        }`}
                                                >
                                                    <option value="">⚠️ Seleccionar tipo...</option>
                                                    <option value="Oportunidad de Mejora">Oportunidad de Mejora</option>
                                                    <option value="Observación">Observación</option>
                                                    <option value="Evento Adverso">Evento Adverso</option>
                                                    <option value="Evento Cuasi Adverso">Evento Cuasi Adverso</option>
                                                    <option value="Desvío">Desvío</option>
                                                    <option value="Felicitación">🌟 Felicitación</option>
                                                </select>
                                                {!selectedReport.finding_type && (
                                                    <p className="text-[10px] text-amber-600 mt-1 font-medium">⚠ Este ticket necesita clasificación de hallazgo</p>
                                                )}
                                            </>
                                        ) : (
                                            <p className="text-sm text-gray-700 bg-gray-50 p-2.5 rounded-lg border border-gray-100">
                                                {selectedReport.finding_type || 'Sin clasificar'}
                                            </p>
                                        )}
                                    </div>

                                    {/* Origin Field (Editable - Admin Only) */}
                                    <div className="mt-4">
                                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Origen (Calidad)</h3>
                                        {isAdmin ? (
                                            <select
                                                value={selectedReport.resolution_notes?.split('Origen: ')[1]?.split('.')[0] || 'Observación/Hallazgo'}
                                                onChange={async (e) => {
                                                    const newOrigin = e.target.value;
                                                    let currentNotes = selectedReport.resolution_notes || '';
                                                    let newNotes = currentNotes;
                                                    if (currentNotes.includes('Origen: ')) {
                                                        newNotes = currentNotes.replace(/Origen: [^.]*/, `Origen: ${newOrigin}`);
                                                    } else {
                                                        newNotes = `${currentNotes ? currentNotes + '. ' : ''}Origen: ${newOrigin}`;
                                                    }
                                                    const { error } = await supabase.from('reports').update({ resolution_notes: newNotes }).eq('id', selectedReport.id);
                                                    if (!error) {
                                                        const updatedReport = { ...selectedReport, resolution_notes: newNotes };
                                                        setReports(reports.map(r => r.id === selectedReport.id ? updatedReport : r));
                                                        setSelectedReport(updatedReport);
                                                    }
                                                }}
                                                className="w-full bg-white border border-gray-200 text-gray-700 text-sm rounded-lg p-2.5 outline-none focus:border-sanatorio-primary focus:ring-1 focus:ring-sanatorio-primary"
                                            >
                                                {ORIGIN_OPTIONS.map(opt => (
                                                    <option key={opt.value} value={opt.label}>{opt.label}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <p className="text-sm text-gray-700 bg-gray-50 p-2.5 rounded-lg border border-gray-100">
                                                {selectedReport.resolution_notes?.split('Origen: ')[1]?.split('.')[0] || 'Observación/Hallazgo'}
                                            </p>
                                        )}
                                    </div>

                                    {/* Clasificación Operativa (Tableau) */}
                                    <div className="mt-4">
                                        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Clasificación Operativa</h3>
                                        {isAdmin ? (
                                            <>
                                                <select
                                                    value={selectedReport.ai_category || 'Sin clasificar'}
                                                    onChange={async (e) => {
                                                        const newCategory = e.target.value;
                                                        const { error } = await supabase.from('reports').update({ ai_category: newCategory }).eq('id', selectedReport.id);
                                                        if (!error) {
                                                            const updatedReport = { ...selectedReport, ai_category: newCategory };
                                                            setReports(reports.map(r => r.id === selectedReport.id ? updatedReport : r));
                                                            setSelectedReport(updatedReport);
                                                        }
                                                    }}
                                                    className={`w-full bg-white border text-sm rounded-lg p-2.5 outline-none focus:border-sanatorio-primary focus:ring-1 focus:ring-sanatorio-primary ${(!selectedReport.ai_category || selectedReport.ai_category === 'Sin clasificar')
                                                        ? 'border-amber-300 bg-amber-50'
                                                        : 'border-gray-200 text-gray-700'
                                                        }`}
                                                >
                                                    <option value="Sin clasificar">⚠️ Sin clasificar</option>
                                                    {CLASSIFICATION_CATEGORIES.map(cat => (
                                                        <option key={cat} value={cat}>{cat}</option>
                                                    ))}
                                                </select>
                                                {(!selectedReport.ai_category || selectedReport.ai_category === 'Sin clasificar') && (
                                                    <p className="text-[10px] text-amber-600 mt-1 font-medium">⚠ Este ticket necesita clasificación operativa</p>
                                                )}
                                            </>
                                        ) : (
                                            <p className="text-sm text-gray-700 bg-gray-50 p-2.5 rounded-lg border border-gray-100">
                                                {selectedReport.ai_category || 'Sin clasificar'}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {selectedReport.evidence_urls && selectedReport.evidence_urls.length > 0 && (
                                    <div>
                                        <h3 className="text-sm font-bold text-gray-900 mb-2">Evidencia ({selectedReport.evidence_urls.length})</h3>
                                        <div className="flex flex-wrap gap-2">
                                            {selectedReport.evidence_urls.map((url: string, i: number) => (
                                                <button
                                                    key={i}
                                                    type="button"
                                                    onClick={() => openViewer(selectedReport.evidence_urls, i, `Evidencia del Reporte ${selectedReport.tracking_id || ''}`)}
                                                    title="Ampliar y descargar foto"
                                                    className="w-20 h-20 rounded-lg bg-gray-100 bg-cover bg-center border border-gray-200 hover:ring-2 ring-sanatorio-primary transition-all cursor-zoom-in"
                                                    style={{ backgroundImage: `url(${url})` }}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {/* ========== FEEDBACK DEL USUARIO ========== */}
                                {selectedReport.claimant_feedback && (
                                    <div className="mt-6 border-t border-gray-100 pt-6">
                                        <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                                            {selectedReport.claimant_feedback === 'conforme' ? (
                                                <><CheckCircle className="w-4 h-4 text-green-500" /> Evaluación del Usuario: Conforme</>
                                            ) : (
                                                <><AlertTriangle className="w-4 h-4 text-red-500" /> Evaluación del Usuario: Solución Insuficiente</>
                                            )}
                                        </h3>
                                        <div className={`p-4 rounded-xl border ${selectedReport.claimant_feedback === 'conforme' ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
                                            {selectedReport.claimant_feedback_notes ? (
                                                <p className="text-sm text-gray-700"><strong>Motivo:</strong> {selectedReport.claimant_feedback_notes}</p>
                                            ) : (
                                                <p className="text-sm text-gray-500 italic">Sin comentarios adicionales.</p>
                                            )}
                                        </div>
                                    </div>
                                )}

                                {/* ========== OBSERVACIONES DE CALIDAD ========== */}
                                <div className="border-t border-gray-100 pt-6 mt-6">
                                    <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                                        <MessageSquare className="w-4 h-4 text-indigo-500" />
                                        Observaciones de Calidad
                                    </h3>
                                    {isAdmin ? (
                                        <div className="space-y-3">
                                            <textarea
                                                value={observationText}
                                                onChange={(e) => {
                                                    setObservationText(e.target.value);
                                                    setObservationSaved(false);
                                                }}
                                                placeholder="Escribí observaciones internas sobre este caso...&#10;(Solo visible para el equipo de Calidad)"
                                                className="w-full min-h-[120px] p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl text-sm text-gray-700 placeholder-gray-400 outline-none focus:ring-2 focus:ring-indigo-200 focus:border-indigo-300 transition-all resize-y leading-relaxed"
                                            />
                                            <div className="flex items-center justify-between">
                                                <p className="text-[10px] text-gray-400 italic">🔒 Visible solo para administradores de Calidad</p>
                                                <button
                                                    onClick={async () => {
                                                        if (!selectedReport) return;
                                                        setIsSavingObservation(true);
                                                        const { error } = await supabase
                                                            .from('reports')
                                                            .update({ quality_observations: observationText })
                                                            .eq('id', selectedReport.id);
                                                        if (!error) {
                                                            const updatedReport = { ...selectedReport, quality_observations: observationText };
                                                            setReports(reports.map(r => r.id === selectedReport.id ? updatedReport : r));
                                                            setSelectedReport(updatedReport);
                                                            setObservationSaved(true);
                                                            setTimeout(() => setObservationSaved(false), 3000);
                                                        }
                                                        setIsSavingObservation(false);
                                                    }}
                                                    disabled={isSavingObservation}
                                                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${observationSaved
                                                        ? 'bg-green-100 text-green-700 border border-green-200'
                                                        : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm hover:shadow-md'
                                                        }`}
                                                >
                                                    {isSavingObservation ? (
                                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                    ) : observationSaved ? (
                                                        <CheckCircle className="w-3.5 h-3.5" />
                                                    ) : (
                                                        <Save className="w-3.5 h-3.5" />
                                                    )}
                                                    {isSavingObservation ? 'Guardando...' : observationSaved ? '¡Guardado!' : 'Guardar'}
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        selectedReport.quality_observations ? (
                                            <div className="p-4 bg-indigo-50/50 border border-indigo-100 rounded-xl">
                                                <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{selectedReport.quality_observations}</p>
                                            </div>
                                        ) : (
                                            <p className="text-sm text-gray-400 italic p-4 bg-gray-50 rounded-xl border border-gray-100">Sin observaciones registradas.</p>
                                        )
                                    )}
                                </div>

                                <div className="border-t border-gray-100 pt-6">
                                    <h3 className="text-sm font-bold text-gray-900 mb-4 flex items-center gap-2">
                                        <Clock className="w-4 h-4 text-sanatorio-primary" />
                                        Historial de Actividad
                                    </h3>
                                    <div className="space-y-0 relative">
                                        {/* Vertical guide */}
                                        <div className="absolute top-2 bottom-2 left-[4px] w-0.5 bg-gray-100"></div>

                                        {(() => {
                                            // Build events array from all sources
                                            const events: { date: string; message: string; type: string; detail?: any }[] = [];

                                            // 1. Ticket Created
                                            events.push({
                                                date: new Date(selectedReport.created_at).toLocaleString('es-AR', {
                                                    timeZone: 'America/Argentina/Buenos_Aires',
                                                    day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
                                                }),
                                                message: 'Ticket Creado',
                                                type: 'start',
                                                detail: {
                                                    content: selectedReport.content,
                                                    ai_summary: selectedReport.ai_summary,
                                                    evidence_urls: selectedReport.evidence_urls,
                                                    reporter: selectedReport.reporter_name || selectedReport.reporter_email,
                                                }
                                            });

                                            // 2. Parse Notes (each entry separated by \n\n)
                                            if (selectedReport.notes) {
                                                const entries = selectedReport.notes.split('\n\n').filter((n: string) => n.trim().length > 0);
                                                entries.forEach((entry: string) => {
                                                    const match = entry.match(/^\[([^\]]+)\]\s?(.*)/);
                                                    if (match) {
                                                        const msg = match[2];
                                                        let type = 'info';
                                                        let detail: any = { rawNote: entry };
                                                        if (msg.includes('📤 DERIVADO') || msg.includes('Derivado')) {
                                                            type = 'derivation';
                                                            // Try to find matching sector assignment
                                                            const sectorMatch = msg.match(/→\s*(.+?)$/);
                                                            if (sectorMatch) {
                                                                const sectorName = sectorMatch[1].trim();
                                                                const matchingAssignment = sectorAssignmentsData.find((a: any) => {
                                                                    const label = SECTOR_OPTIONS.find(s => s.value === a.sector)?.label || a.sector;
                                                                    return label === sectorName || a.sector === sectorName;
                                                                });
                                                                if (matchingAssignment) {
                                                                    detail = { ...detail, assignment: matchingAssignment };
                                                                }
                                                            }
                                                        }
                                                        else if (msg.includes('⚠️ RECHAZADO POR CALIDAD')) {
                                                            type = 'quality_return';
                                                            // Find the matching resolution_history entry by proximity
                                                            const rejectionTimestamp = match[1];
                                                            const reasonMatch = msg.match(/RECHAZADO POR CALIDAD:\s*([\s\S]+?)$/);
                                                            if (reasonMatch) {
                                                                detail = { ...detail, rejectReason: reasonMatch[1].trim() };
                                                            }
                                                            // Try to find the matching history entry
                                                            if (selectedReport.resolution_history) {
                                                                const historyEntry = selectedReport.resolution_history.find((h: any) => {
                                                                    const rejDate = new Date(h.rejected_at);
                                                                    const noteDate = new Date(rejectionTimestamp);
                                                                    return Math.abs(rejDate.getTime() - noteDate.getTime()) < 60000; // within 1 min
                                                                });
                                                                if (historyEntry) {
                                                                    detail = { ...detail, historyEntry };
                                                                }
                                                            }
                                                        }
                                                        else if (msg.includes('🔴 RECHAZO DE ASIGNACIÓN')) {
                                                            type = 'rejection';
                                                            const reasonMatch = msg.match(/RECHAZO DE ASIGNACIÓN:\s*([\s\S]+?)$/);
                                                            if (reasonMatch) {
                                                                detail = { ...detail, rejectReason: reasonMatch[1].trim() };
                                                            }
                                                        }
                                                        else if (msg.includes('🔄 APELADO') || msg.includes('REABIERTO')) {
                                                            type = 'reopen';
                                                            const reasonMatch = msg.match(/(?:APELADO\/REABIERTO|REABIERTO):\s*(.+)/);
                                                            if (reasonMatch) {
                                                                detail = { ...detail, reopenReason: reasonMatch[1].trim() };
                                                            }
                                                        }
                                                        else if (msg.includes('✅ APROBADO POR CALIDAD')) {
                                                            type = 'approved';
                                                            detail = {
                                                                ...detail,
                                                                resolution_notes: selectedReport.resolution_notes,
                                                                root_cause: selectedReport.root_cause,
                                                                corrective_plan: selectedReport.corrective_plan,
                                                                resolution_evidence_urls: selectedReport.resolution_evidence_urls,
                                                            };
                                                        }
                                                        else if (msg.includes('❌ ERROR')) type = 'error';

                                                        events.push({ date: match[1], message: msg, type, detail });
                                                    } else {
                                                        // Legacy plain notes (no timestamp format)
                                                        events.push({ date: '', message: entry, type: 'note' });
                                                    }
                                                });
                                            }

                                            // 3. Status-based events
                                            // Only show 'Resolución Finalizada' when Calidad actually approved (status === 'resolved')
                                            if (selectedReport.status === 'resolved' && !events.some(e => e.type === 'approved')) {
                                                events.push({
                                                    date: selectedReport.resolved_at
                                                        ? new Date(selectedReport.resolved_at).toLocaleString('es-AR', {
                                                            timeZone: 'America/Argentina/Buenos_Aires',
                                                            day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
                                                        })
                                                        : '',
                                                    message: 'Resolución Finalizada',
                                                    type: 'resolved',
                                                    detail: {
                                                        resolution_notes: selectedReport.resolution_notes,
                                                        root_cause: selectedReport.root_cause,
                                                        corrective_plan: selectedReport.corrective_plan,
                                                        resolution_evidence_urls: selectedReport.resolution_evidence_urls,
                                                        assigned_to: selectedReport.assigned_to,
                                                    }
                                                });
                                            }

                                            // Show 'Pendiente de Validación' for quality_validation status
                                            if (selectedReport.status === 'quality_validation' && selectedReport.resolved_at) {
                                                events.push({
                                                    date: new Date(selectedReport.resolved_at).toLocaleString('es-AR', {
                                                        timeZone: 'America/Argentina/Buenos_Aires',
                                                        day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'
                                                    }),
                                                    message: '🔍 Respuesta enviada — Pendiente de validación de Calidad',
                                                    type: 'info',
                                                    detail: {
                                                        resolution_notes: selectedReport.resolution_notes,
                                                        root_cause: selectedReport.root_cause,
                                                        corrective_plan: selectedReport.corrective_plan,
                                                        resolution_evidence_urls: selectedReport.resolution_evidence_urls,
                                                    }
                                                });
                                            }

                                            // Color mapping
                                            const dotColor: Record<string, string> = {
                                                start: 'bg-gray-300',
                                                derivation: 'bg-blue-400',
                                                rejection: 'bg-red-500',
                                                quality_return: 'bg-orange-500',
                                                reopen: 'bg-amber-500',
                                                approved: 'bg-green-500',
                                                resolved: 'bg-green-500',
                                                error: 'bg-red-400',
                                                info: 'bg-purple-400',
                                                note: 'bg-purple-400'
                                            };

                                            const textColor: Record<string, string> = {
                                                start: 'text-gray-600',
                                                derivation: 'text-blue-700',
                                                rejection: 'text-red-600 font-bold',
                                                quality_return: 'text-orange-700 font-bold',
                                                reopen: 'text-amber-700 font-bold',
                                                approved: 'text-green-700 font-bold',
                                                resolved: 'text-green-700 font-bold',
                                                error: 'text-red-600',
                                                info: 'text-gray-600',
                                                note: 'text-gray-600 italic'
                                            };

                                            // Determine which events have expandable detail
                                            const expandableTypes = ['start', 'derivation', 'quality_return', 'rejection', 'reopen', 'approved', 'resolved', 'info'];

                                            return events.map((event, idx) => {
                                                const hasDetail = expandableTypes.includes(event.type) && event.detail;
                                                const isExpanded = expandedLogEntry === idx;

                                                return (
                                                    <div key={idx} className="relative pb-4 pl-4 last:pb-0">
                                                        <div className={`absolute left-0 top-1 w-2.5 h-2.5 rounded-full ${dotColor[event.type] || 'bg-gray-300'} ring-4 ring-white z-10`}></div>
                                                        <div
                                                            className={`min-w-0 ml-3 ${hasDetail ? 'cursor-pointer group' : ''}`}
                                                            onClick={() => {
                                                                if (hasDetail) {
                                                                    setExpandedLogEntry(isExpanded ? null : idx);
                                                                }
                                                            }}
                                                        >
                                                            <div className="flex items-center gap-2">
                                                                <div className="flex-1 min-w-0">
                                                                    {event.date && (
                                                                        <p className="text-xs text-gray-400 font-mono mb-0.5 truncate">{event.date}</p>
                                                                    )}
                                                                    <p className={`text-sm ${textColor[event.type] || 'text-gray-600'}`}>
                                                                        {event.message}
                                                                    </p>
                                                                </div>
                                                                {hasDetail && (
                                                                    <ChevronDown className={`w-3.5 h-3.5 text-gray-400 shrink-0 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''} group-hover:text-gray-600`} />
                                                                )}
                                                            </div>

                                                            {/* Expanded Detail Panel */}
                                                            {isExpanded && event.detail && (
                                                                <div className="mt-2 p-3 bg-gray-50 rounded-xl border border-gray-100 space-y-2 text-xs animate-in fade-in slide-in-from-top-2 duration-200" onClick={e => e.stopPropagation()}>

                                                                    {/* For START: show original report content & evidence */}
                                                                    {event.type === 'start' && (
                                                                        <>
                                                                            {event.detail.reporter && (
                                                                                <div className="flex items-center gap-1.5 text-gray-500">
                                                                                    <UserCog className="w-3 h-3" />
                                                                                    <span className="font-bold">Reportante:</span> {event.detail.reporter}
                                                                                </div>
                                                                            )}
                                                                            {event.detail.ai_summary && (
                                                                                <div>
                                                                                    <span className="font-bold text-purple-600">Resumen IA:</span>
                                                                                    <p className="text-gray-600 mt-0.5">{event.detail.ai_summary}</p>
                                                                                </div>
                                                                            )}
                                                                            {event.detail.content && (
                                                                                <div>
                                                                                    <span className="font-bold text-gray-700">Contenido Original:</span>
                                                                                    <p className="text-gray-500 mt-0.5 line-clamp-4">{event.detail.content}</p>
                                                                                </div>
                                                                            )}
                                                                            {event.detail.evidence_urls && event.detail.evidence_urls.length > 0 && (
                                                                                <div>
                                                                                    <span className="font-bold text-gray-600">Evidencia ({event.detail.evidence_urls.length}):</span>
                                                                                    <div className="flex gap-1.5 mt-1 overflow-x-auto pb-1">
                                                                                        {event.detail.evidence_urls.map((url: string, i: number) => (
                                                                                            <button key={i} type="button" onClick={() => openViewer(event.detail.evidence_urls, i, `Evidencia del Reporte ${selectedReport.tracking_id || ''}`)} title="Ampliar y descargar foto" className="w-12 h-12 rounded-lg bg-gray-200 bg-cover bg-center border border-gray-300 flex-shrink-0 hover:ring-2 ring-blue-400 transition-all cursor-zoom-in" style={{ backgroundImage: `url(${url})` }} />
                                                                                        ))}
                                                                                    </div>
                                                                                </div>
                                                                            )}
                                                                        </>
                                                                    )}

                                                                    {/* For DERIVATION: show assignment details */}
                                                                    {event.type === 'derivation' && event.detail.assignment && (() => {
                                                                        const a = event.detail.assignment;
                                                                        const sLabel = SECTOR_OPTIONS.find(s => s.value === a.sector)?.label || a.sector;
                                                                        return (
                                                                            <>
                                                                                <div className="flex items-center gap-1.5 text-blue-700">
                                                                                    <Send className="w-3 h-3" />
                                                                                    <span className="font-bold">Sector:</span> {sLabel}
                                                                                </div>
                                                                                <div className="flex items-center gap-1.5 text-gray-500">
                                                                                    <Phone className="w-3 h-3" />
                                                                                    <span className="font-bold">Teléfono:</span> {a.assigned_phone || 'N/A'}
                                                                                </div>
                                                                                <div className="flex items-center gap-1.5 text-gray-500">
                                                                                    <span className="font-bold">Estado Actual:</span>
                                                                                    <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${a.status === 'resolved' ? 'bg-green-100 text-green-700' :
                                                                                            a.status === 'pending' ? 'bg-yellow-100 text-yellow-700' :
                                                                                                a.status === 'rejected' ? 'bg-red-100 text-red-700' :
                                                                                                    'bg-gray-100 text-gray-600'
                                                                                        }`}>{a.status}</span>
                                                                                </div>
                                                                                {a.immediate_action && (
                                                                                    <div className="bg-green-50 p-2 rounded-lg border border-green-100">
                                                                                        <span className="font-bold text-green-700">Acción Inmediata:</span>
                                                                                        <p className="text-gray-600 mt-0.5">{a.immediate_action}</p>
                                                                                    </div>
                                                                                )}
                                                                                {a.resolution_evidence_urls && a.resolution_evidence_urls.length > 0 && (
                                                                                    <div>
                                                                                        <span className="font-bold text-gray-600">Evidencia de Resolución:</span>
                                                                                        <div className="flex gap-1.5 mt-1 overflow-x-auto pb-1">
                                                                                            {a.resolution_evidence_urls.map((url: string, i: number) => (
                                                                                                <button key={i} type="button" onClick={() => openViewer(a.resolution_evidence_urls, i, `Evidencia de Resolución — ${sLabel}`)} title="Ampliar y descargar foto" className="w-12 h-12 rounded-lg bg-gray-200 bg-cover bg-center border border-gray-300 flex-shrink-0 hover:ring-2 ring-blue-400 transition-all cursor-zoom-in" style={{ backgroundImage: `url(${url})` }} />
                                                                                            ))}
                                                                                        </div>
                                                                                    </div>
                                                                                )}
                                                                            </>
                                                                        );
                                                                    })()}

                                                                    {/* For QUALITY_RETURN: show what was rejected and why */}
                                                                    {event.type === 'quality_return' && (
                                                                        <>
                                                                            {event.detail.rejectReason && (
                                                                                <div className="bg-orange-50 p-2 rounded-lg border border-orange-100">
                                                                                    <span className="font-bold text-orange-700">Motivo del Rechazo:</span>
                                                                                    <p className="text-orange-600 mt-0.5">{event.detail.rejectReason}</p>
                                                                                </div>
                                                                            )}
                                                                            {event.detail.historyEntry && (
                                                                                <div className="space-y-1.5 bg-white p-2 rounded-lg border border-gray-100">
                                                                                    <span className="font-bold text-gray-600">Solución Rechazada:</span>
                                                                                    {event.detail.historyEntry.previous_data?.immediate_action && (
                                                                                        <p className="text-gray-400 line-through">
                                                                                            <span className="font-bold text-gray-500 no-underline">Acción:</span> {event.detail.historyEntry.previous_data.immediate_action}
                                                                                        </p>
                                                                                    )}
                                                                                    {event.detail.historyEntry.previous_data?.root_cause && (
                                                                                        <p className="text-gray-400 line-through">
                                                                                            <span className="font-bold text-gray-500 no-underline">RCA:</span> {event.detail.historyEntry.previous_data.root_cause}
                                                                                        </p>
                                                                                    )}
                                                                                    {event.detail.historyEntry.previous_data?.corrective_plan && (
                                                                                        <p className="text-gray-400 line-through">
                                                                                            <span className="font-bold text-gray-500 no-underline">Plan:</span> {event.detail.historyEntry.previous_data.corrective_plan}
                                                                                        </p>
                                                                                    )}
                                                                                    {event.detail.historyEntry.previous_data?.resolution_evidence_urls && event.detail.historyEntry.previous_data.resolution_evidence_urls.length > 0 && (
                                                                                        <div>
                                                                                            <span className="font-bold text-gray-500">Evidencia:</span>
                                                                                            <div className="flex gap-1.5 mt-1 overflow-x-auto pb-1">
                                                                                                {event.detail.historyEntry.previous_data.resolution_evidence_urls.map((url: string, i: number) => (
                                                                                                    <button key={i} type="button" onClick={() => openViewer(event.detail.historyEntry.previous_data.resolution_evidence_urls, i, 'Evidencia de Solución Rechazada')} title="Ampliar y descargar foto" className="w-12 h-12 rounded-lg bg-gray-200 bg-cover bg-center border border-gray-300 flex-shrink-0 hover:ring-2 ring-orange-400 transition-all cursor-zoom-in opacity-60 hover:opacity-100" style={{ backgroundImage: `url(${url})` }} />
                                                                                                ))}
                                                                                            </div>
                                                                                        </div>
                                                                                    )}
                                                                                </div>
                                                                            )}
                                                                        </>
                                                                    )}

                                                                    {/* For REJECTION: show reason */}
                                                                    {event.type === 'rejection' && event.detail.rejectReason && (
                                                                        <div className="bg-red-50 p-2 rounded-lg border border-red-100">
                                                                            <span className="font-bold text-red-700">Motivo:</span>
                                                                            <p className="text-red-600 mt-0.5">{event.detail.rejectReason}</p>
                                                                        </div>
                                                                    )}

                                                                    {/* For REOPEN: show reason */}
                                                                    {event.type === 'reopen' && event.detail.reopenReason && (
                                                                        <div className="bg-amber-50 p-2 rounded-lg border border-amber-100">
                                                                            <span className="font-bold text-amber-700">Motivo de Reapertura:</span>
                                                                            <p className="text-amber-600 mt-0.5">{event.detail.reopenReason}</p>
                                                                        </div>
                                                                    )}

                                                                    {/* For APPROVED / RESOLVED / INFO with resolution data: show full resolution */}
                                                                    {(event.type === 'approved' || event.type === 'resolved' || event.type === 'info') && (event.detail.resolution_notes || event.detail.root_cause || event.detail.corrective_plan) && (
                                                                        <div className="space-y-1.5">
                                                                            {event.detail.assigned_to && (
                                                                                <div className="flex items-center gap-1.5 text-gray-500">
                                                                                    <UserCog className="w-3 h-3" />
                                                                                    <span className="font-bold">Resuelto por:</span> {event.detail.assigned_to}
                                                                                </div>
                                                                            )}
                                                                            {event.detail.resolution_notes && (
                                                                                <div className="bg-blue-50 p-2 rounded-lg border border-blue-100">
                                                                                    <span className="font-bold text-blue-700">Acción Inmediata:</span>
                                                                                    <p className="text-gray-600 mt-0.5">{event.detail.resolution_notes}</p>
                                                                                </div>
                                                                            )}
                                                                            {event.detail.root_cause && (
                                                                                <div className="bg-amber-50 p-2 rounded-lg border border-amber-100">
                                                                                    <span className="font-bold text-amber-700">Causa Raíz:</span>
                                                                                    <p className="text-gray-600 mt-0.5">{event.detail.root_cause}</p>
                                                                                </div>
                                                                            )}
                                                                            {event.detail.corrective_plan && (
                                                                                <div className="bg-green-50 p-2 rounded-lg border border-green-100">
                                                                                    <span className="font-bold text-green-700">Plan de Acción:</span>
                                                                                    <p className="text-gray-600 mt-0.5">{event.detail.corrective_plan}</p>
                                                                                </div>
                                                                            )}
                                                                            {event.detail.resolution_evidence_urls && event.detail.resolution_evidence_urls.length > 0 && (
                                                                                <div>
                                                                                    <span className="font-bold text-gray-600">Evidencia:</span>
                                                                                    <div className="flex gap-1.5 mt-1 overflow-x-auto pb-1">
                                                                                        {event.detail.resolution_evidence_urls.map((url: string, i: number) => (
                                                                                            <button key={i} type="button" onClick={() => openViewer(event.detail.resolution_evidence_urls, i, `Evidencia de Resolución ${selectedReport.tracking_id || ''}`)} title="Ampliar y descargar foto" className="w-12 h-12 rounded-lg bg-gray-200 bg-cover bg-center border border-gray-300 flex-shrink-0 hover:ring-2 ring-green-400 transition-all cursor-zoom-in" style={{ backgroundImage: `url(${url})` }} />
                                                                                        ))}
                                                                                    </div>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            });
                                        })()}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Columna Derecha: Gestión y Resolución */}
                        <div className="flex-1 lg:w-1/2 bg-gray-50 border-t lg:border-t-0 lg:border-l border-gray-200 p-4 sm:p-6 lg:p-8 flex flex-col">
                            <div className="flex justify-between items-center mb-4 sm:mb-6">
                                <h3 className="text-base sm:text-lg font-bold text-gray-800">{isAdmin ? 'Centro de Gestión' : 'Detalle del Caso'}</h3>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => generateValidationPDF(selectedReport, sectorAssignmentsData, SECTOR_OPTIONS, responsables, { includeAiSummary: !hideAiSummaryInPdf })}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer shadow-sm border ${
                                            isFelicitacionReport(selectedReport)
                                                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
                                                : 'bg-white hover:bg-blue-50 text-sanatorio-primary border-gray-200 hover:border-blue-200'
                                        }`}
                                        title={isFelicitacionReport(selectedReport) ? 'Descargar Certificado de Felicitación en PDF' : 'Descargar Informe en PDF'}
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>{isFelicitacionReport(selectedReport) ? 'Certificado PDF' : 'PDF'}</span>
                                    </button>
                                    {isAdmin && (
                                        <button
                                            onClick={() => setShowDeleteModal(true)}
                                            className="p-2 hover:bg-red-100 rounded-full group transition-colors"
                                            title="Eliminar reporte"
                                        >
                                            <Trash2 className="w-4 h-4 text-gray-400 group-hover:text-red-500 transition-colors" />
                                        </button>
                                    )}
                                    <button onClick={() => setSelectedReport(null)} className="p-2 hover:bg-gray-200 rounded-full"><X className="w-5 h-5 text-gray-500" /></button>
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto pr-2">
                                {selectedReport.status === 'resolved' ? (
                                    // VISTA RESOLUCIÓN COMPLETADA / FELICITACIÓN
                                    <div className={`bg-white p-6 rounded-2xl shadow-sm border flex flex-col h-full ${isFelicitacionReport(selectedReport) ? 'border-amber-200' : 'border-green-100'}`}>
                                        <div className={`flex items-center gap-3 mb-6 p-4 rounded-xl border ${isFelicitacionReport(selectedReport) ? 'bg-gradient-to-r from-amber-50 to-yellow-50 border-amber-200' : 'bg-green-50 border-green-100'}`}>
                                            <div className={`w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm ${isFelicitacionReport(selectedReport) ? 'text-amber-500' : 'text-green-600'}`}>
                                                {isFelicitacionReport(selectedReport) ? <span className="text-xl">🌟</span> : <CheckCircle className="w-6 h-6" />}
                                            </div>
                                            <div className="flex-1">
                                                <h4 className="font-bold text-gray-900 text-lg">
                                                    {isFelicitacionReport(selectedReport) ? 'Felicitación Registrada' : 'Caso Cerrado'}
                                                </h4>
                                                <p className={`text-sm font-medium ${isFelicitacionReport(selectedReport) ? 'text-amber-700' : 'text-green-700'}`}>
                                                    {isFelicitacionReport(selectedReport) ? 'Reconocimiento enviado al sector destacado' : 'Gestión completada exitosamente'}
                                                </p>
                                            </div>
                                            <button
                                                onClick={() => generateValidationPDF(selectedReport, sectorAssignmentsData, SECTOR_OPTIONS, responsables, { includeAiSummary: !hideAiSummaryInPdf })}
                                                className={`px-3 py-2 rounded-lg bg-white border flex items-center gap-1.5 font-bold text-xs transition-all active:scale-95 shadow-sm cursor-pointer ${
                                                    isFelicitacionReport(selectedReport)
                                                        ? 'border-amber-300 text-amber-700 hover:bg-amber-100'
                                                        : 'border-green-200 text-green-600 hover:bg-green-100 hover:border-green-300'
                                                }`}
                                                title={isFelicitacionReport(selectedReport) ? 'Descargar Certificado de Felicitación' : 'Descargar PDF'}
                                            >
                                                <Download className="w-4 h-4" />
                                                <span>{isFelicitacionReport(selectedReport) ? 'Certificado' : 'PDF'}</span>
                                            </button>
                                        </div>

                                        <div className="space-y-6 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                                            {/* Responsable */}
                                            {selectedReport.assigned_to && (
                                                <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg border border-gray-100">
                                                    <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-500">
                                                        <UserCog className="w-4 h-4" />
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-gray-400 font-bold uppercase">Resuelto por</p>
                                                        <p className="text-sm font-bold text-gray-700">{selectedReport.assigned_to}</p>
                                                    </div>
                                                </div>
                                            )}

                                            {/* Detalles de Resolución */}
                                            <div className="space-y-4">
                                                <div>
                                                    <h5 className="text-xs font-bold text-gray-400 uppercase mb-1 flex items-center gap-2">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-sanatorio-primary"></span>
                                                        Notas de Resolución
                                                    </h5>
                                                    <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-lg border border-gray-100">
                                                        {selectedReport.resolution_notes || "Sin notas registradas."}
                                                    </p>
                                                </div>

                                                {selectedReport.root_cause && (
                                                    <div>
                                                        <h5 className="text-xs font-bold text-amber-600 uppercase mb-1 flex items-center gap-2">
                                                            <BrainCircuit className="w-3 h-3" />
                                                            Causa Raíz
                                                        </h5>
                                                        <p className="text-sm text-gray-700 bg-amber-50 p-3 rounded-lg border border-amber-100">
                                                            {selectedReport.root_cause}
                                                        </p>
                                                    </div>
                                                )}

                                                {/* Plan de Acción */}
                                                {selectedReport.corrective_plan && (
                                                    <div>
                                                        <h5 className="text-xs font-bold text-green-600 uppercase mb-1 flex items-center gap-2">
                                                            <CheckCircle className="w-3 h-3" />
                                                            Plan de Acción
                                                        </h5>
                                                        <div className="bg-green-50 p-3 rounded-lg border border-green-100 space-y-2">
                                                            <p className="text-sm text-gray-700 leading-relaxed">
                                                                {selectedReport.corrective_plan}
                                                            </p>
                                                            {selectedReport.implementation_date && (
                                                                <div className="flex items-center gap-2 text-xs font-bold text-green-700 pt-2 border-t border-green-200/50">
                                                                    <Clock className="w-3 h-3" />
                                                                    Fecha Implementación: {new Date(selectedReport.implementation_date).toLocaleDateString()}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Evidencia de Resolución */}
                                                {selectedReport.resolution_evidence_urls && selectedReport.resolution_evidence_urls.length > 0 && (
                                                    <div>
                                                        <h5 className="text-xs font-bold text-gray-400 uppercase mb-2 flex items-center gap-2">
                                                            <Camera className="w-3 h-3" />
                                                            Evidencia de Resolución
                                                        </h5>
                                                        <div className="flex gap-2 overflow-x-auto pb-2">
                                                            {selectedReport.resolution_evidence_urls.map((url: string, i: number) => (
                                                                <button key={i} type="button" onClick={() => openViewer(selectedReport.resolution_evidence_urls, i, `Evidencia de Resolución ${selectedReport.tracking_id || ''}`)} title="Ampliar y descargar foto" className="w-16 h-16 rounded-lg bg-gray-100 bg-cover bg-center border border-gray-200 flex-shrink-0 hover:ring-2 ring-blue-400 transition-all cursor-zoom-in" style={{ backgroundImage: `url(${url})` }} />
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {isAdmin && (
                                            <div className="mt-6 pt-4 border-t border-gray-100 flex flex-col gap-3">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setShowReopenModal(true);
                                                    }}
                                                    className="w-full py-3 px-4 bg-red-50 border border-red-100 text-red-600 font-bold rounded-xl hover:bg-red-100 transition-all flex items-center justify-center gap-2"
                                                >
                                                    <BrainCircuit className="w-5 h-5" />
                                                    Apelar / Solicitar Corrección
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                ) : selectedReport.status === 'multi_sector_pending' ? (() => {
                                    // VISTA MULTI-SECTOR — Progress Panel (hooks are at top-level)
                                    const totalAssignments = sectorAssignmentsData.length;
                                    const resolvedCount = sectorAssignmentsData.filter(a => a.status === 'resolved' || a.status === 'quality_validation').length;
                                    const partialCount = sectorAssignmentsData.filter(a => a.status === 'partial').length;
                                    const pendingCount = sectorAssignmentsData.filter(a => a.status === 'pending').length;
                                    const rejectedCount = sectorAssignmentsData.filter(a => a.status === 'rejected').length;
                                    // Active assignments = total minus rejected (rejected are historical rounds, not active)
                                    const activeAssignments = totalAssignments - rejectedCount;
                                    const progressPercent = activeAssignments > 0 ? Math.round(((resolvedCount + partialCount) / activeAssignments) * 100) : 0;

                                    const statusConfig: Record<string, { label: string; color: string; bg: string; icon: string }> = {
                                        pending: { label: 'Pendiente', color: 'text-yellow-700', bg: 'bg-yellow-100', icon: '⏳' },
                                        resolved: { label: 'Resuelto', color: 'text-green-700', bg: 'bg-green-100', icon: '✅' },
                                        quality_validation: { label: 'Validación', color: 'text-purple-700', bg: 'bg-purple-100', icon: '🔍' },
                                        partial: { label: 'Parcial', color: 'text-orange-700', bg: 'bg-orange-100', icon: '⚠️' },
                                        rejected: { label: 'Rechazado', color: 'text-red-700', bg: 'bg-red-100', icon: '❌' },
                                    };

                                    return (
                                        <div className="space-y-4">
                                            {/* Header */}
                                            <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-100 rounded-2xl p-5">
                                                <div className="flex items-center gap-3 mb-4">
                                                    <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center">
                                                        <span className="text-lg font-black">MS</span>
                                                    </div>
                                                    <div>
                                                        <h4 className="font-bold text-gray-900">Derivación Multi-Sector</h4>
                                                        <p className="text-xs text-indigo-600">
                                                            {totalAssignments} sector{totalAssignments !== 1 ? 'es' : ''} asignado{totalAssignments !== 1 ? 's' : ''}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Progress Bar */}
                                                <div className="mb-2">
                                                    <div className="flex justify-between items-center mb-1.5">
                                                        <span className="text-xs font-bold text-gray-600">Progreso General</span>
                                                        <span className="text-xs font-bold text-indigo-700">{progressPercent}%</span>
                                                    </div>
                                                    <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-gray-100">
                                                        <div
                                                            className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-500"
                                                            style={{ width: `${progressPercent}%` }}
                                                        />
                                                    </div>
                                                    <div className="flex gap-3 mt-2 text-[10px] font-medium text-gray-500">
                                                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-green-500"></span> {resolvedCount} resuelto{resolvedCount !== 1 ? 's' : ''}</span>
                                                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-400"></span> {partialCount} parcial{partialCount !== 1 ? 'es' : ''}</span>
                                                        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-yellow-400"></span> {pendingCount} pendiente{pendingCount !== 1 ? 's' : ''}</span>
                                                        {rejectedCount > 0 && <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-500"></span> {rejectedCount} rechazado{rejectedCount !== 1 ? 's' : ''}</span>}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Sector Cards */}
                                            {loadingAssignments ? (
                                                <div className="flex items-center justify-center p-6 text-gray-400">
                                                    <Loader2 className="w-5 h-5 animate-spin mr-2" /> Cargando asignaciones...
                                                </div>
                                            ) : (
                                                <div className="space-y-2.5">
                                                    {(() => {
                                                        // Calculate round numbers for each sector
                                                        const srm = new Map<string, number>();
                                                        const roundNums = sectorAssignmentsData.map((a: any) => {
                                                            const key = a.sector || a.id;
                                                            const r = (srm.get(key) || 0) + 1;
                                                            srm.set(key, r);
                                                            return r;
                                                        });
                                                        const sectorTotals = new Map<string, number>();
                                                        sectorAssignmentsData.forEach((a: any) => {
                                                            const key = a.sector || a.id;
                                                            sectorTotals.set(key, (sectorTotals.get(key) || 0) + 1);
                                                        });

                                                        return sectorAssignmentsData.map((assignment: any, idx: number) => {
                                                            const config = statusConfig[assignment.status] || statusConfig.pending;
                                                            const sectorLabel = SECTOR_OPTIONS.find(s => s.value === assignment.sector)?.label || assignment.sector;
                                                            const roundNum = roundNums[idx];
                                                            const totalRounds = sectorTotals.get(assignment.sector || assignment.id) || 1;
                                                            const showRound = totalRounds > 1;
                                                            const isRejectedRound = assignment.status === 'rejected';

                                                            return (
                                                                <div key={assignment.id} className={`bg-white rounded-xl border p-4 shadow-sm transition-shadow ${isRejectedRound ? 'border-red-100 opacity-70' : 'border-gray-100 hover:shadow-md'
                                                                    }`}>
                                                                    {/* Rejected round indicator */}
                                                                    {isRejectedRound && (
                                                                        <div className="text-[10px] font-bold text-red-500 uppercase tracking-wider mb-2">
                                                                            ❌ Ronda {roundNum} — Rechazado por Calidad
                                                                        </div>
                                                                    )}
                                                                    <div className="flex items-center justify-between mb-2">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className={`text-sm px-2 py-0.5 rounded-lg ${config.bg} ${config.color} font-bold`}>
                                                                                {config.icon} {sectorLabel}
                                                                                {showRound && !isRejectedRound && <span className="ml-1 text-[10px] opacity-70">(Ronda {roundNum})</span>}
                                                                            </span>
                                                                        </div>
                                                                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${config.bg} ${config.color}`}>
                                                                            {config.label}
                                                                        </span>
                                                                    </div>

                                                                    <div className="text-xs text-gray-500 space-y-1">
                                                                        <p className="flex items-center gap-1.5">
                                                                            <Phone className="w-3 h-3" />
                                                                            {assignment.assigned_phone || 'Sin teléfono'}
                                                                        </p>
                                                                        <p className="flex items-center gap-1.5">
                                                                            <Clock className="w-3 h-3" />
                                                                            Asignado: {new Date(assignment.created_at).toLocaleString('es-AR')}
                                                                        </p>
                                                                    </div>

                                                                    {/* Show resolution data if available */}
                                                                    {(assignment.status === 'resolved' || assignment.status === 'quality_validation') && assignment.immediate_action && (
                                                                        <div className="mt-3 p-3 bg-green-50 rounded-lg border border-green-100 text-xs text-gray-700">
                                                                            <p className="font-bold text-green-700 mb-1">● Acción Inmediata:</p>
                                                                            <p>{assignment.immediate_action}</p>
                                                                        </div>
                                                                    )}

                                                                    {assignment.status === 'partial' && assignment.notes && (
                                                                        <div className="mt-3 p-3 bg-orange-50 rounded-lg border border-orange-100 text-xs text-gray-700">
                                                                            <p className="font-bold text-orange-700 mb-1">Motivo (Parcial):</p>
                                                                            <p>{assignment.notes}</p>
                                                                        </div>
                                                                    )}

                                                                    {/* Rejected round: show rejection reason AND preserved resolution data */}
                                                                    {isRejectedRound && (
                                                                        <div className="mt-3 space-y-2">
                                                                            {assignment.notes && (
                                                                                <div className="p-3 bg-red-50 rounded-lg border border-red-100 text-xs text-gray-700">
                                                                                    <p className="font-bold text-red-700 mb-1">Motivo del Rechazo:</p>
                                                                                    <p className="text-red-600">{assignment.notes}</p>
                                                                                </div>
                                                                            )}
                                                                            {assignment.immediate_action && (
                                                                                <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-100 text-xs text-gray-500">
                                                                                    <p className="font-bold text-gray-600 mb-0.5">Acción que fue rechazada:</p>
                                                                                    <p className="line-through">{assignment.immediate_action}</p>
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    )}

                                                                    {/* Reminder Button — only for pending assignments, visible to admins */}
                                                                    {isAdmin && assignment.status === 'pending' && assignment.assigned_phone && (
                                                                        <button
                                                                            onClick={() => handleSendReminder(assignment)}
                                                                            disabled={sendingReminderId === assignment.id}
                                                                            className="mt-3 w-full py-2 px-3 bg-amber-50 border border-amber-200 text-amber-700 font-bold text-xs rounded-lg hover:bg-amber-100 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                                                                        >
                                                                            {sendingReminderId === assignment.id ? (
                                                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                            ) : (
                                                                                <Bell className="w-3.5 h-3.5" />
                                                                            )}
                                                                            Enviar Recordatorio
                                                                        </button>
                                                                    )}

                                                                    {/* Responder desde acá — for sector responsables (or admins) */}
                                                                    {assignment.status === 'pending' && (sectors?.includes(assignment.sector) || isAdmin) && (
                                                                        <div className="mt-2.5 flex flex-col gap-2">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    if (inlineAssignmentTarget?.id === assignment.id && showInlineResolution) {
                                                                                        setShowInlineResolution(false);
                                                                                        setInlineAssignmentTarget(null);
                                                                                    } else {
                                                                                        setInlineAssignmentTarget(assignment);
                                                                                        setShowInlineResolution(true);
                                                                                    }
                                                                                }}
                                                                                className="w-full py-2.5 px-3 bg-sanatorio-primary text-white font-bold text-xs rounded-lg hover:opacity-90 transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                                                                            >
                                                                                <Edit2 className="w-3.5 h-3.5" />
                                                                                {inlineAssignmentTarget?.id === assignment.id && showInlineResolution
                                                                                    ? 'Ocultar Formulario de Respuesta'
                                                                                    : `Responder desde acá (${sectorLabel})`}
                                                                            </button>

                                                                            {inlineAssignmentTarget?.id === assignment.id && showInlineResolution && (
                                                                                <div className="mt-2 pt-3 border-t border-slate-200">
                                                                                    <ResolutionForm
                                                                                        reportData={buildInlineResolutionReportData(selectedReport, assignment)}
                                                                                        onSubmit={(fd) => handleInlineResolutionSubmit(fd, assignment)}
                                                                                        onReject={() => {
                                                                                            setInlineAssignmentTarget(assignment);
                                                                                            setShowInlineRejectModal(true);
                                                                                        }}
                                                                                    />
                                                                                </div>
                                                                            )}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        });
                                                    })()}
                                                </div>
                                            )}

                                            {/* Admin Actions */}
                                            {isAdmin && (
                                                <div className="space-y-3 pt-3 border-t border-gray-100">
                                                    {/* Re-derive */}
                                                    <button
                                                        onClick={() => setShowReferralModal(true)}
                                                        className="w-full py-2.5 px-4 bg-white border border-gray-200 text-gray-700 font-bold text-sm rounded-xl hover:bg-gray-50 transition-all flex items-center justify-center gap-2"
                                                    >
                                                        <Send className="w-4 h-4" />
                                                        Agregar más sectores
                                                    </button>

                                                    {/* Approve with partial */}
                                                    {pendingCount === 0 && (resolvedCount > 0 || partialCount > 0) && (
                                                        <button
                                                            onClick={() => setShowQualityApproveModal(true)}
                                                            className="w-full py-3 bg-purple-600 text-white rounded-xl font-bold text-sm hover:bg-purple-700 shadow-lg shadow-purple-500/20 flex items-center justify-center gap-2"
                                                        >
                                                            <CheckCircle className="w-4 h-4" />
                                                            {partialCount > 0 ? 'Aprobar con Solución Parcial' : 'Aprobar y Cerrar'}
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()
                                    : selectedReport.status === 'assignment_rejected' ? (
                                        // VISTA ASIGNACIÓN RECHAZADA POR SECTOR
                                        <div className="bg-orange-50 border border-orange-200 rounded-xl p-6 text-center">
                                            <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                                <XCircle className="w-6 h-6 text-orange-500" />
                                            </div>
                                            <h4 className="font-bold text-orange-900">Asignación Rechazada</h4>
                                            <p className="text-sm text-orange-700 mt-1 mb-4">
                                                El sector indicó que este caso no le corresponde.
                                            </p>
                                            
                                            {/* Show all rejection reasons (historical rounds) */}
                                            {(() => {
                                                // Filter assignments rejected by sector (not by quality validation)
                                                const sectorRejections = sectorAssignmentsData.filter(
                                                    a => a.status === 'rejected' && 
                                                    !(a.notes || '').includes('RECHAZO POR CALIDAD') && 
                                                    !(a.notes || '').includes('RECHAZADO POR CALIDAD')
                                                );

                                                if (sectorRejections.length > 0) {
                                                    return (
                                                        <div className="space-y-3 mb-4 text-left">
                                                            <p className="text-xs font-bold text-orange-850 uppercase tracking-wider mb-1">
                                                                Motivos de Rechazo ({sectorRejections.length}):
                                                            </p>
                                                            {sectorRejections.map((assignment: any) => {
                                                                const sectorLabel = SECTOR_OPTIONS.find(s => s.value === assignment.sector)?.label || assignment.sector;
                                                                return (
                                                                    <div key={assignment.id} className="bg-white rounded-lg p-3 border border-orange-100 shadow-sm">
                                                                        <div className="flex justify-between items-center mb-1">
                                                                            <span className="text-xs font-bold text-orange-755">
                                                                                ❌ {sectorLabel}
                                                                            </span>
                                                                            {assignment.resolved_at && (
                                                                                <span className="text-[10px] text-gray-400 font-mono">
                                                                                    {new Date(assignment.resolved_at).toLocaleString('es-AR')}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        <p className="text-sm text-gray-700 whitespace-pre-wrap">
                                                                            {assignment.notes || 'Sin motivo especificado'}
                                                                        </p>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    );
                                                }

                                                // Fallback to notes parsing if no structured assignments exist (legacy)
                                                const parsedNotes = selectedReport.notes ? (() => {
                                                    const rejections: { timestamp?: string; reason: string }[] = [];
                                                    const regex = /\[([^\]]+)\]\s*🔴\s*RECHAZO DE ASIGNACIÓN:\s*([\s\S]+?)(?=\n\n\[|$)/g;
                                                    let match;
                                                    while ((match = regex.exec(selectedReport.notes)) !== null) {
                                                        rejections.push({
                                                            timestamp: match[1].trim(),
                                                            reason: match[2].trim()
                                                        });
                                                    }
                                                    return rejections;
                                                })() : [];

                                                if (parsedNotes.length > 0) {
                                                    return (
                                                        <div className="space-y-3 mb-4 text-left">
                                                            <p className="text-xs font-bold text-orange-855 uppercase tracking-wider mb-1">
                                                                Motivos de Rechazo ({parsedNotes.length}):
                                                            </p>
                                                            {parsedNotes.map((rej, idx) => (
                                                                <div key={idx} className="bg-white rounded-lg p-3 border border-orange-100 shadow-sm">
                                                                    <div className="flex justify-between items-center mb-1">
                                                                        <span className="text-xs font-bold text-orange-700">
                                                                            ❌ Rechazo #{idx + 1}
                                                                        </span>
                                                                        {rej.timestamp && (
                                                                            <span className="text-[10px] text-gray-400 font-mono">
                                                                                {rej.timestamp}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    <p className="text-sm text-gray-700 whitespace-pre-wrap">
                                                                        {rej.reason}
                                                                    </p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    );
                                                }

                                                // Second fallback: match single rejection in notes if regex fails or format differs
                                                const singleMatch = selectedReport.notes ? selectedReport.notes.match(/RECHAZO DE ASIGNACIÓN:\s*([\s\S]+?)(?=\n\n\[|$)/) : null;
                                                if (singleMatch) {
                                                    return (
                                                        <div className="bg-white rounded-lg p-3 border border-orange-100 mb-4 text-left shadow-sm">
                                                            <p className="text-xs font-bold text-orange-855 uppercase tracking-wider mb-1">Motivo:</p>
                                                            <p className="text-sm text-gray-700 whitespace-pre-wrap">{singleMatch[1].trim()}</p>
                                                        </div>
                                                    );
                                                }

                                                return null;
                                            })()}

                                            {/* Responsable Info */}
                                            {selectedReport.assigned_to && (
                                                <div className="flex items-center gap-3 p-3 bg-white rounded-xl border border-orange-100 mb-4 text-left shadow-sm">
                                                    <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600">
                                                        <UserCog className="w-4 h-4" />
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-gray-400 font-bold uppercase">Asignado a</p>
                                                        <p className="text-sm font-bold text-gray-700">{selectedReport.assigned_to}</p>
                                                    </div>
                                                </div>
                                            )}

                                            {isAdmin ? (
                                                <div className="space-y-2">
                                                    <button
                                                        onClick={() => setShowReferralModal(true)}
                                                        className="w-full py-2.5 px-4 bg-sanatorio-primary text-white font-bold text-sm rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-sm"
                                                    >
                                                        <Send className="w-4 h-4" />
                                                        Reenviar a otro sector
                                                    </button>
                                                    <button
                                                        onClick={() => setShowReplyModal(true)}
                                                        className="w-full py-2.5 px-4 bg-orange-500 text-white font-bold text-sm rounded-xl hover:bg-orange-600 transition-all flex items-center justify-center gap-2 shadow-sm"
                                                    >
                                                        <Reply className="w-4 h-4" />
                                                        Responder al Sector
                                                    </button>
                                                    
                                                    <div className="text-center py-2 border-t border-orange-100/50 mt-4">
                                                        <button
                                                            onClick={handleDiscardClick}
                                                            className="text-gray-400 hover:text-gray-600 text-xs font-bold transition-colors flex items-center justify-center gap-1 mx-auto"
                                                        >
                                                            <Archive className="w-3 h-3" /> Descartar Caso
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-center">
                                                    <p className="text-sm text-blue-700 font-medium">👀 Solo lectura — la gestión de este caso está a cargo del equipo de Calidad.</p>
                                                </div>
                                            )}
                                        </div>
                                    ) : selectedReport.status === 'pending_resolution' ? (() => {
                                        // Check if all sector assignments are rejected
                                        const allAssignmentsRejected = sectorAssignmentsData.length > 0 &&
                                            sectorAssignmentsData.every(a => a.status === 'rejected');

                                        if (allAssignmentsRejected) {
                                            // Show rejection panel instead
                                            const lastRejected = sectorAssignmentsData
                                                .filter(a => a.status === 'rejected')
                                                .sort((a, b) => new Date(b.resolved_at || 0).getTime() - new Date(a.resolved_at || 0).getTime())[0];

                                            return (
                                                <div className="bg-orange-50 border border-orange-200 rounded-xl p-6 text-center">
                                                    <div className="w-12 h-12 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                                        <XCircle className="w-6 h-6 text-orange-500" />
                                                    </div>
                                                    <h4 className="font-bold text-orange-900">Asignación Rechazada</h4>
                                                    <p className="text-sm text-orange-700 mt-1 mb-2">
                                                        El sector indicó que este caso no le corresponde.
                                                    </p>
                                                    {lastRejected?.notes && (
                                                        <div className="bg-white rounded-lg p-3 border border-orange-100 mb-4 text-left">
                                                            <p className="text-xs font-bold text-orange-800 uppercase tracking-wider mb-1">Motivo:</p>
                                                            <p className="text-sm text-gray-700">{lastRejected.notes}</p>
                                                        </div>
                                                    )}
                                                    {isAdmin && (
                                                        <div className="space-y-2">
                                                            <button
                                                                onClick={() => setShowReferralModal(true)}
                                                                className="w-full py-2.5 px-4 bg-blue-600 text-white font-bold text-sm rounded-xl hover:bg-blue-700 transition-all flex items-center justify-center gap-2"
                                                            >
                                                                <Send className="w-4 h-4" />
                                                                Reenviar a otro sector
                                                            </button>
                                                            <button
                                                                onClick={() => setShowReplyModal(true)}
                                                                className="w-full py-2.5 px-4 bg-orange-500 text-white font-bold text-sm rounded-xl hover:bg-orange-600 transition-all flex items-center justify-center gap-2"
                                                            >
                                                                <Reply className="w-4 h-4" />
                                                                Responder al Sector
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        }

                                        const activeAssignmentForSector =
                                            sectorAssignmentsData.find(a => a.status === 'pending' && sectors?.includes(a.sector)) ||
                                            sectorAssignmentsData.find(a => a.status !== 'rejected' && sectors?.includes(a.sector)) ||
                                            sectorAssignmentsData.find(a => a.status === 'pending') ||
                                            null;

                                        const isUserResponsibleForThisCase = Boolean(
                                            (selectedReport.sector && sectors?.includes(selectedReport.sector)) ||
                                            sectorAssignmentsData.some(a => a.status === 'pending' && sectors?.includes(a.sector))
                                        );

                                        const fullScreenResolutionUrl = activeAssignmentForSector?.id
                                            ? `/resolver-caso/${selectedReport.tracking_id}/${activeAssignmentForSector.id}`
                                            : `/resolver-caso/${selectedReport.tracking_id}`;

                                        return (
                                            // VISTA ESPERANDO RESPUESTA — permite responder directamente al Responsable del sector (y Admin)
                                            <div className="space-y-4">
                                                {isUserResponsibleForThisCase || showInlineResolution ? (
                                                    <div className="space-y-3">
                                                        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                            <div>
                                                                <span className="text-[10px] font-black uppercase tracking-widest text-sanatorio-primary block">
                                                                    Gestión Directa de Sector
                                                                </span>
                                                                <h4 className="font-bold text-slate-800 text-sm">
                                                                    Responder y Resolver Caso #{selectedReport.tracking_id}
                                                                </h4>
                                                                <p className="text-xs text-slate-600 mt-0.5">
                                                                    Completá la resolución directamente desde esta ventana.
                                                                </p>
                                                            </div>
                                                            <div className="flex items-center gap-2 shrink-0">
                                                                <a
                                                                    href={fullScreenResolutionUrl}
                                                                    className="px-3 py-1.5 bg-white border border-blue-200 text-sanatorio-primary rounded-lg text-xs font-bold hover:bg-blue-50 transition-all flex items-center gap-1.5 shadow-2xs"
                                                                    title="Abrir en vista de pantalla completa"
                                                                >
                                                                    <ExternalLink className="w-3.5 h-3.5" />
                                                                    Pantalla completa
                                                                </a>
                                                                {!isUserResponsibleForThisCase && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setShowInlineResolution(false)}
                                                                        className="px-2.5 py-1.5 bg-white border border-slate-200 text-slate-500 rounded-lg text-xs font-bold hover:bg-slate-100"
                                                                    >
                                                                        Ocultar
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>

                                                        {isAdmin && (
                                                            <div className="flex justify-end">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setShowReferralModal(true)}
                                                                    className="text-xs font-bold text-sanatorio-primary hover:underline flex items-center gap-1"
                                                                >
                                                                    <Send className="w-3 h-3" /> Reenviar / Derivar a otro sector
                                                                </button>
                                                            </div>
                                                        )}

                                                        <ResolutionForm
                                                            reportData={buildInlineResolutionReportData(selectedReport, activeAssignmentForSector)}
                                                            onSubmit={(fd) => handleInlineResolutionSubmit(fd, activeAssignmentForSector)}
                                                            onReject={() => {
                                                                setInlineAssignmentTarget(activeAssignmentForSector);
                                                                setShowInlineRejectModal(true);
                                                            }}
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="bg-blue-50 border border-blue-100 rounded-xl p-6 text-center space-y-3">
                                                        <Loader2 className="w-10 h-10 text-blue-500 animate-spin mx-auto mb-1" />
                                                        <h4 className="font-bold text-blue-900">Esperando Resolución</h4>
                                                        <p className="text-sm text-blue-700">
                                                            La solicitud ha sido enviada al responsable del sector. <br />
                                                            El sistema notificará cuando se registre la respuesta.
                                                        </p>
                                                        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => setShowInlineResolution(true)}
                                                                className="w-full sm:w-auto px-4 py-2.5 bg-sanatorio-primary text-white font-bold text-xs rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                                                            >
                                                                <Edit2 className="w-3.5 h-3.5" />
                                                                Responder / Resolver desde acá
                                                            </button>
                                                            {isAdmin && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setShowReferralModal(true)}
                                                                    className="w-full sm:w-auto px-4 py-2.5 bg-white border border-blue-200 text-blue-700 font-bold text-xs rounded-xl hover:bg-blue-100/60 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                                                                >
                                                                    <Send className="w-3.5 h-3.5" />
                                                                    Reenviar Solicitud
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Historial de Soluciones Rechazadas (resolution_history) */}
                                                {selectedReport.resolution_history && selectedReport.resolution_history.length > 0 && (
                                                    <div className="bg-red-50 rounded-2xl p-5 border border-red-100">
                                                        <h4 className="text-sm font-bold text-red-800 flex items-center gap-2 mb-3">
                                                            <AlertTriangle className="w-4 h-4" />
                                                            Historial de Soluciones Rechazadas ({selectedReport.resolution_history.length})
                                                        </h4>
                                                        <div className="space-y-3">
                                                            {selectedReport.resolution_history.map((entry: any, index: number) => (
                                                                <div key={index} className="bg-white rounded-xl p-4 border border-red-100 shadow-sm relative overflow-hidden">
                                                                    <div className="absolute top-0 left-0 w-1 h-full bg-red-200"></div>

                                                                    <div className="flex justify-between items-start mb-2">
                                                                        <div>
                                                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                                                                                Rechazado el {new Date(entry.rejected_at).toLocaleString('es-AR')}
                                                                            </span>
                                                                            <p className="text-xs font-bold text-red-600 mt-1">
                                                                                Motivo: "{entry.reject_reason}"
                                                                            </p>
                                                                        </div>
                                                                        <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-[10px] font-bold rounded-full shrink-0">
                                                                            Intento #{index + 1}
                                                                        </span>
                                                                    </div>

                                                                    <div className="space-y-2 text-xs text-gray-600 bg-gray-50 p-3 rounded-lg border border-gray-100">
                                                                        {entry.previous_data?.immediate_action && (
                                                                            <div>
                                                                                <span className="font-bold text-blue-700 block mb-0.5">Acción Inmediata Propuesta:</span>
                                                                                <span className="line-through text-gray-400">{entry.previous_data.immediate_action}</span>
                                                                            </div>
                                                                        )}
                                                                        {entry.previous_data?.resolution_notes && (
                                                                            <div>
                                                                                <span className="font-bold text-gray-700 block mb-0.5">Notas de Resolución:</span>
                                                                                <span className="line-through text-gray-400">{entry.previous_data.resolution_notes}</span>
                                                                            </div>
                                                                        )}
                                                                        {entry.previous_data?.root_cause && (
                                                                            <div>
                                                                                <span className="font-bold text-amber-700 block mb-0.5">Causa Raíz (RCA):</span>
                                                                                <span className="line-through text-gray-400">{entry.previous_data.root_cause}</span>
                                                                            </div>
                                                                        )}
                                                                        {entry.previous_data?.corrective_plan && (
                                                                            <div>
                                                                                <span className="font-bold text-green-700 block mb-0.5">Plan de Acción:</span>
                                                                                <span className="line-through text-gray-400">{entry.previous_data.corrective_plan}</span>
                                                                            </div>
                                                                        )}
                                                                        {entry.previous_data?.resolution_evidence_urls && entry.previous_data.resolution_evidence_urls.length > 0 && (
                                                                            <div>
                                                                                <span className="font-bold text-gray-600 block mb-1">Evidencia Adjunta:</span>
                                                                                <div className="flex gap-2 overflow-x-auto pb-1">
                                                                                    {entry.previous_data.resolution_evidence_urls.map((url: string, i: number) => (
                                                                                        <button
                                                                                            key={i}
                                                                                            type="button"
                                                                                            onClick={() => openViewer(entry.previous_data.resolution_evidence_urls, i, 'Evidencia Adjunta (Histórico)')}
                                                                                            title="Ampliar y descargar foto"
                                                                                            className="w-12 h-12 rounded-lg bg-gray-100 bg-cover bg-center border border-gray-200 flex-shrink-0 hover:ring-2 ring-red-400 transition-all cursor-zoom-in opacity-60 hover:opacity-100"
                                                                                            style={{ backgroundImage: `url(${url})` }}
                                                                                        />
                                                                                    ))}
                                                                                </div>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Sector Assignments that were rejected */}
                                                {sectorAssignmentsData.filter(a => a.status === 'rejected').length > 0 && (
                                                    <div className="bg-orange-50 rounded-2xl p-5 border border-orange-100">
                                                        <h4 className="text-sm font-bold text-orange-800 flex items-center gap-2 mb-3">
                                                            <XCircle className="w-4 h-4" />
                                                            Rondas Rechazadas por Calidad
                                                        </h4>
                                                        <div className="space-y-2">
                                                            {sectorAssignmentsData
                                                                .filter(a => a.status === 'rejected')
                                                                .map((assignment: any, idx: number) => {
                                                                    const sectorLabel = SECTOR_OPTIONS.find(s => s.value === assignment.sector)?.label || assignment.sector;
                                                                    return (
                                                                        <div key={assignment.id} className="bg-white rounded-xl p-3 border border-orange-100 shadow-sm">
                                                                            <div className="flex items-center justify-between mb-1.5">
                                                                                <span className="text-xs font-bold text-orange-700">
                                                                                    ❌ {sectorLabel} — Ronda {idx + 1}
                                                                                </span>
                                                                                {assignment.resolved_at && (
                                                                                    <span className="text-[10px] text-gray-400 font-mono">
                                                                                        {new Date(assignment.resolved_at).toLocaleString('es-AR')}
                                                                                    </span>
                                                                                )}
                                                                            </div>
                                                                            {assignment.notes && (
                                                                                <p className="text-xs text-red-600 bg-red-50 p-2 rounded-lg border border-red-100">
                                                                                    <span className="font-bold">Motivo:</span> {assignment.notes}
                                                                                </p>
                                                                            )}
                                                                            {assignment.immediate_action && (
                                                                                <p className="text-xs text-gray-400 line-through mt-1">
                                                                                    Acción rechazada: {assignment.immediate_action}
                                                                                </p>
                                                                            )}
                                                                        </div>
                                                                    );
                                                                })}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()
                                        : selectedReport.status === 'quality_validation' ? (() => {
                                            // VISTA VALIDACIÓN CALIDAD — con soporte multi-sector (hooks are at top-level)
                                            const isMultiSectorReport = sectorAssignmentsData.length > 0;
                                            // Filter out rejected (historical) assignments for progress counting
                                            const activeAssignments = sectorAssignmentsData.filter(a => a.status !== 'rejected');
                                            const resolvedAssignments = sectorAssignmentsData.filter(a => a.status === 'resolved' || a.status === 'quality_validation');
                                            // Count pending assignments that have legacy response data (submitted to reports table)
                                            const legacyRespondedCount = sectorAssignmentsData.filter(a =>
                                                a.status === 'pending'
                                                && selectedReport.status === 'quality_validation'
                                                && !!(selectedReport.resolution_notes || selectedReport.immediate_action)
                                            ).length;
                                            const effectiveRespondedCount = resolvedAssignments.length + legacyRespondedCount;
                                            const pendingAssignments = sectorAssignmentsData.filter(a => a.status === 'pending');
                                            const truePendingCount = pendingAssignments.length - legacyRespondedCount;
                                            const allSectorsComplete = activeAssignments.length > 0 && truePendingCount <= 0;

                                            const statusConfig: Record<string, { label: string; color: string; bg: string; icon: string }> = {
                                                pending: { label: 'Pendiente', color: 'text-yellow-700', bg: 'bg-yellow-100', icon: '⏳' },
                                                resolved: { label: 'Resuelto', color: 'text-green-700', bg: 'bg-green-100', icon: '✅' },
                                                quality_validation: { label: 'En Revisión', color: 'text-purple-700', bg: 'bg-purple-100', icon: '🔍' },
                                                partial: { label: 'Parcial', color: 'text-orange-700', bg: 'bg-orange-100', icon: '⚠️' },
                                                rejected: { label: 'Rechazado', color: 'text-red-700', bg: 'bg-red-100', icon: '❌' },
                                            };

                                            return (
                                                <div className="bg-purple-50 p-6 rounded-2xl shadow-sm border border-purple-100 flex flex-col h-full overflow-hidden">
                                                    <div className="flex items-center gap-3 mb-4 flex-shrink-0">
                                                        <div className="w-10 h-10 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center">
                                                            <BrainCircuit className="w-6 h-6" />
                                                        </div>
                                                        <div className="flex-1">
                                                            <h4 className="font-bold text-gray-900">Validación de Calidad</h4>
                                                            <p className="text-xs text-purple-600">
                                                                {isMultiSectorReport
                                                                    ? `${effectiveRespondedCount}/${activeAssignments.length} sectores respondieron`
                                                                    : 'Revisión requerida para cierre'}
                                                            </p>
                                                        </div>
                                                        <button
                                                            onClick={() => generateValidationPDF(selectedReport, sectorAssignmentsData, SECTOR_OPTIONS, responsables, { includeAiSummary: !hideAiSummaryInPdf })}
                                                            className="w-9 h-9 rounded-lg bg-white border border-purple-200 text-purple-600 flex items-center justify-center hover:bg-purple-100 hover:border-purple-300 transition-all active:scale-95 shadow-sm"
                                                            title="Descargar PDF"
                                                        >
                                                            <Download className="w-4 h-4" />
                                                        </button>
                                                    </div>

                                                    {/* Multi-sector progress indicator */}
                                                    {isMultiSectorReport && !loadingAssignments && (
                                                        <div className="mb-4 flex-shrink-0">
                                                            <div className="flex justify-between items-center mb-1.5">
                                                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Progreso de Sectores</span>
                                                                <span className="text-[10px] font-bold text-purple-700">
                                                                    {effectiveRespondedCount}/{activeAssignments.length}
                                                                </span>
                                                            </div>
                                                            <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-gray-100">
                                                                <div
                                                                    className="h-full bg-gradient-to-r from-purple-500 to-indigo-500 rounded-full transition-all duration-500"
                                                                    style={{ width: `${activeAssignments.length > 0 ? Math.round((effectiveRespondedCount / activeAssignments.length) * 100) : 0}%` }}
                                                                />
                                                            </div>
                                                            {!allSectorsComplete && truePendingCount > 0 && (
                                                                <div className="mt-2 p-2 bg-amber-50 rounded-lg border border-amber-100">
                                                                    <p className="text-[10px] text-amber-700 font-bold flex items-center gap-1">
                                                                        <AlertTriangle className="w-3 h-3" />
                                                                        {truePendingCount} sector{truePendingCount !== 1 ? 'es' : ''} aún no respondió
                                                                    </p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}

                                                    <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar space-y-4 mb-6">
                                                        {loadingAssignments ? (
                                                            <div className="flex items-center justify-center p-6 text-gray-400">
                                                                <Loader2 className="w-5 h-5 animate-spin mr-2" /> Cargando...
                                                            </div>
                                                        ) : isMultiSectorReport ? (() => {
                                                            /* ========== MULTI-SECTOR VIEW WITH ROUNDS ========== */
                                                            // Calculate round numbers: group by sector, sorted by created_at
                                                            const sectorRoundMap = new Map<string, number>();
                                                            const assignmentRoundNumbers = sectorAssignmentsData.map((a: any) => {
                                                                const key = a.sector || a.id;
                                                                const currentRound = (sectorRoundMap.get(key) || 0) + 1;
                                                                sectorRoundMap.set(key, currentRound);
                                                                return currentRound;
                                                            });
                                                            // Total rounds per sector
                                                            const sectorTotalRounds = new Map<string, number>();
                                                            sectorAssignmentsData.forEach((a: any) => {
                                                                const key = a.sector || a.id;
                                                                sectorTotalRounds.set(key, (sectorTotalRounds.get(key) || 0) + 1);
                                                            });

                                                            return (
                                                                <div className="space-y-3">
                                                                    {sectorAssignmentsData.map((assignment: any, idx: number) => {
                                                                        const config = statusConfig[assignment.status] || statusConfig.pending;
                                                                        const sectorLabel = SECTOR_OPTIONS.find(s => s.value === assignment.sector)?.label || assignment.sector;
                                                                        const isExpanded = expandedSector === assignment.id;
                                                                        // Check if this PENDING assignment has a response stored at report level (legacy flow)
                                                                        const hasLegacyResponse = assignment.status === 'pending'
                                                                            && selectedReport.status === 'quality_validation'
                                                                            && !!(selectedReport.resolution_notes || selectedReport.immediate_action);
                                                                        const hasResponse = assignment.status === 'resolved' || assignment.status === 'quality_validation' || hasLegacyResponse;
                                                                        const isRejectedRound = assignment.status === 'rejected';
                                                                        const roundNumber = assignmentRoundNumbers[idx];
                                                                        const totalRounds = sectorTotalRounds.get(assignment.sector || assignment.id) || 1;
                                                                        const showRoundBadge = totalRounds > 1;

                                                                        return (
                                                                            <div
                                                                                key={assignment.id}
                                                                                className={`bg-white rounded-xl border shadow-sm transition-all ${isRejectedRound
                                                                                    ? 'border-red-200 opacity-80'
                                                                                    : hasResponse
                                                                                        ? 'border-green-200 hover:shadow-md'
                                                                                        : 'border-gray-100 opacity-75'
                                                                                    }`}
                                                                            >
                                                                                {/* Round indicator bar for rejected rounds */}
                                                                                {isRejectedRound && (
                                                                                    <div className="bg-red-50 px-4 py-1.5 rounded-t-xl border-b border-red-100 flex items-center justify-between">
                                                                                        <span className="text-[10px] font-bold text-red-500 uppercase tracking-wider">
                                                                                            ❌ Ronda {roundNumber} — Rechazado por Calidad
                                                                                        </span>
                                                                                    </div>
                                                                                )}
                                                                                {/* Sector Header — clickable */}
                                                                                <button
                                                                                    onClick={() => setExpandedSector(isExpanded ? null : assignment.id)}
                                                                                    className="w-full flex items-center justify-between p-4 text-left cursor-pointer"
                                                                                >
                                                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                                                        <span className={`text-sm px-2.5 py-1 rounded-lg ${config.bg} ${config.color} font-bold shrink-0`}>
                                                                                            {config.icon}
                                                                                        </span>
                                                                                        <div className="min-w-0">
                                                                                            <p className={`text-sm font-bold truncate ${isRejectedRound ? 'text-gray-400 line-through' : 'text-gray-800'}`}>
                                                                                                {sectorLabel}
                                                                                                {showRoundBadge && <span className="ml-1.5 text-[10px] font-bold text-gray-400 no-underline">(Ronda {roundNumber})</span>}
                                                                                            </p>
                                                                                            <p className="text-[10px] text-gray-400 font-medium">
                                                                                                {assignment.assigned_phone || 'Sin teléfono'}
                                                                                                {assignment.resolved_at && ` · ${new Date(assignment.resolved_at).toLocaleString('es-AR')}`}
                                                                                            </p>
                                                                                        </div>
                                                                                    </div>
                                                                                    <div className="flex items-center gap-2 shrink-0">
                                                                                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${config.bg} ${config.color}`}>
                                                                                            {config.label}
                                                                                        </span>
                                                                                        <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                                                                    </div>
                                                                                </button>

                                                                                {/* Expanded Content */}
                                                                                {isExpanded && hasResponse && (() => {
                                                                                    // Fallback: if assignment doesn't have resolution data,
                                                                                    // use selectedReport data (happens after quality_return re-submission)
                                                                                    const effectiveAction = assignment.immediate_action || selectedReport.resolution_notes;
                                                                                    const effectiveRootCause = assignment.root_cause || selectedReport.root_cause;
                                                                                    const effectivePlan = assignment.corrective_plan || selectedReport.corrective_plan;
                                                                                    const effectiveImplDate = assignment.implementation_date || selectedReport.implementation_date;
                                                                                    const effectiveEvidence = (assignment.resolution_evidence_urls && assignment.resolution_evidence_urls.length > 0)
                                                                                        ? assignment.resolution_evidence_urls
                                                                                        : selectedReport.resolution_evidence_urls;
                                                                                    const effectiveNotes = assignment.resolution_notes;

                                                                                    return (
                                                                                        <div className="px-4 pb-4 space-y-3 border-t border-gray-50 pt-3 animate-in fade-in duration-200">
                                                                                            {/* Acción Inmediata */}
                                                                                            {effectiveAction && (
                                                                                                <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                                                                                                    <h6 className="text-[10px] font-bold text-blue-600 uppercase mb-1 flex items-center gap-1">
                                                                                                        <span className="w-1 h-1 rounded-full bg-blue-500"></span>
                                                                                                        Acción Inmediata
                                                                                                    </h6>
                                                                                                    <p className="text-xs text-gray-700 leading-relaxed">{effectiveAction}</p>
                                                                                                </div>
                                                                                            )}

                                                                                            {/* Causa Raíz */}
                                                                                            {effectiveRootCause && (
                                                                                                <div className="bg-amber-50 p-3 rounded-lg border border-amber-100">
                                                                                                    <h6 className="text-[10px] font-bold text-amber-700 uppercase mb-1 flex items-center gap-1">
                                                                                                        <BrainCircuit className="w-3 h-3" />
                                                                                                        Causa Raíz
                                                                                                    </h6>
                                                                                                    <p className="text-xs text-gray-700 leading-relaxed">{effectiveRootCause}</p>
                                                                                                </div>
                                                                                            )}

                                                                                            {/* Plan de Acción */}
                                                                                            {effectivePlan && (
                                                                                                <div className="bg-green-50 p-3 rounded-lg border border-green-100">
                                                                                                    <h6 className="text-[10px] font-bold text-green-700 uppercase mb-1 flex items-center gap-1">
                                                                                                        <CheckCircle className="w-3 h-3" />
                                                                                                        Plan de Acción
                                                                                                    </h6>
                                                                                                    <p className="text-xs text-gray-700 leading-relaxed">{effectivePlan}</p>
                                                                                                    {effectiveImplDate && (
                                                                                                        <div className="flex items-center gap-1 text-[10px] font-bold text-green-600 mt-2">
                                                                                                            <Clock className="w-3 h-3" />
                                                                                                            Implementación: {new Date(effectiveImplDate).toLocaleDateString()}
                                                                                                        </div>
                                                                                                    )}
                                                                                                </div>
                                                                                            )}

                                                                                            {/* Evidencia */}
                                                                                            {effectiveEvidence && effectiveEvidence.length > 0 && (
                                                                                                <div>
                                                                                                    <h6 className="text-[10px] font-bold text-gray-500 uppercase mb-2 flex items-center gap-1">
                                                                                                        <Camera className="w-3 h-3" />
                                                                                                        Evidencia ({effectiveEvidence.length})
                                                                                                    </h6>
                                                                                                    <div className="flex gap-2 overflow-x-auto pb-1">
                                                                                                        {effectiveEvidence.map((url: string, i: number) => (
                                                                                                            <button
                                                                                                                key={i}
                                                                                                                type="button"
                                                                                                                onClick={() => openViewer(effectiveEvidence, i, `Evidencia del Sector ${selectedReport.tracking_id || ''}`)}
                                                                                                                title="Ampliar y descargar foto"
                                                                                                                className="w-14 h-14 rounded-lg bg-gray-100 bg-cover bg-center border border-gray-200 flex-shrink-0 hover:ring-2 ring-purple-500 transition-all cursor-zoom-in"
                                                                                                                style={{ backgroundImage: `url(${url})` }}
                                                                                                            />
                                                                                                        ))}
                                                                                                    </div>
                                                                                                </div>
                                                                                            )}

                                                                                            {/* Notas adicionales */}
                                                                                            {effectiveNotes && (
                                                                                                <div className="bg-gray-50 p-3 rounded-lg border border-gray-100">
                                                                                                    <h6 className="text-[10px] font-bold text-gray-500 uppercase mb-1">Notas</h6>
                                                                                                    <p className="text-xs text-gray-600">{effectiveNotes}</p>
                                                                                                </div>
                                                                                            )}

                                                                                            {/* No data fallback */}
                                                                                            {!effectiveAction && !effectiveRootCause && !effectivePlan && (
                                                                                                <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 text-center">
                                                                                                    <p className="text-xs text-gray-400 italic">Sin datos de resolución registrados.</p>
                                                                                                </div>
                                                                                            )}
                                                                                        </div>
                                                                                    );
                                                                                })()}

                                                                                {/* Expanded: Rejected/Partial */}
                                                                                {isExpanded && assignment.status === 'rejected' && assignment.notes && (
                                                                                    <div className="px-4 pb-4 border-t border-gray-50 pt-3">
                                                                                        <div className="bg-red-50 p-3 rounded-lg border border-red-100">
                                                                                            <h6 className="text-[10px] font-bold text-red-700 uppercase mb-1">Motivo del Rechazo</h6>
                                                                                            <p className="text-xs text-red-600">{assignment.notes}</p>
                                                                                        </div>
                                                                                    </div>
                                                                                )}

                                                                                {isExpanded && assignment.status === 'partial' && assignment.notes && (
                                                                                    <div className="px-4 pb-4 border-t border-gray-50 pt-3">
                                                                                        <div className="bg-orange-50 p-3 rounded-lg border border-orange-100">
                                                                                            <h6 className="text-[10px] font-bold text-orange-700 uppercase mb-1">Nota (Parcial)</h6>
                                                                                            <p className="text-xs text-orange-600">{assignment.notes}</p>
                                                                                        </div>
                                                                                    </div>
                                                                                )}

                                                                                {isExpanded && assignment.status === 'pending' && (() => {
                                                                                    // Check for legacy response data in the reports table
                                                                                    if (hasLegacyResponse) {
                                                                                        return (
                                                                                            <div className="px-4 pb-4 border-t border-gray-50 pt-3 space-y-3 animate-in fade-in duration-200">
                                                                                                <div className="bg-blue-50 p-2 rounded-lg border border-blue-100">
                                                                                                    <p className="text-[10px] text-blue-600 font-bold flex items-center gap-1">
                                                                                                        ℹ️ Respuesta recibida (registrada a nivel reporte)
                                                                                                    </p>
                                                                                                </div>
                                                                                                {selectedReport.resolution_notes && (
                                                                                                    <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                                                                                                        <h6 className="text-[10px] font-bold text-blue-600 uppercase mb-1 flex items-center gap-1">
                                                                                                            <span className="w-1 h-1 rounded-full bg-blue-500"></span>
                                                                                                            Acción Inmediata
                                                                                                        </h6>
                                                                                                        <p className="text-xs text-gray-700 leading-relaxed">{selectedReport.resolution_notes}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {selectedReport.root_cause && (
                                                                                                    <div className="bg-amber-50 p-3 rounded-lg border border-amber-100">
                                                                                                        <h6 className="text-[10px] font-bold text-amber-700 uppercase mb-1 flex items-center gap-1">
                                                                                                            <BrainCircuit className="w-3 h-3" />
                                                                                                            Causa Raíz
                                                                                                        </h6>
                                                                                                        <p className="text-xs text-gray-700 leading-relaxed">{selectedReport.root_cause}</p>
                                                                                                    </div>
                                                                                                )}
                                                                                                {selectedReport.corrective_plan && (
                                                                                                    <div className="bg-green-50 p-3 rounded-lg border border-green-100">
                                                                                                        <h6 className="text-[10px] font-bold text-green-700 uppercase mb-1 flex items-center gap-1">
                                                                                                            <CheckCircle className="w-3 h-3" />
                                                                                                            Plan de Acción
                                                                                                        </h6>
                                                                                                        <p className="text-xs text-gray-700 leading-relaxed">{selectedReport.corrective_plan}</p>
                                                                                                        {selectedReport.implementation_date && (
                                                                                                            <div className="flex items-center gap-1 text-[10px] font-bold text-green-600 mt-2">
                                                                                                                <Clock className="w-3 h-3" />
                                                                                                                Implementación: {new Date(selectedReport.implementation_date).toLocaleDateString()}
                                                                                                            </div>
                                                                                                        )}
                                                                                                    </div>
                                                                                                )}
                                                                                                {selectedReport.resolution_evidence_urls && selectedReport.resolution_evidence_urls.length > 0 && (
                                                                                                    <div>
                                                                                                        <h6 className="text-[10px] font-bold text-gray-500 uppercase mb-2 flex items-center gap-1">
                                                                                                            <Camera className="w-3 h-3" />
                                                                                                            Evidencia ({selectedReport.resolution_evidence_urls.length})
                                                                                                        </h6>
                                                                                                        <div className="flex gap-2 overflow-x-auto pb-1">
                                                                                                            {selectedReport.resolution_evidence_urls.map((url: string, i: number) => (
                                                                                                                <button
                                                                                                                    key={i}
                                                                                                                    type="button"
                                                                                                                    onClick={() => openViewer(selectedReport.resolution_evidence_urls, i, `Evidencia de Resolución ${selectedReport.tracking_id || ''}`)}
                                                                                                                    title="Ampliar y descargar foto"
                                                                                                                    className="w-14 h-14 rounded-lg bg-gray-100 bg-cover bg-center border border-gray-200 flex-shrink-0 hover:ring-2 ring-purple-500 transition-all cursor-zoom-in"
                                                                                                                    style={{ backgroundImage: `url(${url})` }}
                                                                                                                />
                                                                                                            ))}
                                                                                                        </div>
                                                                                                    </div>
                                                                                                )}
                                                                                            </div>
                                                                                        );
                                                                                    }

                                                                                    return (
                                                                                        <div className="px-4 pb-4 border-t border-gray-50 pt-3">
                                                                                            <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-100 text-center space-y-2">
                                                                                                <p className="text-xs text-yellow-700 font-medium">⏳ Este sector aún no ha enviado su respuesta</p>
                                                                                                {isAdmin && (
                                                                                                    <button
                                                                                                        onClick={(e) => { e.stopPropagation(); handleSendReminder(assignment); }}
                                                                                                        disabled={sendingReminderId === assignment.id}
                                                                                                        className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-green-500 hover:bg-green-600 active:scale-95 text-white text-xs font-bold rounded-lg transition-all shadow-sm shadow-green-200 disabled:opacity-50 disabled:cursor-not-allowed"
                                                                                                    >
                                                                                                        {sendingReminderId === assignment.id ? (
                                                                                                            <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Enviando...</>
                                                                                                        ) : (
                                                                                                            <><MessageSquare className="w-3.5 h-3.5" /> Reenviar mensaje</>
                                                                                                        )}
                                                                                                    </button>
                                                                                                )}
                                                                                            </div>
                                                                                        </div>
                                                                                    );
                                                                                })()}
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            );
                                                        })() : (
                                                            /* ========== SINGLE-SECTOR VIEW (original) ========== */
                                                            <>
                                                                {/* 1. Acción Inmediata */}
                                                                <div className="bg-white p-4 rounded-xl border border-purple-100 shadow-sm">
                                                                    <h5 className="text-xs font-bold text-blue-600 uppercase mb-2 flex items-center gap-2">
                                                                        <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                                                                        Acción Inmediata
                                                                    </h5>
                                                                    <p className="text-sm text-gray-700 leading-relaxed">
                                                                        {selectedReport.resolution_notes || <span className="text-gray-400 italic">Sin datos registrados.</span>}
                                                                    </p>
                                                                </div>

                                                                {/* 2. Causa Raíz */}
                                                                {selectedReport.root_cause && (
                                                                    <div className="bg-white p-4 rounded-xl border border-amber-100 shadow-sm relative overflow-hidden">
                                                                        <div className="absolute top-0 left-0 w-1 h-full bg-amber-400"></div>
                                                                        <h5 className="text-xs font-bold text-amber-700 uppercase mb-2 flex items-center gap-2">
                                                                            <BrainCircuit className="w-3 h-3" />
                                                                            Causa Raíz Identificada
                                                                        </h5>
                                                                        <p className="text-sm text-gray-700 leading-relaxed">
                                                                            {selectedReport.root_cause}
                                                                        </p>
                                                                    </div>
                                                                )}

                                                                {/* 3. Plan de Acción */}
                                                                {selectedReport.corrective_plan && (
                                                                    <div className="bg-white p-4 rounded-xl border border-green-100 shadow-sm relative overflow-hidden">
                                                                        <div className="absolute top-0 left-0 w-1 h-full bg-green-500"></div>
                                                                        <h5 className="text-xs font-bold text-green-700 uppercase mb-2 flex items-center gap-2">
                                                                            <CheckCircle className="w-3 h-3" />
                                                                            Plan de Acción
                                                                        </h5>
                                                                        <p className="text-sm text-gray-700 leading-relaxed mb-3">
                                                                            {selectedReport.corrective_plan}
                                                                        </p>
                                                                        {selectedReport.implementation_date && (
                                                                            <div className="flex items-center gap-2 text-xs font-bold text-green-600 bg-green-50 px-3 py-1.5 rounded-lg w-fit">
                                                                                <Clock className="w-3 h-3" />
                                                                                Implementación: {new Date(selectedReport.implementation_date).toLocaleDateString()}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                )}

                                                                {/* 4. Evidencia */}
                                                                {selectedReport.resolution_evidence_urls && selectedReport.resolution_evidence_urls.length > 0 && (
                                                                    <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                                                                        <h5 className="text-xs font-bold text-gray-500 uppercase mb-3 flex items-center gap-2">
                                                                            <Camera className="w-3 h-3" />
                                                                            Evidencia Adjunta
                                                                        </h5>
                                                                        <div className="grid grid-cols-3 gap-2">
                                                                            {selectedReport.resolution_evidence_urls.map((url: string, i: number) => (
                                                                                <button
                                                                                    key={i}
                                                                                    type="button"
                                                                                    onClick={() => openViewer(selectedReport.resolution_evidence_urls, i, `Evidencia Adjunta ${selectedReport.tracking_id || ''}`)}
                                                                                    title="Ampliar y descargar foto"
                                                                                    className="aspect-square rounded-lg bg-gray-100 bg-cover bg-center border border-gray-200 hover:ring-2 ring-purple-500 transition-all cursor-zoom-in"
                                                                                    style={{ backgroundImage: `url(${url})` }}
                                                                                />
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                )}

                                                                {/* Info del Responsable */}
                                                                {selectedReport.assigned_to && (
                                                                    <div className="text-right">
                                                                        <span className="text-xs font-bold text-gray-400 bg-gray-100 px-2 py-1 rounded-full">
                                                                            Responsable: {selectedReport.assigned_to}
                                                                        </span>
                                                                    </div>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>

                                                    {/* RENDERIZADO DE HISTORIAL DE RECHAZOS (SOLUCIONES INSUFICIENTES) */}
                                                    {selectedReport.resolution_history && selectedReport.resolution_history.length > 0 && (
                                                        <div className="bg-red-50 rounded-2xl p-6 border border-red-100 mt-6">
                                                            <h3 className="text-sm font-bold text-red-800 flex items-center gap-2 mb-4">
                                                                <AlertTriangle className="w-4 h-4" />
                                                                Historial de Soluciones Insuficientes
                                                            </h3>
                                                            <div className="space-y-4">
                                                                {selectedReport.resolution_history.map((entry: any, index: number) => (
                                                                    <div key={index} className="bg-white rounded-xl p-4 border border-red-100 shadow-sm relative overflow-hidden">
                                                                        <div className="absolute top-0 left-0 w-1 h-full bg-red-200"></div>

                                                                        <div className="flex justify-between items-start mb-3">
                                                                            <div>
                                                                                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                                                                                    Rechazado el {new Date(entry.rejected_at).toLocaleString()}
                                                                                </span>
                                                                                <p className="text-xs font-bold text-red-600 mt-1">
                                                                                    Motivo: "{entry.reject_reason}"
                                                                                </p>
                                                                            </div>
                                                                            <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-[10px] font-bold rounded-full">
                                                                                Intento #{index + 1}
                                                                            </span>
                                                                        </div>

                                                                        <div className="space-y-3 text-xs text-gray-600 bg-gray-50 p-3 rounded-lg border border-gray-100">
                                                                            <div>
                                                                                <span className="font-bold text-gray-700 block mb-0.5">Acción Inmediata Propuesta:</span>
                                                                                {entry.previous_data.immediate_action || '-'}
                                                                            </div>
                                                                            {entry.previous_data.root_cause && (
                                                                                <div>
                                                                                    <span className="font-bold text-gray-700 block mb-0.5">Causa Raíz (RCA):</span>
                                                                                    {entry.previous_data.root_cause}
                                                                                </div>
                                                                            )}
                                                                            <div>
                                                                                <span className="font-bold text-gray-700 block mb-0.5">Plan de Acción:</span>
                                                                                {entry.previous_data.corrective_plan || '-'}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}

                                                    {isAdmin && (
                                                        <div className="space-y-2 flex-shrink-0 pt-2 border-t border-purple-100">
                                                            <button
                                                                onClick={() => generateValidationPDF(selectedReport, sectorAssignmentsData, SECTOR_OPTIONS, responsables, { includeAiSummary: !hideAiSummaryInPdf })}
                                                                className="w-full py-2.5 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold text-xs hover:bg-gray-50 transition-colors flex items-center justify-center gap-2"
                                                            >
                                                                <Download className="w-3.5 h-3.5" />
                                                                Descargar Informe PDF
                                                            </button>
                                                            <div className="flex gap-3">
                                                                <button
                                                                    onClick={() => setShowQualityReturnModal(true)}
                                                                    className="flex-1 py-3 bg-white border border-red-200 text-red-600 rounded-xl font-bold text-sm hover:bg-red-50 transition-colors"
                                                                >
                                                                    Devolver (Rechazo)
                                                                </button>
                                                                <button
                                                                    onClick={() => setShowQualityApproveModal(true)}
                                                                    className="flex-1 py-3 bg-purple-600 text-white rounded-xl font-bold text-sm hover:bg-purple-700 shadow-lg shadow-purple-500/20"
                                                                >
                                                                    Aprobar y Cerrar
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })() : (
                                            // VISTA ACCIONES INICIALES (DERIVAR) - Admin Only
                                            <div className="space-y-4">
                                                {isAdmin ? (
                                                    <>
                                                        {/* Link de Gestión Directo (para legacy / envío manual) */}
                                                        <div className="bg-gradient-to-br from-indigo-50 to-blue-50 p-4 rounded-xl border border-indigo-100 shadow-sm">
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <div className="w-7 h-7 rounded-lg bg-indigo-100 flex items-center justify-center">
                                                                    <Link2 className="w-3.5 h-3.5 text-indigo-600" />
                                                                </div>
                                                                <h4 className="font-bold text-indigo-800 text-sm">Enlace de Gestión</h4>
                                                            </div>
                                                            <p className="text-[10px] text-indigo-600 mb-3">
                                                                Comparta este enlace para que el responsable gestione el caso directamente.
                                                            </p>
                                                            <div className="bg-white rounded-lg p-2 border border-indigo-100 flex items-center gap-2 mb-2">
                                                                <code className="flex-1 text-[10px] text-gray-500 truncate font-mono">
                                                                    {window.location.origin}/resolver-caso/{selectedReport.tracking_id}
                                                                </code>
                                                                <button
                                                                    onClick={async () => {
                                                                        const url = `${window.location.origin}/resolver-caso/${selectedReport.tracking_id}`;
                                                                        try {
                                                                            await navigator.clipboard.writeText(url);
                                                                            setLinkCopied(true);
                                                                            setTimeout(() => setLinkCopied(false), 2500);
                                                                        } catch {
                                                                            const input = document.createElement('input');
                                                                            input.value = url;
                                                                            document.body.appendChild(input);
                                                                            input.select();
                                                                            document.execCommand('copy');
                                                                            document.body.removeChild(input);
                                                                            setLinkCopied(true);
                                                                            setTimeout(() => setLinkCopied(false), 2500);
                                                                        }
                                                                    }}
                                                                    className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all duration-300 flex items-center gap-1 ${
                                                                        linkCopied
                                                                            ? 'bg-green-100 text-green-700 border border-green-200'
                                                                            : 'bg-indigo-100 text-indigo-700 border border-indigo-200 hover:bg-indigo-200'
                                                                    }`}
                                                                >
                                                                    {linkCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                                                    {linkCopied ? '¡Copiado!' : 'Copiar'}
                                                                </button>
                                                            </div>
                                                            <button
                                                                onClick={() => window.open(`/resolver-caso/${selectedReport.tracking_id}`, '_blank')}
                                                                className="w-full py-2 bg-white text-indigo-700 border border-indigo-200 rounded-lg font-bold text-xs hover:bg-indigo-50 transition-all flex items-center justify-center gap-1.5"
                                                            >
                                                                <ExternalLink className="w-3 h-3" />
                                                                Abrir Formulario de Gestión
                                                            </button>
                                                        </div>

                                                        <div className="flex items-center gap-3 my-1">
                                                            <div className="flex-1 h-px bg-gray-200"></div>
                                                            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">o derivar via WhatsApp</span>
                                                            <div className="flex-1 h-px bg-gray-200"></div>
                                                        </div>

                                                        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
                                                            <h4 className="font-bold text-gray-800 mb-2">Derivar a Responsable</h4>
                                                            <p className="text-xs text-gray-500 mb-4">
                                                                Envía un formulario de gestión automático al encargado del sector.
                                                            </p>
                                                            <button
                                                                onClick={() => setShowReferralModal(true)}
                                                                className="w-full py-3 bg-sanatorio-primary text-white rounded-xl font-bold text-sm hover:opacity-90 shadow-lg shadow-blue-900/10 flex items-center justify-center gap-2"
                                                            >
                                                                <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center">
                                                                    <Send className="w-3 h-3" />
                                                                </div>
                                                                Solicitar Gestión (WhatsApp)
                                                            </button>

                                                            {selectedReport.last_whatsapp_status === 'sent' && selectedReport.last_whatsapp_sent_at && (
                                                                <div className="flex items-center justify-center gap-1.5 mt-3 text-xs text-green-600 font-medium bg-green-50 py-2 rounded-lg border border-green-100">
                                                                    <CheckCircle className="w-3 h-3" />
                                                                    Enviado: {new Date(selectedReport.last_whatsapp_sent_at).toLocaleString()}
                                                                </div>
                                                            )}
                                                        </div>

                                                        <div className="text-center py-4 border-t border-gray-100">
                                                            <p className="text-xs text-gray-400 mb-2">Otras acciones</p>
                                                            <button
                                                                onClick={handleDiscardClick}
                                                                className="text-gray-400 hover:text-gray-600 text-xs font-bold transition-colors flex items-center justify-center gap-1 mx-auto"
                                                            >
                                                                <Archive className="w-3 h-3" /> Descartar Caso
                                                            </button>
                                                        </div>
                                                    </>
                                                ) : (selectedReport.sector && sectors?.includes(selectedReport.sector)) || showInlineResolution ? (
                                                    <div className="space-y-3">
                                                        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 flex items-center justify-between gap-3">
                                                            <div>
                                                                <span className="text-[10px] font-black uppercase tracking-widest text-sanatorio-primary block">
                                                                    Responsable de Sector
                                                                </span>
                                                                <h4 className="font-bold text-slate-800 text-sm">
                                                                    Responder Caso #{selectedReport.tracking_id}
                                                                </h4>
                                                            </div>
                                                            <a
                                                                href={`/resolver-caso/${selectedReport.tracking_id}`}
                                                                className="px-3 py-1.5 bg-white border border-blue-200 text-sanatorio-primary rounded-lg text-xs font-bold hover:bg-blue-50 transition-all flex items-center gap-1.5"
                                                            >
                                                                <ExternalLink className="w-3.5 h-3.5" />
                                                                Pantalla completa
                                                            </a>
                                                        </div>
                                                        <ResolutionForm
                                                            reportData={buildInlineResolutionReportData(selectedReport, null)}
                                                            onSubmit={(fd) => handleInlineResolutionSubmit(fd, null)}
                                                            onReject={() => {
                                                                setInlineAssignmentTarget(null);
                                                                setShowInlineRejectModal(true);
                                                            }}
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="bg-blue-50 border border-blue-100 rounded-xl p-5 text-center space-y-3">
                                                        <Eye className="w-8 h-8 text-blue-400 mx-auto" />
                                                        <h4 className="font-bold text-blue-800 text-sm">Modo Visualización</h4>
                                                        <p className="text-xs text-blue-600">Este caso está pendiente de derivación por el equipo de Calidad. Aquí podrás seguir su progreso.</p>
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowInlineResolution(true)}
                                                            className="px-4 py-2 bg-sanatorio-primary text-white font-bold text-xs rounded-xl hover:opacity-90 transition-all inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
                                                        >
                                                            <Edit2 className="w-3.5 h-3.5" />
                                                            Responder este caso desde acá
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {/* Modal para Rechazar Asignación desde el formulario inline */}
                                        {showInlineRejectModal && (
                                            <div className="mt-4 p-4 rounded-xl bg-orange-50 border border-orange-200 space-y-3 animate-in fade-in duration-200">
                                                <div className="flex items-center justify-between">
                                                    <h5 className="text-xs font-black uppercase tracking-wider text-orange-800 flex items-center gap-1.5">
                                                        <XCircle className="w-4 h-4 text-orange-600" />
                                                        Indicar que no corresponde al sector
                                                    </h5>
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowInlineRejectModal(false)}
                                                        className="text-orange-500 hover:text-orange-700"
                                                    >
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                </div>
                                                <textarea
                                                    rows={3}
                                                    value={inlineRejectReason}
                                                    onChange={e => setInlineRejectReason(e.target.value)}
                                                    placeholder="Explicá brevemente por qué este caso corresponde a otro sector..."
                                                    className="w-full p-3 rounded-lg bg-white border border-orange-200 text-xs focus:outline-none focus:ring-2 focus:ring-orange-400"
                                                />
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowInlineRejectModal(false)}
                                                        className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-xs font-bold"
                                                    >
                                                        Cancelar
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={!inlineRejectReason.trim() || isRejectingInline}
                                                        onClick={() => handleInlineRejectConfirm(inlineAssignmentTarget)}
                                                        className="px-3.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold disabled:opacity-50 flex items-center gap-1.5"
                                                    >
                                                        {isRejectingInline && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                                        Confirmar Rechazo
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <ReferralModal
                isOpen={showReferralModal}
                onClose={() => setShowReferralModal(false)}
                onConfirm={handleSendReferral}
                isSending={isSendingReferral}
                responsables={responsables}
                loadingResponsables={loadingResponsables}
                reportSector={selectedReport?.sector}
                reportFindingType={selectedReport?.finding_type}
            />

            <ReopenModal
                isOpen={showReopenModal}
                onClose={() => setShowReopenModal(false)}
                onConfirm={handleReopenCase}
                isSubmitting={isReopening}
            />

            <QualityReturnModal
                isOpen={showQualityReturnModal}
                onClose={() => setShowQualityReturnModal(false)}
                onConfirm={handleQualityReturn}
                initialPhone={selectedReport?.assigned_to || ''}
                isSubmitting={isProcessingQuality}
                responsables={responsables}
                loadingResponsables={loadingResponsables}
                reportSector={selectedReport?.sector}
            />

            <QualityApproveModal
                isOpen={showQualityApproveModal}
                onClose={() => setShowQualityApproveModal(false)}
                onConfirm={handleQualityApprove}
                isSubmitting={isProcessingQuality}
            />

            <DiscardConfirmationModal
                isOpen={showDiscardModal}
                onClose={() => setShowDiscardModal(false)}
                onConfirm={confirmDiscard}
                isDiscarding={isDiscarding}
            />

            <FeedbackModal
                isOpen={feedbackModal.isOpen}
                onClose={() => setFeedbackModal({ ...feedbackModal, isOpen: false })}
                type={feedbackModal.type}
                title={feedbackModal.title}
                message={feedbackModal.message}
            />

            {/* Delete Confirmation Modal — Admin Only */}
            {showDeleteModal && selectedReport && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full animate-in zoom-in-95 duration-300">
                        <div className="p-6 border-b border-gray-100 flex items-center gap-3">
                            <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center">
                                <Trash2 className="w-6 h-6 text-red-500" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Eliminar Reporte</h3>
                                <p className="text-xs text-gray-500">Esta acción no se puede deshacer</p>
                            </div>
                        </div>
                        <div className="p-6 space-y-3">
                            <p className="text-sm text-gray-600">
                                ¿Estás seguro que deseas eliminar permanentemente el reporte{' '}
                                <span className="font-bold text-sanatorio-primary">{selectedReport.tracking_id}</span>?
                            </p>
                            <div className="bg-red-50 rounded-xl p-3 border border-red-100">
                                <p className="text-xs text-red-700">
                                    <span className="font-bold">⚠️ Advertencia:</span> Se eliminarán también todas las asignaciones de sector, respuestas, evidencias y notas asociadas a este caso.
                                </p>
                            </div>
                        </div>
                        <div className="p-6 border-t border-gray-100 flex gap-3">
                            <button
                                onClick={() => setShowDeleteModal(false)}
                                className="flex-1 px-4 py-3 border border-gray-200 rounded-xl font-bold text-gray-600 hover:bg-gray-50 transition-colors text-sm"
                                disabled={isDeleting}
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={async () => {
                                    setIsDeleting(true);
                                    try {
                                        // First delete sector_assignments (if any)
                                        await supabase
                                            .from('sector_assignments')
                                            .delete()
                                            .eq('report_id', selectedReport.id);

                                        // Then delete the report
                                        const { error } = await supabase
                                            .from('reports')
                                            .delete()
                                            .eq('id', selectedReport.id);

                                        if (error) throw error;

                                        setShowDeleteModal(false);
                                        setSelectedReport(null);
                                        // Refresh the list
                                        setReports(prev => prev.filter(r => r.id !== selectedReport.id));
                                        setFeedbackModal({
                                            isOpen: true,
                                            type: 'success',
                                            title: 'Reporte Eliminado',
                                            message: `El reporte ${selectedReport.tracking_id} fue eliminado permanentemente.`
                                        });
                                    } catch (err: any) {
                                        console.error('Error deleting report:', err);
                                        setFeedbackModal({
                                            isOpen: true,
                                            type: 'error',
                                            title: 'Error',
                                            message: 'No se pudo eliminar el reporte: ' + err.message
                                        });
                                    } finally {
                                        setIsDeleting(false);
                                    }
                                }}
                                className="flex-1 px-4 py-3 bg-red-500 text-white rounded-xl font-bold hover:bg-red-600 transition-colors text-sm disabled:opacity-50 flex items-center justify-center gap-2"
                                disabled={isDeleting}
                            >
                                {isDeleting ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <>
                                        <Trash2 className="w-4 h-4" />
                                        Eliminar Permanentemente
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── WhatsApp Warning Modal (responsable/directivo) ─── */}
            {showChatWarningModal && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowChatWarningModal(false)} />
                    <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center flex-shrink-0">
                                <AlertTriangle className="w-6 h-6 text-amber-600" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Chat de WhatsApp Institucional</h3>
                                <p className="text-xs text-gray-400">Aviso importante antes de continuar</p>
                            </div>
                        </div>

                        {/* Body */}
                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-5 space-y-3">
                            <div className="flex items-start gap-2">
                                <svg viewBox="0 0 24 24" className="w-5 h-5 fill-[#25D366] flex-shrink-0 mt-0.5"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>
                                <p className="text-sm text-amber-800 font-medium leading-relaxed">
                                    Este es el <strong>chat de WhatsApp de Dora</strong> (el asistente virtual del Sanatorio Argentino).
                                </p>
                            </div>
                            <p className="text-sm text-amber-700 leading-relaxed">
                                Si le escribe al reportante desde aquí, <strong>el mensaje le llegará como si fuese Dora</strong>.
                                Por favor, utilice esta herramienta con <strong>responsabilidad y sin abuso</strong>.
                            </p>
                            <p className="text-xs text-amber-600/70 italic">
                                Recuerde que todas las conversaciones quedan registradas en el historial del sistema.
                            </p>
                        </div>

                        {/* Buttons */}
                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowChatWarningModal(false)}
                                className="flex-1 px-4 py-2.5 border border-gray-200 text-gray-600 rounded-xl font-bold text-sm hover:bg-gray-50 transition-colors"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={() => {
                                    setShowChatWarningModal(false);
                                    setChatPhone(pendingChatPhone);
                                    setChatContactName(pendingChatName);
                                }}
                                className="flex-1 px-4 py-2.5 bg-[#25D366] text-white rounded-xl font-bold text-sm hover:bg-[#1fb855] transition-colors shadow-md shadow-green-200 flex items-center justify-center gap-2"
                            >
                                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" /></svg>
                                Entendido, continuar
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Reply to Rejected Sector Modal ─── */}
            {showReplyModal && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl transform transition-all scale-100 animate-in zoom-in-95 duration-300 max-h-[90vh] flex flex-col">
                        {/* Header */}
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between flex-shrink-0">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 bg-orange-100 rounded-2xl flex items-center justify-center">
                                    <Reply className="w-6 h-6 text-orange-600" />
                                </div>
                                <div>
                                    <h3 className="text-lg font-bold text-gray-800">Responder al Sector</h3>
                                    <p className="text-xs text-gray-400">Se enviará por WhatsApp al responsable que rechazó</p>
                                </div>
                            </div>
                            <button
                                onClick={() => {
                                    setShowReplyModal(false);
                                    setReplyMessage('');
                                    setReplyImages([]);
                                    replyImagePreviews.forEach(p => URL.revokeObjectURL(p));
                                    setReplyImagePreviews([]);
                                }}
                                className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
                            >
                                <X className="w-5 h-5 text-gray-400" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="p-6 space-y-4 overflow-y-auto flex-1">
                            {/* Info banner */}
                            <div className="bg-orange-50 rounded-xl p-3 border border-orange-100 flex items-start gap-2">
                                <AlertTriangle className="w-4 h-4 text-orange-500 flex-shrink-0 mt-0.5" />
                                <p className="text-xs text-orange-700">
                                    Este mensaje le llegará al responsable del sector como un mensaje de <strong>Dora</strong> (WhatsApp institucional).
                                    Puede adjuntar capturas de pantalla como evidencia.
                                </p>
                            </div>

                            {/* Message textarea */}
                            <div className="space-y-2">
                                <label className="block text-sm font-bold text-gray-700">
                                    Mensaje <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    value={replyMessage}
                                    onChange={(e) => setReplyMessage(e.target.value)}
                                    placeholder="Ej: Sí le corresponde resolver este caso. Adjunto captura del curso disponible en Humand que debe completar..."
                                    className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:border-orange-400 focus:ring-2 focus:ring-orange-50 outline-none transition-all resize-none text-sm"
                                    rows={4}
                                    autoFocus
                                />
                            </div>

                            {/* Image upload */}
                            <div className="space-y-2">
                                <label className="block text-sm font-bold text-gray-700 flex items-center gap-2">
                                    <ImagePlus className="w-4 h-4 text-gray-400" />
                                    Adjuntar Imágenes
                                    <span className="text-xs text-gray-400 font-normal ml-auto">{replyImages.length}/5</span>
                                </label>

                                {/* Image previews */}
                                {replyImagePreviews.length > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                        {replyImagePreviews.map((preview, idx) => (
                                            <div key={idx} className="relative group">
                                                <div
                                                    className="w-20 h-20 rounded-xl bg-gray-100 bg-cover bg-center border-2 border-gray-200 shadow-sm transition-all group-hover:border-orange-300"
                                                    style={{ backgroundImage: `url(${preview})` }}
                                                />
                                                <button
                                                    onClick={() => handleRemoveReplyImage(idx)}
                                                    className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-md hover:bg-red-600"
                                                >
                                                    <X className="w-3 h-3" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Upload button */}
                                {replyImages.length < 5 && (
                                    <button
                                        onClick={() => replyFileInputRef.current?.click()}
                                        className="w-full py-3 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-500 font-medium hover:border-orange-300 hover:text-orange-600 hover:bg-orange-50/50 transition-all flex items-center justify-center gap-2"
                                    >
                                        <ImagePlus className="w-4 h-4" />
                                        Seleccionar imagen{replyImages.length > 0 ? ' adicional' : ''}
                                    </button>
                                )}

                                <input
                                    ref={replyFileInputRef}
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    onChange={handleReplyImageAdd}
                                    className="hidden"
                                />
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="p-6 border-t border-gray-100 flex gap-3 flex-shrink-0">
                            <button
                                onClick={() => {
                                    setShowReplyModal(false);
                                    setReplyMessage('');
                                    setReplyImages([]);
                                    replyImagePreviews.forEach(p => URL.revokeObjectURL(p));
                                    setReplyImagePreviews([]);
                                }}
                                disabled={sendingReply}
                                className="flex-1 px-4 py-3 border border-gray-200 rounded-xl font-bold text-gray-600 hover:bg-gray-50 transition-colors text-sm disabled:opacity-50"
                            >
                                Cancelar
                            </button>
                            <button
                                onClick={handleReplyToRejection}
                                disabled={sendingReply || (!replyMessage.trim() && replyImages.length === 0)}
                                className="flex-1 px-4 py-3 bg-orange-500 text-white rounded-xl font-bold hover:bg-orange-600 transition-colors text-sm disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20"
                            >
                                {sendingReply ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Enviando...
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-4 h-4" />
                                        Enviar por WhatsApp
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── WhatsApp Chat Window ─── */}
            {chatPhone && (
                <ChatWindow
                    phoneNumber={chatPhone}
                    contactName={chatContactName}
                    onClose={() => { setChatPhone(null); setChatContactName(''); }}
                    reportTrackingId={selectedReport?.tracking_id}
                />
            )}
        </div>
    );
};

