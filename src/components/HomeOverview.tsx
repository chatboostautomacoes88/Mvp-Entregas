import React, { useState } from 'react';
import {
  MessageCircle,
  ArrowRight,
  Tablet,
  ShieldCheck,
  QrCode,
  Users,
  Check,
  Building2,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { PRICE_PER_UNIT_BRL } from '../types';

const ADMIN_WHATSAPP_NUMBER = '5512997759924';
const SLIDER_MIN = 10;
const SLIDER_MAX = 500;
const QUICK_PRESETS = [50, 100, 200, 300, 500];

const INCLUDED_FEATURES = [
  'Totem exclusivo travado por PIN na entrada',
  'Painel da portaria em tempo real (presencial ou remota)',
  'WhatsApp próprio conectado via QR Code (sem app para moradores)',
  'Fluxo dedicado: Encomendas (30s) e Delivery com confirmação obrigatória (5 min)',
  'Blocos e apartamentos ilimitados com editor rápido em lote',
  'Implantação assistida e suporte direto pelo WhatsApp',
];

function buildWhatsAppLink(text: string): string {
  return `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  });
}

export const HomeOverview: React.FC = () => {
  const [apartmentsCount, setApartmentsCount] = useState<number>(200);
  const [inputValue, setInputValue] = useState<string>('200');

  const safeApartments = Math.max(1, apartmentsCount);
  const monthlyTotal = safeApartments * PRICE_PER_UNIT_BRL;
  const sliderValue = Math.min(SLIDER_MAX, Math.max(SLIDER_MIN, safeApartments));
  const sliderPercent = ((sliderValue - SLIDER_MIN) / (SLIDER_MAX - SLIDER_MIN)) * 100;

  const handleSliderChange = (value: number) => {
    setApartmentsCount(value);
    setInputValue(String(value));
  };

  const handleDirectInputChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '');
    setInputValue(digitsOnly);
    if (digitsOnly) {
      const parsed = Math.min(5000, Math.max(1, Number(digitsOnly)));
      setApartmentsCount(parsed);
    }
  };

  const handleDirectInputBlur = () => {
    const parsed = Math.min(5000, Math.max(1, Number(inputValue) || SLIDER_MIN));
    setApartmentsCount(parsed);
    setInputValue(String(parsed));
  };

  const mainContactUrl = buildWhatsAppLink(
    'Olá! Gostaria de conhecer o sistema Recebaí e ativar para o meu condomínio.'
  );

  const simulatedPlanUrl = buildWhatsAppLink(
    `Olá! Simulei o plano do Recebaí para um condomínio com ${safeApartments} apartamentos ativos (${formatBRL(
      monthlyTotal
    )}/mês) e gostaria de contratar.`
  );

  return (
    <div className="flex-1 bg-slate-50 text-slate-900 w-full">
      {/* 1. HERO SECTION */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-20 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs sm:text-sm font-semibold text-blue-600">
              Gestão de entregas e delivery para portarias presenciais e remotas
            </p>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.1] text-balance">
              Entregas organizadas na portaria, aviso automático no WhatsApp.
            </h1>
            <p className="text-base sm:text-lg text-slate-600 max-w-xl leading-relaxed">
              O entregador seleciona o bloco e o apartamento no tablet da entrada e o morador confirma pelo WhatsApp. Encomendas seguem fluxo ágil de 30 segundos, enquanto Delivery aguarda confirmação de descida por até 5 minutos.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
              <a
                href={mainContactUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-5 h-5 shrink-0" />
                <span>Falar com o administrador no WhatsApp</span>
              </a>
              <a
                href="#planos"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-semibold text-slate-700 hover:text-slate-950 transition-colors whitespace-nowrap"
              >
                <span>Simular valor por apartamento</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </a>
            </div>
          </div>

          {/* Live operational preview */}
          <div className="lg:col-span-5">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs text-slate-500">Painel ao vivo da portaria</p>
                  <p className="text-sm font-bold text-slate-900">
                    Regras inteligentes por tipo
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  WhatsApp integrado
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between py-2.5 border-b border-slate-100 gap-3">
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                      G-34
                    </span>
                    <span className="text-xs text-slate-500 ml-2">Delivery · 18:03</span>
                  </div>
                  <span className="text-xs font-bold text-blue-600 whitespace-nowrap">
                    Morador descendo
                  </span>
                </div>

                <div className="flex items-center justify-between py-2.5 border-b border-slate-100 gap-3">
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                      B-11
                    </span>
                    <span className="text-xs text-slate-500 ml-2">Entrega · 18:05</span>
                  </div>
                  <span className="text-xs font-bold text-amber-700 whitespace-nowrap">
                    Deixar na portaria (30s)
                  </span>
                </div>

                <div className="flex items-center justify-between py-2.5 gap-3">
                  <div>
                    <span className="font-mono font-bold text-sm text-slate-900 tabular-nums">
                      A-04
                    </span>
                    <span className="text-xs text-slate-500 ml-2">Delivery · Aguardando</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                    Timer 04:48
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. HOW IT WORKS */}
      <section
        id="como-funciona"
        className="border-t border-slate-200 bg-white py-16 sm:py-20"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10 space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance">
              Fluxo direto em três etapas
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Menos interfone tocando, menos fila na entrada e regra segura tanto para encomendas quanto para delivery em portarias remotas.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="border-t border-slate-200 pt-5 space-y-2">
              <p className="text-xs font-mono font-bold text-blue-600">01. Totem na entrada</p>
              <h3 className="text-lg font-bold text-slate-900">Sem cadastro de entregador</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                O tablet fica travado direto nos blocos do condomínio. Em poucos toques o entregador escolhe o apartamento e informa se é Entrega ou Delivery.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-2">
              <p className="text-xs font-mono font-bold text-blue-600">02. Regra por tipo</p>
              <h3 className="text-lg font-bold text-slate-900">Encomenda 30s · Delivery 5 min</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Em encomendas, sem resposta em 30s entra como portaria. Em Delivery, o morador tem 5 minutos para confirmar que está descendo — sem jamais mandar deixar comida na portaria.
              </p>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-2">
              <p className="text-xs font-mono font-bold text-blue-600">03. Painel ao vivo</p>
              <h3 className="text-lg font-bold text-slate-900">Controle total na guarita</h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                O porteiro ou central remota acompanha tudo em tempo real, pode reenviar avisos de Delivery com um clique e dá baixa nas encomendas retiradas.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. CAPABILITIES */}
      <section id="recursos" className="border-t border-slate-200 bg-slate-50 py-16 sm:py-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance">
              Ambiente exclusivo para cada condomínio
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Cada condomínio opera de forma isolada, com seus próprios blocos, apartamentos, links e WhatsApp da portaria.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-3">
              <Tablet className="w-5 h-5 text-blue-600" />
              <h3 className="text-lg font-extrabold text-slate-900">
                Totem travado por PIN
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Tela dedicada para tablet na entrada, exibindo os blocos, apartamentos e a lista ao vivo das chamadas em andamento sem menu de navegação.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-3">
              <QrCode className="w-5 h-5 text-emerald-600" />
              <h3 className="text-lg font-extrabold text-slate-900">
                WhatsApp da portaria via QR Code
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                A própria portaria conecta seu WhatsApp escaneando o QR Code dentro do painel. Os moradores não precisam instalar aplicativo nem escanear nada.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-3">
              <Users className="w-5 h-5 text-blue-600" />
              <h3 className="text-lg font-extrabold text-slate-900">
                Editor rápido de moradores e contatos
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Atualize nomes de blocos, números de apartamentos e WhatsApp dos moradores em lote ou individualmente em segundos.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 space-y-3">
              <ShieldCheck className="w-5 h-5 text-slate-900" />
              <h3 className="text-lg font-extrabold text-slate-900">
                Pronto para portaria remota e presencial
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Com o modo dedicado para Delivery, o entregador aguarda a confirmação expressa do morador em até 5 minutos, com reenvio rápido caso não haja resposta.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SINGLE PLAN INTERACTIVE CALCULATOR */}
      <section id="planos" className="border-t border-slate-200 bg-white py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs sm:text-sm font-semibold text-emerald-700">
              Plano Único Completo · R$ {PRICE_PER_UNIT_BRL},00 por apartamento ativo/mês
            </p>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 text-balance">
              Um único plano, proporcional ao tamanho do seu condomínio
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Sem faixas escondidas nem surpresas. Arraste a barra abaixo para selecionar quantos apartamentos ativos o condomínio possui e veja o valor mensal na hora.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
            {/* Left Column: Apartment Count Slider & Direct Input */}
            <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1">
                    <label
                      htmlFor="apartments-range"
                      className="text-sm font-bold text-slate-900 flex items-center gap-2"
                    >
                      <Building2 className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>Quantos apartamentos ativos o condomínio tem?</span>
                    </label>
                    <p className="text-xs text-slate-500">
                      Deslize a barra de contagem ou digite a quantidade exata ao lado.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      id="apartments-number"
                      type="text"
                      inputMode="numeric"
                      aria-label="Quantidade exata de apartamentos"
                      value={inputValue}
                      onChange={(e) => handleDirectInputChange(e.target.value)}
                      onBlur={handleDirectInputBlur}
                      className="w-24 px-3 py-2 bg-white border border-slate-300 rounded-xl text-right font-mono font-extrabold text-xl text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                      {safeApartments === 1 ? 'apartamento' : 'apartamentos'}
                    </span>
                  </div>
                </div>

                {/* Counting Slider Bar */}
                <div className="space-y-3 pt-1">
                  <div className="relative flex items-center">
                    <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden pointer-events-none">
                      <div
                        className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-[width] duration-75"
                        style={{ width: `${sliderPercent}%` }}
                      />
                    </div>
                    <input
                      id="apartments-range"
                      type="range"
                      min={SLIDER_MIN}
                      max={SLIDER_MAX}
                      step={1}
                      value={sliderValue}
                      onChange={(e) => handleSliderChange(Number(e.target.value))}
                      className="absolute inset-0 w-full h-8 -top-2.5 opacity-0 cursor-pointer z-10"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute w-6 h-6 rounded-full bg-white border-2 border-blue-600 shadow-md -translate-x-1/2 transition-[left] duration-75"
                      style={{ left: `${sliderPercent}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono text-slate-500 tabular-nums">
                    <span>{SLIDER_MIN} APs</span>
                    <span>100 APs</span>
                    <span>200 APs</span>
                    <span>350 APs</span>
                    <span>{SLIDER_MAX}+ APs</span>
                  </div>
                </div>

                {/* Quick Preset Selector Buttons */}
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold text-slate-500">Atalhos rápidos</p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_PRESETS.map((preset) => {
                      const active = safeApartments === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleSliderChange(preset)}
                          className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold font-mono tabular-nums transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-slate-900 text-white'
                              : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-400 hover:text-slate-900'
                          }`}
                        >
                          {preset} APs
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Transparent Unit Price Breakdown */}
              <div className="border-t border-slate-200 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
                <span>
                  Cálculo transparente:{' '}
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {safeApartments} × {formatBRL(PRICE_PER_UNIT_BRL)}
                  </strong>
                </span>
                <span className="font-mono text-slate-500 tabular-nums">
                  {safeApartments > SLIDER_MAX
                    ? 'Condomínio de grande porte'
                    : 'Sem limite de entregas ou avisos'}
                </span>
              </div>
            </div>

            {/* Right Column: Unified Plan Summary & Primary WhatsApp CTA */}
            <div className="lg:col-span-5 bg-slate-900 text-white border border-slate-900 rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-emerald-400">
                    Plano Único · Acesso Completo
                  </p>
                  <div className="flex items-baseline gap-2 pt-1">
                    <span className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums tracking-tight text-white">
                      {formatBRL(monthlyTotal)}
                    </span>
                    <span className="text-xs text-slate-400 whitespace-nowrap">/mês</span>
                  </div>
                  <p className="text-xs font-mono text-slate-300 tabular-nums">
                    Para {safeApartments} {safeApartments === 1 ? 'apartamento ativo' : 'apartamentos ativos'} · {formatBRL(PRICE_PER_UNIT_BRL)}/unidade
                  </p>
                </div>

                <ul className="space-y-2.5 text-sm border-t border-slate-800 pt-5">
                  {INCLUDED_FEATURES.map((feat) => (
                    <li key={feat} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                      <span className="text-slate-200 leading-snug">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <a
                href={simulatedPlanUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Contratar para {safeApartments} APs no WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 5. DIRECT ADMIN WHATSAPP CTA */}
      <section className="border-t border-slate-200 bg-slate-50 py-14 sm:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance">
            Quer ativar o Recebaí no seu condomínio?
          </h2>
          <p className="text-sm sm:text-base text-slate-600 max-w-xl mx-auto">
            Converse diretamente com o administrador do sistema pelo WhatsApp para tirar dúvidas, ver uma demonstração e liberar o acesso exclusivo da sua portaria.
          </p>
          <div className="pt-1">
            <a
              href={mainContactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm sm:text-base transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-5 h-5 shrink-0" />
              <span>Contatar administrador no WhatsApp</span>
            </a>
          </div>
        </div>
      </section>

      {/* 6. QUIET FOOTER (NO SUPER ADMIN ACCESS) */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <BrandLogo size="sm" />
          <div className="flex items-center gap-6">
            <a href="#como-funciona" className="hover:text-slate-900 whitespace-nowrap">
              Como funciona
            </a>
            <a href="#recursos" className="hover:text-slate-900 whitespace-nowrap">
              Recursos
            </a>
            <a href="#planos" className="hover:text-slate-900 whitespace-nowrap">
              Plano
            </a>
            <a
              href={mainContactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-emerald-700 font-semibold text-slate-700 whitespace-nowrap"
            >
              WhatsApp Comercial
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
