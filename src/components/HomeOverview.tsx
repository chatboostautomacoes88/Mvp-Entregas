import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { dataService, UnitPattern, UNIT_PATTERNS } from '../services/dataService';
import { Condominium } from '../types';
import {
  Tablet,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Building2,
} from 'lucide-react';

const DEFAULT_BLOCK_LETTERS = 'ABCDEFGHIJKLMNOP'.split('');

function buildDefaultBlockNames(count: number, previous: string[] = []): string[] {
  return Array.from({ length: count }, (_, idx) => {
    const existing = previous[idx];
    return existing !== undefined ? existing : DEFAULT_BLOCK_LETTERS[idx] || `${idx + 1}`;
  });
}

function parseUnitNumbers(raw: string): string[] {
  const seen = new Set<string>();
  return raw
    .split(/[\s,;]+/)
    .map((item) => item.trim())
    .filter((item) => {
      if (!item || seen.has(item)) return false;
      seen.add(item);
      return true;
    });
}

export const HomeOverview: React.FC = () => {
  const navigate = useNavigate();

  const [condominiums, setCondominiums] = useState<Condominium[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<string>('');

  // Multi-tenant registration state
  const [condName, setCondName] = useState<string>('');
  const [blocksCount, setBlocksCount] = useState<number>(8);
  const [blockNames, setBlockNames] = useState<string[]>(() => buildDefaultBlockNames(8));
  const [unitPattern, setUnitPattern] = useState<UnitPattern>('16_padrao');
  const [customUnitsText, setCustomUnitsText] = useState<string>(() =>
    UNIT_PATTERNS['16_padrao'].join(', ')
  );
  const [pin, setPin] = useState<string>('1234');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [createdCond, setCreatedCond] = useState<Condominium | null>(null);

  useEffect(() => {
    const loadTenants = async () => {
      const list = await dataService.getCondominiums();
      setCondominiums(list);
      const activeId = dataService.getActiveCondominiumId();
      const active = list.find((c) => c.id === activeId) || list[0];
      if (active) {
        setSelectedSlug(active.slug);
      }
    };
    loadTenants();
  }, []);

  const selectedCond =
    condominiums.find((c) => c.slug === selectedSlug) || condominiums[0] || null;

  const previewSlug = condName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const handleSelectTenant = (cond: Condominium) => {
    setSelectedSlug(cond.slug);
    dataService.setActiveCondominiumId(cond.id);
  };

  const parsedCustomUnits = parseUnitNumbers(customUnitsText);

  const handleBlocksCountChange = (count: number) => {
    setBlocksCount(count);
    setBlockNames((prev) => buildDefaultBlockNames(count, prev));
  };

  const handleUnitPatternChange = (pattern: UnitPattern) => {
    setUnitPattern(pattern);
    setCustomUnitsText(UNIT_PATTERNS[pattern].join(', '));
  };

  const handleCreateCondominium = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = condName.trim();
    if (trimmedName.length < 3) {
      setFormError('Informe o nome completo do condomínio.');
      return;
    }

    const cleanPin = pin.trim();
    if (cleanPin.length < 4 || !/^\d+$/.test(cleanPin)) {
      setFormError('O PIN de acesso deve conter pelo menos 4 números.');
      return;
    }

    if (parsedCustomUnits.length === 0) {
      setFormError('Informe pelo menos um número de apartamento por bloco.');
      return;
    }

    const cleanedBlockNames = blockNames.slice(0, blocksCount).map((name, idx) => {
      const trimmed = name.trim();
      return trimmed || DEFAULT_BLOCK_LETTERS[idx] || `${idx + 1}`;
    });

    setSubmitting(true);
    try {
      const created = await dataService.createCondominium({
        name: trimmedName,
        blocksCount,
        unitPattern,
        pin: cleanPin,
        customBlockNames: cleanedBlockNames,
        customUnitNumbers: parsedCustomUnits,
      });

      const updatedList = await dataService.getCondominiums();
      setCondominiums(updatedList);
      setSelectedSlug(created.slug);
      setCreatedCond(created);
      setCondName('');
    } catch (err) {
      console.error(err);
      setFormError('Não foi possível cadastrar o condomínio. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  const openTotem = () => {
    if (!selectedCond) return;
    dataService.setActiveCondominiumId(selectedCond.id);
    navigate(`/${selectedCond.slug}/totem`);
  };

  const openPortaria = () => {
    if (!selectedCond) return;
    dataService.setActiveCondominiumId(selectedCond.id);
    navigate(`/${selectedCond.slug}/portaria`);
  };

  return (
    <div className="flex-1 bg-slate-50 text-slate-900 w-full">
      {/* 1. HERO SECTION */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-14 sm:pt-20 sm:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs sm:text-sm font-semibold text-blue-600">
              Sistema multi-condomínio para portarias
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.1] text-balance">
              Entregas organizadas na portaria, sem fila no tablet.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
              Cada condomínio cria seu ambiente em segundos. O entregador toca no bloco e apartamento, o morador responde no WhatsApp em até 30 segundos e a portaria acompanha tudo ao vivo.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
              <a
                href="#cadastro"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm sm:text-base transition-colors"
              >
                <span>Cadastrar condomínio</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#acessar"
                className="inline-flex items-center justify-center px-4 py-3 text-sm font-semibold text-slate-700 hover:text-slate-950 transition-colors"
              >
                Já tenho cadastro · Acessar Totem ou Portaria
              </a>
            </div>
          </div>

          {/* Clean architectural status preview (single elevation, zero clutter) */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs text-slate-500">Ambiente ativo</p>
                  <p className="text-sm font-bold text-slate-900">
                    {selectedCond?.name || 'Residencial Jardim das Flores'}
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {selectedCond?.blocks_count || 8} blocos
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                      G-34
                    </span>
                    <span className="text-xs text-slate-500 ml-2">Delivery · 18:03</span>
                  </div>
                  <span className="text-xs font-bold text-blue-600">Morador descendo</span>
                </div>

                <div className="flex items-center justify-between py-2.5 border-b border-slate-100">
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                      B-11
                    </span>
                    <span className="text-xs text-slate-500 ml-2">Entrega · 18:05</span>
                  </div>
                  <span className="text-xs font-bold text-amber-700">Deixar na portaria</span>
                </div>

                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                      A-04
                    </span>
                    <span className="text-xs text-slate-500 ml-2">WhatsApp enviado</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
                    Timer 30s
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HOW IT WORKS (3 NUMBERED STEPS) */}
      <section
        id="como-funciona"
        className="border-t border-slate-200 bg-white py-14 sm:py-16"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Fluxo direto em três etapas
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="border-t border-slate-200 pt-5 space-y-2">
              <p className="text-xs font-mono font-bold text-blue-600">01. Totem na entrada</p>
              <h3 className="text-lg font-bold text-slate-900">Sem cadastro de entregador</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                O tablet abre direto nos blocos do condomínio. Em quatro toques a entrega ou delivery é registrada.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-2">
              <p className="text-xs font-mono font-bold text-blue-600">02. Resposta em 30s</p>
              <h3 className="text-lg font-bold text-slate-900">WhatsApp para o morador</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                O morador escolhe entre descer para retirar ou deixar na portaria. Se não responder em 30 segundos, fica definida a portaria.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-2">
              <p className="text-xs font-mono font-bold text-blue-600">03. Painel da portaria</p>
              <h3 className="text-lg font-bold text-slate-900">Baixa apenas do que ficou</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                O porteiro acompanha ao vivo quem está descendo e marca como retirada apenas as encomendas deixadas na guarita.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. TENANT ACCESS: TOTEM & PORTARIA (NO SÍNDICO) */}
      <section id="acessar" className="border-t border-slate-200 bg-slate-50 py-14 sm:py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
                Acessar Totem ou Portaria
              </h2>
              <p className="text-sm text-slate-600">
                Selecione o condomínio para abrir o ambiente isolado de cada operação.
              </p>
            </div>

            {condominiums.length > 0 && (
              <div className="w-full md:w-80">
                <label
                  htmlFor="tenant-select"
                  className="block text-xs font-semibold text-slate-600 mb-1.5"
                >
                  Condomínio selecionado
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5 pointer-events-none" />
                  <select
                    id="tenant-select"
                    value={selectedCond?.slug || ''}
                    onChange={(e) => {
                      const found = condominiums.find((c) => c.slug === e.target.value);
                      if (found) handleSelectTenant(found);
                    }}
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  >
                    {condominiums.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Totem Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-blue-600">
                    <Tablet className="w-4 h-4" />
                    <span>Totem de Entrada</span>
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    /{selectedCond?.slug || 'totem'}/totem
                  </span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-900">
                  Tela exclusiva para o tablet
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Abre travada diretamente nos blocos de {selectedCond?.name || 'seu condomínio'}, com lista ao vivo das confirmações e proteção por PIN no rodapé.
                </p>
              </div>

              <button
                type="button"
                onClick={openTotem}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-colors"
              >
                <span>Abrir Totem</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Portaria Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Painel da Portaria</span>
                  </span>
                  <span className="text-xs font-mono text-slate-400">
                    /{selectedCond?.slug || 'portaria'}/portaria
                  </span>
                </div>
                <h3 className="text-xl font-extrabold text-slate-900">
                  Operação, unidades e configurações
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Acompanhe entregas em tempo real, dê baixa nas encomendas deixadas na guarita, cadastre WhatsApp das unidades e gerencie o PIN do tablet.
                </p>
              </div>

              <button
                type="button"
                onClick={openPortaria}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors"
              >
                <span>Abrir Portaria</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 4. MULTI-TENANT CONDOMINIUM SIGN-UP */}
      <section id="cadastro" className="border-t border-slate-200 bg-white py-14 sm:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              Cadastrar novo condomínio
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Crie um ambiente próprio com blocos, apartamentos e links exclusivos de Totem e Portaria.
            </p>
          </div>

          {createdCond && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-extrabold text-emerald-950">
                    {createdCond.name} cadastrado com sucesso
                  </p>
                  <p className="text-xs text-emerald-800">
                    Foram gerados {createdCond.blocks_count} blocos com{' '}
                    {createdCond.units_per_block} apartamentos por bloco.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate(`/${createdCond.slug}/totem`)}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold transition-colors"
                >
                  Abrir Totem de {createdCond.name}
                </button>
                <button
                  type="button"
                  onClick={() => navigate(`/${createdCond.slug}/portaria`)}
                  className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition-colors"
                >
                  Abrir Portaria
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={handleCreateCondominium}
            className="bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <div>
              <label
                htmlFor="cond-name"
                className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1.5"
              >
                Nome do condomínio
              </label>
              <input
                id="cond-name"
                type="text"
                required
                placeholder="Ex: Residencial Parque das Águas"
                value={condName}
                onChange={(e) => setCondName(e.target.value)}
                className="w-full px-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {previewSlug && (
                <p className="text-xs text-slate-500 mt-1.5 font-mono">
                  Endereço exclusivo: /{previewSlug}/totem e /{previewSlug}/portaria
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="cond-blocks"
                  className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Quantidade de blocos
                </label>
                <select
                  id="cond-blocks"
                  value={blocksCount}
                  onChange={(e) => handleBlocksCountChange(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {Array.from({ length: 16 }, (_, idx) => idx + 1).map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'bloco' : 'blocos'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="cond-units"
                  className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Modelo inicial de APs
                </label>
                <select
                  id="cond-units"
                  value={unitPattern}
                  onChange={(e) => handleUnitPatternChange(e.target.value as UnitPattern)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="16_padrao">16 por bloco (01–04 a 31–34)</option>
                  <option value="12_padrao">12 por bloco (01–04 a 21–24)</option>
                  <option value="8_padrao">8 por bloco (01–04 a 11–14)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="cond-pin"
                  className="block text-xs sm:text-sm font-semibold text-slate-800 mb-1.5"
                >
                  PIN do tablet (4+ dígitos)
                </label>
                <input
                  id="cond-pin"
                  type="text"
                  inputMode="numeric"
                  required
                  minLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>

            {/* Editable block names */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs sm:text-sm font-semibold text-slate-800">
                  Nomes dos blocos (editável)
                </label>
                <span className="text-xs text-slate-500">Ex.: A, B, Torre 1, Bloco Norte</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {blockNames.slice(0, blocksCount).map((bName, idx) => (
                  <input
                    key={idx}
                    type="text"
                    aria-label={`Nome do bloco ${idx + 1}`}
                    value={bName}
                    onChange={(e) => {
                      const next = [...blockNames];
                      next[idx] = e.target.value;
                      setBlockNames(next);
                    }}
                    placeholder={`Bloco ${idx + 1}`}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                ))}
              </div>
            </div>

            {/* Editable apartment numbers per block */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="cond-custom-units"
                  className="text-xs sm:text-sm font-semibold text-slate-800"
                >
                  Números dos apartamentos por bloco (editável)
                </label>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {parsedCustomUnits.length} por bloco · {parsedCustomUnits.length * blocksCount}{' '}
                  no total
                </span>
              </div>
              <textarea
                id="cond-custom-units"
                rows={2}
                value={customUnitsText}
                onChange={(e) => setCustomUnitsText(e.target.value)}
                placeholder="Ex: 01, 02, 03, 04, 11, 12, 13, 14, 21, 22, 23, 24, 31, 32, 33, 34"
                className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <p className="text-xs text-slate-500">
                Separe os números por vírgula ou espaço. Depois do cadastro, você pode editar cada nome e WhatsApp na aba Unidades da Portaria.
              </p>
            </div>

            {formError && (
              <p className="text-xs font-semibold text-red-600">{formError}</p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-sm sm:text-base transition-colors"
            >
              {submitting ? 'Criando ambiente...' : 'Criar ambiente do condomínio'}
            </button>
          </form>
        </div>
      </section>

      {/* 5. QUIET FOOTER */}
      <footer className="border-t border-slate-200 bg-slate-50 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">PortaFácil Entregas</span>
          <div className="flex items-center gap-6">
            <a href="#como-funciona" className="hover:text-slate-900">
              Como funciona
            </a>
            <a href="#acessar" className="hover:text-slate-900">
              Totem e Portaria
            </a>
            <a href="#cadastro" className="hover:text-slate-900">
              Cadastrar condomínio
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
